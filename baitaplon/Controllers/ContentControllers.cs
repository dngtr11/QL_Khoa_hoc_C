using baitaplon.Common;
using baitaplon.Dtos;
using baitaplon.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace baitaplon.Controllers;

[ApiController]
public class SectionController : ControllerBase
{
    private readonly SectionService _sections;
    public SectionController(SectionService sections) { _sections = sections; }

    [HttpGet("api/courses/{courseId:long}/sections"), AllowAnonymous]
    public async Task<ResponseData<List<SectionResponse>>> GetByCourseId(long courseId) =>
        ResponseData.Success(await _sections.FindByCourseIdAsync(courseId));

    [HttpPost("api/courses/{courseId:long}/sections"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<SectionResponse>> Create(long courseId, [FromBody] SectionRequest request) =>
        ResponseData.Success(await _sections.CreateAsync(courseId, request));

    [HttpPut("api/sections/{id:long}"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<SectionResponse>> Update(long id, [FromBody] SectionRequest request) =>
        ResponseData.Success(await _sections.UpdateAsync(id, request));

    [HttpGet("api/sections/{id:long}/delete-impact"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<DeleteImpactResponse>> DeleteImpact(long id) =>
        ResponseData.Success(await _sections.GetDeleteImpactAsync(id));

    [HttpDelete("api/sections/{id:long}"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<object>> Delete(long id, bool confirm = false)
    {
        await _sections.DeleteAsync(id, confirm);
        return ResponseData.Success();
    }
}

[ApiController]
public class LessonController : ControllerBase
{
    private readonly LessonService _lessons;
    private readonly ProgressService _progress;

    public LessonController(LessonService lessons, ProgressService progress)
    {
        _lessons = lessons;
        _progress = progress;
    }

    [HttpPost("api/sections/{sectionId:long}/lessons"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<LessonResponse>> Create(long sectionId, [FromBody] LessonRequest request) =>
        ResponseData.Success(await _lessons.CreateAsync(sectionId, request));

    [HttpPut("api/lessons/{id:long}"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<LessonResponse>> Update(long id, [FromBody] LessonRequest request) =>
        ResponseData.Success(await _lessons.UpdateAsync(id, request));

    [HttpGet("api/lessons/{id:long}/delete-impact"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<DeleteImpactResponse>> DeleteImpact(long id) =>
        ResponseData.Success(await _lessons.GetDeleteImpactAsync(id));

    [HttpDelete("api/lessons/{id:long}"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<object>> Delete(long id, bool confirm = false)
    {
        await _lessons.DeleteAsync(id, confirm);
        return ResponseData.Success();
    }

    [HttpPut("api/lessons/{lessonId:long}/progress"), Authorize(Roles = "STUDENT")]
    public async Task<ResponseData<LessonProgressResponse>> UpdateProgress(long lessonId, [FromBody] LessonProgressUpdateRequest request) =>
        ResponseData.Success(await _progress.UpdateLessonProgressAsync(lessonId, request));
}

[ApiController]
[Route("api/enrollments")]
public class EnrollmentController : ControllerBase
{
    private readonly EnrollmentService _enrollments;
    public EnrollmentController(EnrollmentService enrollments) { _enrollments = enrollments; }

    [HttpGet("my"), Authorize(Roles = "STUDENT")]
    public async Task<ResponseData<List<EnrollmentResponse>>> MyEnrollments() =>
        ResponseData.Success(await _enrollments.FindMyEnrollmentsAsync());
}
