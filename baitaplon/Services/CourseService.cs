using baitaplon.Common;
using baitaplon.Data;
using baitaplon.Dtos;
using baitaplon.Entities;
using baitaplon.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Services;

public class CourseService : ContentServiceBase
{
    private const string Published = "PUBLISHED";
    private const string Draft = "DRAFT";
    private const string PendingReview = "PENDING_REVIEW";
    private const string Archived = "ARCHIVED";

    private readonly CourseOwnershipChecker _ownership;
    private readonly SoftDeleteCascader _cascader;

    private readonly ILogger<CourseService> _log;

    public CourseService(AppDbContext db, ICurrentUser user, CourseOwnershipChecker ownership, SoftDeleteCascader cascader, ILogger<CourseService> log)
        : base(db, user)
    {
        _log = log;
        _ownership = ownership;
        _cascader = cascader;
    }

    public async Task<PageResponse<List<CourseResponse>>> SearchAsync(string keyword, long? categoryId,
        decimal? minPrice, decimal? maxPrice, string level, int pageNumber, int pageSize)
    {
        var q = _db.Courses.Where(c => c.Status == Published);
        if (!string.IsNullOrWhiteSpace(keyword)) { var k = keyword.ToLower(); q = q.Where(c => c.Title.ToLower().Contains(k)); }
        if (categoryId != null) q = q.Where(c => c.CategoryId == categoryId);
        if (minPrice != null) q = q.Where(c => c.Price >= minPrice);
        if (maxPrice != null) q = q.Where(c => c.Price <= maxPrice);
        if (!string.IsNullOrWhiteSpace(level)) q = q.Where(c => c.Level == level);
        return await ToPage(q.OrderBy(c => c.Id), pageNumber, pageSize);
    }

    public Task<PageResponse<List<CourseResponse>>> FindMyCoursesAsync(int pageNumber, int pageSize)
    {
        var uid = _user.UserId;
        return ToPage(_db.Courses.Where(c => c.InstructorId == uid).OrderBy(c => c.Id), pageNumber, pageSize);
    }

    public Task<PageResponse<List<CourseResponse>>> FindAllForAdminAsync(string keyword, string status, int pageNumber, int pageSize)
    {
        IQueryable<CourseEntity> q = _db.Courses;
        if (!string.IsNullOrWhiteSpace(keyword)) { var k = keyword.Trim().ToLower(); q = q.Where(c => c.Title.ToLower().Contains(k)); }
        if (!string.IsNullOrWhiteSpace(status)) { var s = status.Trim().ToUpperInvariant(); q = q.Where(c => c.Status == s); }
        return ToPage(q.OrderBy(c => c.Id), pageNumber, Math.Min(Math.Max(pageSize, 1), 100));
    }

    public async Task<CourseResponse> FindByIdAsync(long id) => (await ToResponses(new List<CourseEntity> { await GetCourseOrThrow(id) }))[0];

    public async Task<CourseResponse> CreateAsync(CourseRequest r)
    {
        if (await _db.Courses.AnyAsync(c => c.Slug == r.Slug)) throw new BusinessException(ErrorCode.DATA_ALREADY_EXISTS);
        if (!await _db.Categories.AnyAsync(c => c.Id == r.CategoryId)) throw new BusinessException(ErrorCode.CATEGORY_NOT_FOUND);

        var course = new CourseEntity
        {
            Title = r.Title,
            Slug = r.Slug,
            ShortDescription = r.ShortDescription,
            Description = r.Description,
            ThumbnailUrl = r.ThumbnailUrl,
            Price = r.Price.Value,
            DiscountPrice = r.DiscountPrice,
            Level = r.Level,
            Status = Draft,
            CategoryId = r.CategoryId.Value,
            InstructorId = _user.UserId,
        };
        _db.Courses.Add(course);
        await _db.SaveChangesAsync();
        return (await ToResponses(new List<CourseEntity> { course }))[0];
    }

    public async Task<CourseResponse> UpdateAsync(long id, CourseRequest r)
    {
        var course = await GetCourseOrThrow(id);
        _ownership.AssertOwnershipOrAdmin(course);

        if (await _db.Courses.AnyAsync(c => c.Slug == r.Slug && c.Id != id)) throw new BusinessException(ErrorCode.DATA_ALREADY_EXISTS);
        if (!await _db.Categories.AnyAsync(c => c.Id == r.CategoryId)) throw new BusinessException(ErrorCode.CATEGORY_NOT_FOUND);

        course.Title = r.Title;
        course.Slug = r.Slug;
        course.ShortDescription = r.ShortDescription;
        course.Description = r.Description;
        course.ThumbnailUrl = r.ThumbnailUrl;
        course.Price = r.Price.Value;
        course.DiscountPrice = r.DiscountPrice;
        course.Level = r.Level;
        course.CategoryId = r.CategoryId.Value;
        await _db.SaveChangesAsync();
        return (await ToResponses(new List<CourseEntity> { course }))[0];
    }

    public async Task<DeleteImpactResponse> GetDeleteImpactAsync(long id)
    {
        var course = await GetCourseOrThrow(id);
        _ownership.AssertOwnershipOrAdmin(course);
        return _cascader.ToImpact(await _cascader.PlanForCourseAsync(course));
    }

    public Task DeleteAsync(long id, bool confirmed) => _db.RunAsync(async () =>
    {
        var course = await GetCourseOrThrow(id);
        _ownership.AssertOwnershipOrAdmin(course);
        var plan = await _cascader.PlanForCourseAsync(course);
        _cascader.AssertConfirmed(plan, confirmed);
        await _cascader.ExecuteAsync(plan);
    });

    public async Task<CourseResponse> UpdateStatusAsync(long id, string status, string reason)
    {
        var course = await GetCourseOrThrow(id);
        var current = course.Status;
        var isRejection = current == PendingReview && status == Draft;

        if (current == Draft && status == PendingReview)
        {
            // owning instructor submits for review (admin may act on their behalf)
            _ownership.AssertOwnershipOrAdmin(course);
            // resubmission: the previous rejection reason no longer applies
            course.RejectionReason = null;
        }
        else if (current == PendingReview && (status == Published || status == Draft))
        {
            // admin approves (-> PUBLISHED) or rejects (-> DRAFT) a submission
            AssertAdmin();
            if (isRejection)
            {
                if (string.IsNullOrWhiteSpace(reason)) throw new BusinessException(ErrorCode.INPUT_INVALID);
                course.RejectionReason = reason.Trim();
            }
            else course.RejectionReason = null;
        }
        else if ((current == Published && status == Archived) || (current == Archived && status == Published))
        {
            AssertAdmin();
        }
        else throw new BusinessException(ErrorCode.INVALID_STATUS_TRANSITION);

        course.Status = status;
        await _db.SaveChangesAsync();
        _log.LogInformation("Course {CourseId} status {From} -> {To} by {UserId}", course.Id, current, status, _user.UserId);
        return (await ToResponses(new List<CourseEntity> { course }))[0];
    }

    public Task<PageResponse<List<CourseResponse>>> FindPendingReviewAsync(int pageNumber, int pageSize) =>
        ToPage(_db.Courses.Where(c => c.Status == PendingReview).OrderBy(c => c.Id), pageNumber, pageSize);

    /// <summary>Rejected by an admin and not resubmitted yet: DRAFT but still carrying RejectionReason.</summary>
    public Task<PageResponse<List<CourseResponse>>> FindRejectedAsync(int pageNumber, int pageSize) =>
        ToPage(_db.Courses.Where(c => c.Status == Draft && c.RejectionReason != null).OrderBy(c => c.Id), pageNumber, pageSize);

    public async Task<PageResponse<List<CourseStudentResponse>>> FindStudentsAsync(long courseId, int pageNumber, int pageSize)
    {
        var course = await GetCourseOrThrow(courseId);
        _ownership.AssertOwnershipOrAdmin(course);

        var (enrollments, total) = await Paginate(_db.Enrollments.Where(e => e.CourseId == courseId).OrderBy(e => e.Id), pageNumber, pageSize);
        var ids = enrollments.Select(e => e.StudentId).Distinct().ToList();
        var students = await _db.Users.Where(u => ids.Contains(u.Id)).ToDictionaryAsync(u => u.Id);

        var content = enrollments.Select(e =>
        {
            students.TryGetValue(e.StudentId, out var s);
            return new CourseStudentResponse
            {
                StudentId = e.StudentId,
                StudentName = s?.FullName,
                StudentEmail = s?.Email,
                EnrollmentStatus = e.Status,
                ProgressPercent = e.ProgressPercent,
                EnrolledAt = e.EnrolledAt,
                CompletedAt = e.CompletedAt,
            };
        }).ToList();
        return new PageResponse<List<CourseStudentResponse>>(content, pageNumber, pageSize, total);
    }

    private void AssertAdmin()
    {
        if (!_user.HasRole("ADMIN")) throw new BusinessException(ErrorCode.COURSE_ACCESS_DENIED);
    }

    private async Task<PageResponse<List<CourseResponse>>> ToPage(IQueryable<CourseEntity> ordered, int pageNumber, int pageSize)
    {
        var (items, total) = await Paginate(ordered, pageNumber, pageSize);
        return new PageResponse<List<CourseResponse>>(await ToResponses(items), Math.Max(pageNumber - 1, 0) + 1, Math.Max(pageSize, 1), total);
    }

    /// <summary>Resolves category/instructor names for a batch (Java did 2 lookups per course).</summary>
    private async Task<List<CourseResponse>> ToResponses(List<CourseEntity> courses)
    {
        var catIds = courses.Select(c => c.CategoryId).Distinct().ToList();
        var insIds = courses.Select(c => c.InstructorId).Distinct().ToList();
        var categories = await _db.Categories.Where(c => catIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id, c => c.Name);
        var instructors = await _db.Users.Where(u => insIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.FullName);

        return courses.Select(c => new CourseResponse
        {
            Id = c.Id,
            Title = c.Title,
            Slug = c.Slug,
            ShortDescription = c.ShortDescription,
            Description = c.Description,
            ThumbnailUrl = c.ThumbnailUrl,
            Price = c.Price,
            DiscountPrice = c.DiscountPrice,
            Level = c.Level,
            Status = c.Status,
            RejectionReason = c.RejectionReason,
            CategoryId = c.CategoryId,
            CategoryName = categories.GetValueOrDefault(c.CategoryId),
            InstructorId = c.InstructorId,
            InstructorName = c.InstructorId != null ? instructors.GetValueOrDefault(c.InstructorId) : null,
            TotalDurationMinutes = c.TotalDurationMinutes,
            RatingAvg = c.RatingAvg,
            TotalReviews = c.TotalReviews,
            TotalStudents = c.TotalStudents,
            CreateDate = c.CreateDate,
        }).ToList();
    }
}
