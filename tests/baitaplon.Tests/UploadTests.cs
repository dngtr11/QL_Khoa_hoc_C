using System.Net;
using System.Text;

namespace baitaplon.Tests;

/// <summary>Secure file upload (TC-UP-*).</summary>
[Collection("api")]
public class UploadTests
{
    private readonly ApiFixture _api;
    public UploadTests(ApiFixture api) { _api = api; }

    private static readonly byte[] Png = { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0, 0, 0, 0, 0 };

    private async Task<string> Instructor() => (await _api.RegisterAsync("INSTRUCTOR")).Token;

    [Fact(DisplayName = "TC-UP-01 A real PNG is accepted and a relative /uploads URL is returned")]
    public async Task Valid_image()
    {
        var r = await _api.Upload("logo.png", Png, await Instructor());
        Assert.Equal(HttpStatusCode.OK, r.Status);
        Assert.StartsWith("/uploads/courses/", r.Data.GetProperty("url").GetString());
        Assert.EndsWith("-logo.png", r.Data.GetProperty("url").GetString());
    }

    [Fact(DisplayName = "TC-UP-02 The uploaded file can be downloaded with the nosniff header")]
    public async Task Download_nosniff()
    {
        var url = (await _api.Upload("a.png", Png, await Instructor())).Data.GetProperty("url").GetString();
        var res = await _api.Client.GetAsync(url);
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal("nosniff", res.Headers.GetValues("X-Content-Type-Options").Single());
    }

    [Fact(DisplayName = "TC-UP-03 A disallowed type (.html) is rejected")]
    public async Task Html_rejected()
    {
        var r = await _api.Upload("page.html", Encoding.UTF8.GetBytes("<script>alert(1)</script>"), await Instructor());
        Assert.Equal("08", r.ErrorCode);
    }

    [Fact(DisplayName = "TC-UP-04 A disallowed type (.exe) is rejected")]
    public async Task Exe_rejected()
    {
        var r = await _api.Upload("run.exe", Encoding.ASCII.GetBytes("MZ......"), await Instructor());
        Assert.Equal("08", r.ErrorCode);
    }

    [Fact(DisplayName = "TC-UP-05 A text file renamed to .png (content/extension mismatch) is rejected")]
    public async Task Disguised_file()
    {
        var r = await _api.Upload("fake.png", Encoding.UTF8.GetBytes("this is not a png at all"), await Instructor());
        Assert.Equal("08", r.ErrorCode);
        Assert.Contains("does not match", r.Message);
    }

    [Fact(DisplayName = "TC-UP-06 An image over 10 MB is rejected")]
    public async Task Too_large()
    {
        var big = new byte[11 * 1024 * 1024];
        Png.CopyTo(big, 0);
        var r = await _api.Upload("big.png", big, await Instructor());
        Assert.Equal("08", r.ErrorCode);
        Assert.Contains("larger than", r.Message);
    }

    [Fact(DisplayName = "TC-UP-07 Path traversal in the file name or folder never escapes the upload root")]
    public async Task Path_traversal()
    {
        var r = await _api.Upload("../../evil.png", Png, await Instructor(), folder: "../../etc");
        Assert.Equal(HttpStatusCode.OK, r.Status);
        var url = r.Data.GetProperty("url").GetString();
        Assert.StartsWith("/uploads/misc/", url);   // unknown folder falls back to "misc"
        Assert.DoesNotContain("..", url);
    }

    [Fact(DisplayName = "TC-UP-08 A student (not instructor/admin) cannot upload (403)")]
    public async Task Student_forbidden()
    {
        var (_, student) = await _api.RegisterAsync("STUDENT");
        Assert.Equal(HttpStatusCode.Forbidden, (await _api.Upload("a.png", Png, student)).Status);
    }

    [Fact(DisplayName = "TC-UP-09 Upload without a token returns 401")]
    public async Task Anonymous_forbidden()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, (await _api.Upload("a.png", Png, null)).Status);
    }
}
