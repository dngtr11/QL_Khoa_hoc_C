using baitaplon.Common;
using baitaplon.Dtos;
using baitaplon.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace baitaplon.Controllers;

[ApiController]
[Route("api/courses")]
public class CourseController : ControllerBase
{
    private readonly CourseService _courses;
    private readonly ProgressService _progress;

    public CourseController(CourseService courses, ProgressService progress)
    {
        _courses = courses;
        _progress = progress;
    }

    [HttpGet, AllowAnonymous]
    public async Task<ResponseData<PageResponse<List<CourseResponse>>>> Search(
        string keyword, long? categoryId, decimal? minPrice, decimal? maxPrice, string level,
        int pageNumber = 1, int pageSize = 10) =>
        ResponseData.Success(await _courses.SearchAsync(keyword, categoryId, minPrice, maxPrice, level, pageNumber, pageSize));

    [HttpGet("my-courses"), Authorize(Roles = "INSTRUCTOR")]
    public async Task<ResponseData<PageResponse<List<CourseResponse>>>> MyCourses(int pageNumber = 1, int pageSize = 10) =>
        ResponseData.Success(await _courses.FindMyCoursesAsync(pageNumber, pageSize));

    [HttpGet("admin/all"), Authorize(Roles = "ADMIN")]
    public async Task<ResponseData<PageResponse<List<CourseResponse>>>> AllForAdmin(
        string keyword, string status, int pageNumber = 1, int pageSize = 10) =>
        ResponseData.Success(await _courses.FindAllForAdminAsync(keyword, status, pageNumber, pageSize));

    [HttpGet("{id:long}"), AllowAnonymous]
    public async Task<ResponseData<CourseResponse>> GetById(long id) =>
        ResponseData.Success(await _courses.FindByIdAsync(id));

    [HttpPost, Authorize(Roles = "INSTRUCTOR")]
    public async Task<ResponseData<CourseResponse>> Create([FromBody] CourseRequest request) =>
        ResponseData.Success(await _courses.CreateAsync(request));

    [HttpPut("{id:long}"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<CourseResponse>> Update(long id, [FromBody] CourseRequest request) =>
        ResponseData.Success(await _courses.UpdateAsync(id, request));

    /// <summary>Lists the related data a delete would soft-delete too, so the UI can warn first.</summary>
    [HttpGet("{id:long}/delete-impact"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<DeleteImpactResponse>> DeleteImpact(long id) =>
        ResponseData.Success(await _courses.GetDeleteImpactAsync(id));

    /// <summary>Soft delete; refused when related data exists unless confirm=true.</summary>
    [HttpDelete("{id:long}"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<object>> Delete(long id, bool confirm = false)
    {
        await _courses.DeleteAsync(id, confirm);
        return ResponseData.Success();
    }

    [HttpPatch("{id:long}/status"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<CourseResponse>> UpdateStatus(long id, [FromBody] CourseStatusRequest request) =>
        ResponseData.Success(await _courses.UpdateStatusAsync(id, request.Status, request.Reason));

    [HttpGet("pending-review"), Authorize(Roles = "ADMIN")]
    public async Task<ResponseData<PageResponse<List<CourseResponse>>>> PendingReview(int pageNumber = 1, int pageSize = 10) =>
        ResponseData.Success(await _courses.FindPendingReviewAsync(pageNumber, pageSize));

    [HttpGet("rejected"), Authorize(Roles = "ADMIN")]
    public async Task<ResponseData<PageResponse<List<CourseResponse>>>> Rejected(int pageNumber = 1, int pageSize = 10) =>
        ResponseData.Success(await _courses.FindRejectedAsync(pageNumber, pageSize));

    [HttpGet("{courseId:long}/progress"), Authorize(Roles = "STUDENT")]
    public async Task<ResponseData<CourseProgressResponse>> GetProgress(long courseId) =>
        ResponseData.Success(await _progress.GetCourseProgressAsync(courseId));

    [HttpGet("{courseId:long}/students"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<PageResponse<List<CourseStudentResponse>>>> GetStudents(
        long courseId, int pageNumber = 1, int pageSize = 10) =>
        ResponseData.Success(await _courses.FindStudentsAsync(courseId, pageNumber, pageSize));
}
