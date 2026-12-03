using baitaplon.Common;
using baitaplon.Data;
using baitaplon.Dtos;
using baitaplon.Entities;
using baitaplon.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Services;

public class ReviewService : ContentServiceBase
{
    public ReviewService(AppDbContext db, ICurrentUser user) : base(db, user) { }

    public Task<ReviewResponse> CreateAsync(long courseId, ReviewRequest r) => _db.RunAsync(async () =>
    {
        var course = await GetCourseOrThrow(courseId);
        var studentId = _user.UserId;

        if (!await IsActivelyEnrolled(courseId)) throw new BusinessException(ErrorCode.NOT_ENROLLED);
        if (await _db.Reviews.AnyAsync(x => x.StudentId == studentId && x.CourseId == courseId))
            throw new BusinessException(ErrorCode.ALREADY_REVIEWED);

        var review = new ReviewEntity { StudentId = studentId, CourseId = courseId, Rating = r.Rating.Value, Comment = r.Comment };
        _db.Reviews.Add(review);
        await _db.SaveChangesAsync();

        await RecomputeCourseAggregates(course.Id);
        return (await ToResponses(new List<ReviewEntity> { review }))[0];
    });

    public async Task<PageResponse<List<ReviewResponse>>> FindByCourseIdAsync(long courseId, int pageNumber, int pageSize)
    {
        await GetCourseOrThrow(courseId);
        var (items, total) = await Paginate(
            _db.Reviews.Where(r => r.CourseId == courseId).OrderByDescending(r => r.CreateDate).ThenByDescending(r => r.Id),
            pageNumber, pageSize);
        return new PageResponse<List<ReviewResponse>>(await ToResponses(items), Math.Max(pageNumber - 1, 0) + 1, Math.Max(pageSize, 1), total);
    }

    /// <summary>Null (JSON data:null) when the student has not reviewed the course yet.</summary>
    public async Task<ReviewResponse> FindMyReviewAsync(long courseId)
    {
        await GetCourseOrThrow(courseId);
        var studentId = _user.UserId;
        var review = await _db.Reviews.FirstOrDefaultAsync(r => r.StudentId == studentId && r.CourseId == courseId);
        return review == null ? null : (await ToResponses(new List<ReviewEntity> { review }))[0];
    }

    public Task<ReviewResponse> UpdateAsync(long id, ReviewRequest r) => _db.RunAsync(async () =>
    {
        var review = await GetReviewOrThrow(id);
        AssertOwner(review);

        review.Rating = r.Rating.Value;
        review.Comment = r.Comment;
        await _db.SaveChangesAsync();

        await RecomputeCourseAggregates(review.CourseId);
        return (await ToResponses(new List<ReviewEntity> { review }))[0];
    });

    public Task DeleteAsync(long id) => _db.RunAsync(async () =>
    {
        var review = await GetReviewOrThrow(id);
        if (!_user.HasRole("ADMIN")) AssertOwner(review);

        var courseId = review.CourseId;
        _db.Reviews.Remove(review); // soft delete
        await _db.SaveChangesAsync();

        await RecomputeCourseAggregates(courseId);
    });

    private async Task RecomputeCourseAggregates(long courseId)
    {
        var course = await GetCourseOrThrow(courseId);
        var ratings = await _db.Reviews.Where(r => r.CourseId == courseId).Select(r => r.Rating).ToListAsync();

        if (ratings.Count == 0)
        {
            course.RatingAvg = null;
            course.TotalReviews = 0;
        }
        else
        {
            course.RatingAvg = Math.Round(ratings.Average() * 10.0, MidpointRounding.AwayFromZero) / 10.0;
            course.TotalReviews = ratings.Count;
        }
        await _db.SaveChangesAsync();
    }

    private void AssertOwner(ReviewEntity review)
    {
        var uid = _user.UserId;
        if (uid == null || uid != review.StudentId) throw new BusinessException(ErrorCode.REVIEW_ACCESS_DENIED);
    }

    private async Task<ReviewEntity> GetReviewOrThrow(long id) =>
        await _db.Reviews.FirstOrDefaultAsync(r => r.Id == id) ?? throw new BusinessException(ErrorCode.REVIEW_NOT_FOUND);

    private async Task<List<ReviewResponse>> ToResponses(List<ReviewEntity> reviews)
    {
        var ids = reviews.Select(r => r.StudentId).Distinct().ToList();
        var names = await _db.Users.Where(u => ids.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.FullName);
        return reviews.Select(r => new ReviewResponse
        {
            Id = r.Id,
            CourseId = r.CourseId,
            StudentId = r.StudentId,
            StudentName = names.GetValueOrDefault(r.StudentId),
            Rating = r.Rating,
            Comment = r.Comment,
            CreateDate = r.CreateDate,
        }).ToList();
    }
}
