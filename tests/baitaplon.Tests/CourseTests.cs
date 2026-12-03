using System.Net;

namespace baitaplon.Tests;

/// <summary>Categories, courses, sections, review workflow, filtering/paging and soft delete (TC-COURSE-*).</summary>
[Collection("api")]
public class CourseTests
{
    private readonly ApiFixture _api;
    public CourseTests(ApiFixture api) { _api = api; }

    private async Task<(string Instructor, string Admin)> Actors()
    {
        var (_, inst) = await _api.RegisterAsync("INSTRUCTOR");
        return (inst, await _api.AdminToken());
    }

    [Fact(DisplayName = "TC-COURSE-01 Admin creates a category; a duplicate slug is rejected")]
    public async Task Category_crud()
    {
        var admin = await _api.AdminToken();
        var slug = "dup-" + Guid.NewGuid().ToString("N")[..8];
        var first = await _api.Post("/api/categories", new { name = "A", slug, description = "d" }, admin);
        Assert.Equal(HttpStatusCode.OK, first.Status);
        var second = await _api.Post("/api/categories", new { name = "B", slug, description = "d" }, admin);
        Assert.Equal(HttpStatusCode.NotAcceptable, second.Status);
    }

    [Fact(DisplayName = "TC-COURSE-02 A non-admin cannot create a category (403)")]
    public async Task Category_forbidden()
    {
        var (_, inst) = await _api.RegisterAsync("INSTRUCTOR");
        var r = await _api.Post("/api/categories", new { name = "A", slug = "zzz-" + Guid.NewGuid().ToString("N")[..6] }, inst);
        Assert.Equal(HttpStatusCode.Forbidden, r.Status);
    }

    [Fact(DisplayName = "TC-COURSE-03 Validation: a course without a title/slug returns 400")]
    public async Task Course_validation()
    {
        var (inst, _) = await Actors();
        var r = await _api.Post("/api/courses", new { price = 100, level = "BEGINNER", categoryId = 1 }, inst);
        Assert.Equal(HttpStatusCode.BadRequest, r.Status);
        Assert.Contains("title is mandatory", r.Message);
        Assert.Contains("slug is mandatory", r.Message);
    }

    [Fact(DisplayName = "TC-COURSE-04 New course starts as DRAFT and is hidden from the public list")]
    public async Task Draft_is_hidden()
    {
        var (inst, admin) = await Actors();
        var categoryId = await _api.CreateCategoryAsync(admin);
        var slug = "draft-" + Guid.NewGuid().ToString("N")[..8];
        var c = await _api.Post("/api/courses", new { title = "Hidden " + slug, slug, price = 100, level = "BEGINNER", categoryId }, inst);
        Assert.Equal("DRAFT", c.Data.GetProperty("status").GetString());

        var list = await _api.Get($"/api/courses?keyword={slug}");
        Assert.Equal(0, list.Data.GetProperty("totalElements").GetInt64());
    }

    [Fact(DisplayName = "TC-COURSE-05 Review workflow: submit -> admin approves -> visible in the public list")]
    public async Task Publish_workflow()
    {
        var (inst, admin) = await Actors();
        var id = await _api.PublishedCourseAsync(inst, admin);
        var r = await _api.Get($"/api/courses/{id}");
        Assert.Equal(HttpStatusCode.OK, r.Status);
        Assert.Equal("PUBLISHED", r.Data.GetProperty("status").GetString());
    }

    [Fact(DisplayName = "TC-COURSE-06 Only an admin may approve a submitted course (instructor gets error 14)")]
    public async Task Instructor_cannot_self_approve()
    {
        var (inst, admin) = await Actors();
        var categoryId = await _api.CreateCategoryAsync(admin);
        var slug = "selfap-" + Guid.NewGuid().ToString("N")[..8];
        var c = await _api.Post("/api/courses", new { title = "T " + slug, slug, price = 100, level = "BEGINNER", categoryId }, inst);
        var id = c.Data.GetProperty("id").GetInt64();
        await _api.Patch($"/api/courses/{id}/status", new { status = "PENDING_REVIEW" }, inst);
        var r = await _api.Patch($"/api/courses/{id}/status", new { status = "PUBLISHED" }, inst);
        Assert.NotEqual(HttpStatusCode.OK, r.Status);
    }

    [Fact(DisplayName = "TC-COURSE-07 Invalid status transition (DRAFT -> PUBLISHED) is rejected (error 15)")]
    public async Task Invalid_transition()
    {
        var (inst, admin) = await Actors();
        var categoryId = await _api.CreateCategoryAsync(admin);
        var slug = "trans-" + Guid.NewGuid().ToString("N")[..8];
        var c = await _api.Post("/api/courses", new { title = "T " + slug, slug, price = 100, level = "BEGINNER", categoryId }, inst);
        var r = await _api.Patch($"/api/courses/{c.Data.GetProperty("id").GetInt64()}/status", new { status = "PUBLISHED" }, admin);
        Assert.Equal("15", r.ErrorCode);
    }

    [Fact(DisplayName = "TC-COURSE-08 Rejecting a submission requires a reason and stores it")]
    public async Task Reject_requires_reason()
    {
        var (inst, admin) = await Actors();
        var categoryId = await _api.CreateCategoryAsync(admin);
        var slug = "rej-" + Guid.NewGuid().ToString("N")[..8];
        var c = await _api.Post("/api/courses", new { title = "T " + slug, slug, price = 100, level = "BEGINNER", categoryId }, inst);
        var id = c.Data.GetProperty("id").GetInt64();
        await _api.Patch($"/api/courses/{id}/status", new { status = "PENDING_REVIEW" }, inst);

        Assert.Equal("03", (await _api.Patch($"/api/courses/{id}/status", new { status = "DRAFT" }, admin)).ErrorCode);
        var ok = await _api.Patch($"/api/courses/{id}/status", new { status = "DRAFT", reason = "Needs more content" }, admin);
        Assert.Equal(HttpStatusCode.OK, ok.Status);
        Assert.Equal("Needs more content", ok.Data.GetProperty("rejectionReason").GetString());
    }

    [Fact(DisplayName = "TC-COURSE-09 Another instructor cannot edit someone else's course (error 14)")]
    public async Task Ownership()
    {
        var (owner, admin) = await Actors();
        var (_, other) = await _api.RegisterAsync("INSTRUCTOR");
        var id = await _api.PublishedCourseAsync(owner, admin);
        var course = await _api.Get($"/api/courses/{id}");
        var r = await _api.Put($"/api/courses/{id}", new
        {
            title = "Hacked",
            slug = course.Data.GetProperty("slug").GetString(),
            price = 1,
            level = "BEGINNER",
            categoryId = course.Data.GetProperty("categoryId").GetInt64(),
        }, other);
        Assert.Equal("14", r.ErrorCode);
    }

    [Fact(DisplayName = "TC-COURSE-10 Search supports filtering (keyword, price) and paging")]
    public async Task Search_filter_paging()
    {
        var (inst, admin) = await Actors();
        var tag = "flt" + Guid.NewGuid().ToString("N")[..8];
        for (var i = 0; i < 3; i++)
        {
            var categoryId = await _api.CreateCategoryAsync(admin);
            var slug = $"{tag}-{i}";
            var c = await _api.Post("/api/courses", new { title = $"{tag} course {i}", slug, price = 100_000 * (i + 1), level = "BEGINNER", categoryId }, inst);
            var id = c.Data.GetProperty("id").GetInt64();
            await _api.Patch($"/api/courses/{id}/status", new { status = "PENDING_REVIEW" }, inst);
            await _api.Patch($"/api/courses/{id}/status", new { status = "PUBLISHED" }, admin);
        }

        var all = await _api.Get($"/api/courses?keyword={tag}&pageNumber=1&pageSize=2");
        Assert.Equal(3, all.Data.GetProperty("totalElements").GetInt64());
        Assert.Equal(2, all.Data.GetProperty("content").GetArrayLength());

        var page2 = await _api.Get($"/api/courses?keyword={tag}&pageNumber=2&pageSize=2");
        Assert.Equal(1, page2.Data.GetProperty("content").GetArrayLength());

        var cheap = await _api.Get($"/api/courses?keyword={tag}&maxPrice=150000");
        Assert.Equal(1, cheap.Data.GetProperty("totalElements").GetInt64());
    }

    [Fact(DisplayName = "TC-COURSE-11 Deleting a course with content needs confirmation (error 45), then soft-deletes it")]
    public async Task Soft_delete_with_confirmation()
    {
        var (inst, admin) = await Actors();
        var id = await _api.PublishedCourseAsync(inst, admin);
        await _api.Post($"/api/courses/{id}/sections", new { title = "Chapter 1", orderIndex = 1 }, inst);

        var impact = await _api.Get($"/api/courses/{id}/delete-impact", inst);
        Assert.True(impact.Data.GetProperty("hasRelatedData").GetBoolean());

        Assert.Equal("45", (await _api.Delete($"/api/courses/{id}", inst)).ErrorCode);
        Assert.Equal(HttpStatusCode.OK, (await _api.Delete($"/api/courses/{id}?confirm=true", inst)).Status);
        Assert.Equal(HttpStatusCode.NotAcceptable, (await _api.Get($"/api/courses/{id}")).Status);

        using var conn = new Microsoft.Data.SqlClient.SqlConnection(_api.ConnectionString);
        conn.Open();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT Deleted FROM Courses WHERE Id = @id";
        cmd.Parameters.AddWithValue("@id", id);
        Assert.True((bool)cmd.ExecuteScalar()); // row is still in the table, only flagged
    }

    [Fact(DisplayName = "TC-COURSE-12 Section and lesson can be added to a course")]
    public async Task Sections_and_lessons()
    {
        var (inst, admin) = await Actors();
        var id = await _api.PublishedCourseAsync(inst, admin);
        var s = await _api.Post($"/api/courses/{id}/sections", new { title = "Chapter 1", orderIndex = 1 }, inst);
        Assert.Equal(HttpStatusCode.OK, s.Status);
        var l = await _api.Post($"/api/sections/{s.Data.GetProperty("id").GetInt64()}/lessons",
            new { title = "Lesson 1", type = "DOCUMENT", contentUrl = "/uploads/x.pdf", orderIndex = 1, isPreview = true }, inst);
        Assert.Equal(HttpStatusCode.OK, l.Status);
        var tree = await _api.Get($"/api/courses/{id}/sections", inst);
        Assert.Equal(1, tree.Data[0].GetProperty("lessons").GetArrayLength());
    }
}
