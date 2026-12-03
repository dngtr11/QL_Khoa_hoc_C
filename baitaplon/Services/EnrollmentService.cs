using baitaplon.Data;
using baitaplon.Dtos;
using baitaplon.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Services;

public class EnrollmentService : ContentServiceBase
{
    public EnrollmentService(AppDbContext db, ICurrentUser user) : base(db, user) { }

    public async Task<List<EnrollmentResponse>> FindMyEnrollmentsAsync()
    {
        var studentId = _user.UserId;
        var enrollments = await _db.Enrollments.Where(e => e.StudentId == studentId).OrderBy(e => e.Id).ToListAsync();
        var courseIds = enrollments.Select(e => e.CourseId).Distinct().ToList();
        var courses = await _db.Courses.Where(c => courseIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id);

        return enrollments.Select(e =>
        {
            courses.TryGetValue(e.CourseId, out var c);
            return new EnrollmentResponse
            {
                Id = e.Id,
                CourseId = e.CourseId,
                CourseTitle = c?.Title,
                CourseThumbnailUrl = c?.ThumbnailUrl,
                Status = e.Status,
                ProgressPercent = e.ProgressPercent,
                EnrolledAt = e.EnrolledAt,
                CompletedAt = e.CompletedAt,
            };
        }).ToList();
    }
}
