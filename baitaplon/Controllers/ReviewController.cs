using baitaplon.Common;
using baitaplon.Dtos;
using baitaplon.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace baitaplon.Controllers;

[ApiController]
public class ReviewController : ControllerBase
{
    private readonly ReviewService _reviews;
    public ReviewController(ReviewService reviews) { _reviews = reviews; }

    [HttpPost("api/courses/{courseId:long}/reviews"), Authorize(Roles = "STUDENT")]
    public async Task<ResponseData<ReviewResponse>> Create(long courseId, [FromBody] ReviewRequest request) =>
        ResponseData.Success(await _reviews.CreateAsync(courseId, request));

    [HttpGet("api/courses/{courseId:long}/reviews"), AllowAnonymous]
    public async Task<ResponseData<PageResponse<List<ReviewResponse>>>> GetByCourseId(
        long courseId, int pageNumber = 1, int pageSize = 10) =>
        ResponseData.Success(await _reviews.FindByCourseIdAsync(courseId, pageNumber, pageSize));

    [HttpGet("api/courses/{courseId:long}/reviews/my"), Authorize(Roles = "STUDENT")]
    public async Task<ResponseData<ReviewResponse>> GetMyReview(long courseId) =>
        ResponseData.Success(await _reviews.FindMyReviewAsync(courseId));

    [HttpPut("api/reviews/{id:long}"), Authorize(Roles = "STUDENT")]
    public async Task<ResponseData<ReviewResponse>> Update(long id, [FromBody] ReviewRequest request) =>
        ResponseData.Success(await _reviews.UpdateAsync(id, request));

    [HttpDelete("api/reviews/{id:long}"), Authorize(Roles = "STUDENT,ADMIN")]
    public async Task<ResponseData<object>> Delete(long id)
    {
        await _reviews.DeleteAsync(id);
        return ResponseData.Success();
    }
}
