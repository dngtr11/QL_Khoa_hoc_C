using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.SqlClient;

namespace baitaplon.Tests;

public record Resp(HttpStatusCode Status, JsonElement Root)
{
    public JsonElement Data => Root.ValueKind == JsonValueKind.Object && Root.TryGetProperty("data", out var d) ? d : default;
    public string ErrorCode => Root.ValueKind == JsonValueKind.Object && Root.TryGetProperty("errorCode", out var e) && e.ValueKind == JsonValueKind.String ? e.GetString() : null;
    public string Message => Root.ValueKind == JsonValueKind.Object && Root.TryGetProperty("message", out var m) ? m.GetString() : null;
}

/// <summary>
/// Boots the real application (Program.cs) against a throw-away LocalDB database that is created from the
/// EF migrations and dropped afterwards. Settings are passed as environment variables, which the host reads
/// before Program.cs inspects them.
/// </summary>
public sealed class ApiFixture : IDisposable
{
    public const string AdminEmail = "admin@test.local";
    public const string AdminPassword = "Admin@Test1";
    public const string VnpayTmn = "TESTTMN";
    public const string VnpaySecret = "TESTSECRETTESTSECRETTESTSECRET12";

    private const string Server = @"Server=(localdb)\MSSQLLocalDB;";
    private readonly string _dbName = "course_test_" + Guid.NewGuid().ToString("N")[..12];
    private readonly WebApplicationFactory<Program> _factory;
    private readonly string _uploadDir = Path.Combine(Path.GetTempPath(), "course_test_uploads_" + Guid.NewGuid().ToString("N")[..8]);

    public HttpClient Client { get; }
    public string ConnectionString => $"{Server}Database={_dbName};Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=True";

    public ApiFixture()
    {
        Environment.SetEnvironmentVariable("ConnectionStrings__Default", ConnectionString);
        Environment.SetEnvironmentVariable("Jwt__Secret", "test-secret-test-secret-test-secret-123456");
        Environment.SetEnvironmentVariable("Seed__AdminEmail", AdminEmail);
        Environment.SetEnvironmentVariable("Seed__AdminPassword", AdminPassword);
        Environment.SetEnvironmentVariable("Vnpay__TmnCode", VnpayTmn);
        Environment.SetEnvironmentVariable("Vnpay__HashSecret", VnpaySecret);
        Environment.SetEnvironmentVariable("App__Upload__Dir", _uploadDir);
        Environment.SetEnvironmentVariable("App__FrontendUrl", "http://localhost");

        _factory = new WebApplicationFactory<Program>();
        Client = _factory.CreateClient(); // starts the host: migrates + seeds the test database
    }

    // ------------------------------------------------------------------ http helpers
    public async Task<Resp> Send(HttpMethod method, string url, object body = null, string token = null)
    {
        using var req = new HttpRequestMessage(method, url);
        if (body != null) req.Content = JsonContent.Create(body);
        if (token != null) req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return await Read(await Client.SendAsync(req));
    }

    public Task<Resp> Get(string url, string token = null) => Send(HttpMethod.Get, url, null, token);
    public Task<Resp> Post(string url, object body = null, string token = null) => Send(HttpMethod.Post, url, body, token);
    public Task<Resp> Put(string url, object body, string token = null) => Send(HttpMethod.Put, url, body, token);
    public Task<Resp> Patch(string url, object body, string token = null) => Send(HttpMethod.Patch, url, body, token);
    public Task<Resp> Delete(string url, string token = null) => Send(HttpMethod.Delete, url, null, token);

    public async Task<Resp> Upload(string fileName, byte[] bytes, string token, string folder = "courses")
    {
        using var form = new MultipartFormDataContent { { new ByteArrayContent(bytes), "file", fileName } };
        using var req = new HttpRequestMessage(HttpMethod.Post, $"/api/files/upload?folder={folder}") { Content = form };
        if (token != null) req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return await Read(await Client.SendAsync(req));
    }

    private static async Task<Resp> Read(HttpResponseMessage res)
    {
        var text = await res.Content.ReadAsStringAsync();
        JsonElement root = default;
        if (!string.IsNullOrWhiteSpace(text) && res.Content.Headers.ContentType?.MediaType == "application/json")
            root = JsonDocument.Parse(text).RootElement.Clone();
        return new Resp(res.StatusCode, root);
    }

    // ------------------------------------------------------------------ scenario helpers
    public static string NewEmail(string prefix) => $"{prefix}-{Guid.NewGuid():N}"[..20] + "@test.local";

    public async Task<string> LoginAsync(string email, string password)
    {
        var r = await Post("/api/auth/login", new { email, password });
        Assert.Equal(HttpStatusCode.OK, r.Status);
        return r.Data.GetProperty("token").GetString();
    }

    public Task<string> AdminToken() => LoginAsync(AdminEmail, AdminPassword);

    public async Task<(string Email, string Token)> RegisterAsync(string role)
    {
        var email = NewEmail(role.ToLowerInvariant());
        var path = role == "INSTRUCTOR" ? "/api/auth/register-instructor" : "/api/auth/register";
        var r = await Post(path, new { email, password = "Pass@1234", fullName = "Test " + role });
        Assert.Equal(HttpStatusCode.OK, r.Status);
        return (email, r.Data.GetProperty("token").GetString());
    }

    public async Task<long> CreateCategoryAsync(string adminToken)
    {
        var slug = "cat-" + Guid.NewGuid().ToString("N")[..10];
        var r = await Post("/api/categories", new { name = "Category " + slug, slug, description = "d" }, adminToken);
        Assert.Equal(HttpStatusCode.OK, r.Status);
        return r.Data.GetProperty("id").GetInt64();
    }

    /// <summary>Creates a course as the instructor and walks it DRAFT -> PENDING_REVIEW -> PUBLISHED.</summary>
    public async Task<long> PublishedCourseAsync(string instructorToken, string adminToken, decimal price = 1_000_000)
    {
        var categoryId = await CreateCategoryAsync(adminToken);
        var slug = "course-" + Guid.NewGuid().ToString("N")[..10];
        var c = await Post("/api/courses", new { title = "Course " + slug, slug, price, level = "BEGINNER", categoryId }, instructorToken);
        Assert.Equal(HttpStatusCode.OK, c.Status);
        var id = c.Data.GetProperty("id").GetInt64();
        Assert.Equal(HttpStatusCode.OK, (await Patch($"/api/courses/{id}/status", new { status = "PENDING_REVIEW" }, instructorToken)).Status);
        Assert.Equal(HttpStatusCode.OK, (await Patch($"/api/courses/{id}/status", new { status = "PUBLISHED" }, adminToken)).Status);
        return id;
    }

    /// <summary>Builds the query string VNPay would send to the IPN endpoint, signed like the real gateway.</summary>
    public static string SignedIpnQuery(string orderCode, decimal amountVnd, string transactionNo, string responseCode = "00", string secret = VnpaySecret)
    {
        var p = new SortedDictionary<string, string>(StringComparer.Ordinal)
        {
            ["vnp_TmnCode"] = VnpayTmn,
            ["vnp_Amount"] = ((long)(amountVnd * 100)).ToString(),
            ["vnp_TxnRef"] = orderCode,
            ["vnp_TransactionNo"] = transactionNo,
            ["vnp_ResponseCode"] = responseCode,
            ["vnp_PayDate"] = DateTime.Now.ToString("yyyyMMddHHmmss"),
        };
        var data = string.Join("&", p.Select(kv => kv.Key + "=" + WebUtility.UrlEncode(kv.Value)));
        using var hmac = new System.Security.Cryptography.HMACSHA512(System.Text.Encoding.UTF8.GetBytes(secret));
        var hash = Convert.ToHexString(hmac.ComputeHash(System.Text.Encoding.UTF8.GetBytes(data))).ToLowerInvariant();
        return data + "&vnp_SecureHash=" + hash;
    }

    public void Dispose()
    {
        Client.Dispose();
        _factory.Dispose();
        try
        {
            using var conn = new SqlConnection(Server + "Database=master;Trusted_Connection=True;TrustServerCertificate=True");
            conn.Open();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = $"IF DB_ID('{_dbName}') IS NOT NULL BEGIN ALTER DATABASE [{_dbName}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [{_dbName}]; END";
            cmd.ExecuteNonQuery();
        }
        catch { /* best effort: leftover test DBs are harmless */ }
        try { if (Directory.Exists(_uploadDir)) Directory.Delete(_uploadDir, true); } catch { }
    }
}

[CollectionDefinition("api")]
public class ApiCollection : ICollectionFixture<ApiFixture> { }
