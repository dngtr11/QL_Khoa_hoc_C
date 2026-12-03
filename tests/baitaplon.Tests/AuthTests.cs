using System.Net;

namespace baitaplon.Tests;

/// <summary>Authentication, registration, authorization and input validation (test cases TC-AUTH-*, TC-SEC-*).</summary>
[Collection("api")]
public class AuthTests
{
    private readonly ApiFixture _api;
    public AuthTests(ApiFixture api) { _api = api; }

    [Fact(DisplayName = "TC-AUTH-01 Register a student returns a token and the STUDENT role")]
    public async Task Register_student()
    {
        var email = ApiFixture.NewEmail("stu");
        var r = await _api.Post("/api/auth/register", new { email, password = "Pass@1234", fullName = "Student One" });
        Assert.Equal(HttpStatusCode.OK, r.Status);
        Assert.False(string.IsNullOrEmpty(r.Data.GetProperty("token").GetString()));
        Assert.Equal("STUDENT", r.Data.GetProperty("roles")[0].GetProperty("authority").GetString());
    }

    [Fact(DisplayName = "TC-AUTH-02 Register with an existing email is rejected (error 06)")]
    public async Task Register_duplicate()
    {
        var email = ApiFixture.NewEmail("dup");
        await _api.Post("/api/auth/register", new { email, password = "Pass@1234", fullName = "A" });
        var r = await _api.Post("/api/auth/register", new { email, password = "Pass@1234", fullName = "A" });
        Assert.Equal(HttpStatusCode.NotAcceptable, r.Status);
        Assert.Equal("06", r.ErrorCode);
    }

    [Fact(DisplayName = "TC-AUTH-03 Login with a wrong password returns 401")]
    public async Task Login_wrong_password()
    {
        var (email, _) = await _api.RegisterAsync("STUDENT");
        var r = await _api.Post("/api/auth/login", new { email, password = "WrongPass1" });
        Assert.Equal(HttpStatusCode.Unauthorized, r.Status);
    }

    [Fact(DisplayName = "TC-AUTH-04 Login with an unknown account returns 404")]
    public async Task Login_unknown()
    {
        var r = await _api.Post("/api/auth/login", new { email = "nobody@test.local", password = "x" });
        Assert.Equal(HttpStatusCode.NotFound, r.Status);
    }

    [Fact(DisplayName = "TC-AUTH-05 Seeded admin can log in and has the ADMIN role")]
    public async Task Admin_login()
    {
        var r = await _api.Post("/api/auth/login", new { email = ApiFixture.AdminEmail, password = ApiFixture.AdminPassword });
        Assert.Equal(HttpStatusCode.OK, r.Status);
        Assert.Equal("ADMIN", r.Data.GetProperty("roles")[0].GetProperty("authority").GetString());
    }

    [Fact(DisplayName = "TC-AUTH-06 Validation: empty login body returns 400 with all messages")]
    public async Task Login_validation()
    {
        var r = await _api.Post("/api/auth/login", new { email = "", password = "" });
        Assert.Equal(HttpStatusCode.BadRequest, r.Status);
        Assert.Equal("03", r.ErrorCode);
        Assert.Contains("email is mandatory", r.Message);
        Assert.Contains("password is mandatory", r.Message);
    }

    [Fact(DisplayName = "TC-AUTH-07 Profile of the logged-in user is returned")]
    public async Task Profile()
    {
        var (email, token) = await _api.RegisterAsync("STUDENT");
        var r = await _api.Get("/api/users/me", token);
        Assert.Equal(HttpStatusCode.OK, r.Status);
        Assert.Equal(email, r.Data.GetProperty("email").GetString());
    }

    [Fact(DisplayName = "TC-SEC-01 Protected endpoint without a token returns 401")]
    public async Task No_token()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, (await _api.Get("/api/users/me")).Status);
    }

    [Fact(DisplayName = "TC-SEC-02 A tampered token is rejected")]
    public async Task Tampered_token()
    {
        var (_, token) = await _api.RegisterAsync("STUDENT");
        var r = await _api.Get("/api/users/me", token[..^3] + "abc");
        Assert.Equal(HttpStatusCode.Unauthorized, r.Status);
    }

    [Fact(DisplayName = "TC-SEC-03 A student cannot create a course (403)")]
    public async Task Student_cannot_create_course()
    {
        var (_, token) = await _api.RegisterAsync("STUDENT");
        var r = await _api.Post("/api/courses", new { title = "x", slug = "x", price = 1, level = "BEGINNER", categoryId = 1 }, token);
        Assert.Equal(HttpStatusCode.Forbidden, r.Status);
    }

    [Fact(DisplayName = "TC-SEC-04 A student cannot reach admin user management (403)")]
    public async Task Student_cannot_list_users()
    {
        var (_, token) = await _api.RegisterAsync("STUDENT");
        Assert.Equal(HttpStatusCode.Forbidden, (await _api.Get("/api/admin/users", token)).Status);
    }

    [Fact(DisplayName = "TC-SEC-05 Public registration cannot choose a role: a client-sent role is ignored")]
    public async Task Role_in_body_is_ignored()
    {
        var email = ApiFixture.NewEmail("evil");
        var r = await _api.Post("/api/auth/register", new { email, password = "Pass@1234", fullName = "Evil", role = "ADMIN", roles = "ADMIN" });
        Assert.Equal(HttpStatusCode.OK, r.Status);
        Assert.Equal("STUDENT", r.Data.GetProperty("roles")[0].GetProperty("authority").GetString());
        var admin = await _api.Get("/api/admin/users", r.Data.GetProperty("token").GetString());
        Assert.Equal(HttpStatusCode.Forbidden, admin.Status);
    }

    [Fact(DisplayName = "TC-SEC-06 Passwords are stored hashed (never returned, never plain text)")]
    public async Task Password_not_exposed()
    {
        var admin = await _api.AdminToken();
        var r = await _api.Get("/api/admin/users", admin);
        Assert.Equal(HttpStatusCode.OK, r.Status);
        Assert.DoesNotContain("password", r.Root.GetRawText(), StringComparison.OrdinalIgnoreCase);

        using var conn = new Microsoft.Data.SqlClient.SqlConnection(_api.ConnectionString);
        conn.Open();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT TOP 1 Password FROM Users WHERE Username = @u";
        cmd.Parameters.AddWithValue("@u", ApiFixture.AdminEmail);
        var stored = (string)cmd.ExecuteScalar();
        Assert.StartsWith("$2", stored);              // BCrypt
        Assert.NotEqual(ApiFixture.AdminPassword, stored);
    }

    [Fact(DisplayName = "TC-SEC-07 A deleted user's still-valid token stops working immediately")]
    public async Task Deleted_user_token_dies()
    {
        var (email, token) = await _api.RegisterAsync("STUDENT");
        var admin = await _api.AdminToken();
        var users = await _api.Get($"/api/admin/users?keyword={Uri.EscapeDataString(email)}", admin);
        var id = users.Data.GetProperty("content")[0].GetProperty("id").GetString();

        Assert.Equal(HttpStatusCode.OK, (await _api.Get("/api/users/me", token)).Status);
        var del = await _api.Delete($"/api/admin/users/{id}?confirm=true", admin);
        Assert.Equal(HttpStatusCode.OK, del.Status);
        Assert.Equal(HttpStatusCode.Unauthorized, (await _api.Get("/api/users/me", token)).Status);
    }
}
