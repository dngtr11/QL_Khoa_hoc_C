using baitaplon.Common;
using baitaplon.Data;
using baitaplon.Dtos;
using baitaplon.Entities;
using baitaplon.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Services;

public class ProgressService : ContentServiceBase
{
    private const string NotStarted = "NOT_STARTED";
    private const string InProgress = "IN_PROGRESS";
    private const string Completed = "COMPLETED";
    private const double CompletionThresholdRatio = 0.9;

    public ProgressService(AppDbContext db, ICurrentUser user) : base(db, user) { }

    public async Task<CourseProgressResponse> GetCourseProgressAsync(long courseId)
    {
        var course = await GetCourseOrThrow(courseId);
        var studentId = _user.UserId;
        var enrollment = await GetActiveEnrollmentOrThrow(studentId, courseId);

        var sections = await _db.Sections.Where(s => s.CourseId == courseId).OrderBy(s => s.OrderIndex).ThenBy(s => s.Id).ToListAsync();
        var sectionIds = sections.Select(s => s.Id).ToList();
        var lessons = sectionIds.Count == 0
            ? new List<LessonEntity>()
            : await _db.Lessons.Where(l => sectionIds.Contains(l.SectionId)).OrderBy(l => l.OrderIndex).ThenBy(l => l.Id).ToListAsync();
        var bySection = lessons.ToLookup(l => l.SectionId);

        var lessonIds = lessons.Select(l => l.Id).ToList();
        var progressByLesson = lessonIds.Count == 0
            ? new Dictionary<long, LessonProgressEntity>()
            : (await _db.LessonProgresses.Where(p => p.StudentId == studentId && lessonIds.Contains(p.LessonId)).ToListAsync())
                .GroupBy(p => p.LessonId).ToDictionary(g => g.Key, g => g.First());

        return new CourseProgressResponse
        {
            CourseId = course.Id,
            CourseTitle = course.Title,
            ProgressPercent = enrollment.ProgressPercent,
            EnrollmentStatus = enrollment.Status,
            Sections = sections.Select(s => new SectionProgressResponse
            {
                SectionId = s.Id,
                SectionTitle = s.Title,
                Lessons = bySection[s.Id].Select(l => ToLessonProgress(l, progressByLesson.GetValueOrDefault(l.Id))).ToList(),
            }).ToList(),
        };
    }

    public Task<LessonProgressResponse> UpdateLessonProgressAsync(long lessonId, LessonProgressUpdateRequest request) => _db.RunAsync(async () =>
    {
        var lesson = await GetLessonOrThrow(lessonId);
        var section = await GetSectionOrThrow(lesson.SectionId);
        var courseId = section.CourseId;

        var studentId = _user.UserId;
        var enrollment = await GetActiveEnrollmentOrThrow(studentId, courseId);
        var progress = await GetOrNewProgress(studentId, lessonId);
        var duration = lesson.DurationSeconds;

        if (request.WatchedSeconds != null)
        {
            var watched = request.WatchedSeconds.Value;
            watched = duration is > 0 ? Math.Max(0, Math.Min(watched, duration.Value)) : Math.Max(0, watched);
            progress.WatchedSeconds = watched;
            if (progress.Status != Completed && watched > 0) progress.Status = InProgress;
        }

        if (duration is > 0 && progress.WatchedSeconds != null && progress.WatchedSeconds >= CompletionThresholdRatio * duration.Value)
            MarkCompleted(progress);

        if (request.MarkCompleted == true) MarkCompleted(progress);

        await SaveProgress(progress);
        await RecomputeEnrollmentProgress(enrollment, courseId, studentId);
        return ToLessonProgress(lesson, progress);
    });

    /// <summary>Called by QuizAttemptService when the student passes; joins its transaction.</summary>
    public Task MarkLessonCompletedForCurrentUserAsync(long lessonId) => _db.RunAsync(async () =>
    {
        var lesson = await GetLessonOrThrow(lessonId);
        var section = await GetSectionOrThrow(lesson.SectionId);
        var studentId = _user.UserId;
        var enrollment = await GetActiveEnrollmentOrThrow(studentId, section.CourseId);

        var progress = await GetOrNewProgress(studentId, lessonId);
        MarkCompleted(progress);
        await SaveProgress(progress);
        await RecomputeEnrollmentProgress(enrollment, section.CourseId, studentId);
    });

    private async Task<LessonProgressEntity> GetOrNewProgress(string studentId, long lessonId) =>
        await _db.LessonProgresses.FirstOrDefaultAsync(p => p.StudentId == studentId && p.LessonId == lessonId)
        ?? new LessonProgressEntity { StudentId = studentId, LessonId = lessonId, Status = NotStarted, WatchedSeconds = 0 };

    private async Task SaveProgress(LessonProgressEntity progress)
    {
        if (_db.Entry(progress).State == EntityState.Detached) _db.LessonProgresses.Add(progress);
        await _db.SaveChangesAsync();
    }

    private static void MarkCompleted(LessonProgressEntity progress)
    {
        progress.Status = Completed;
        progress.CompletedAt ??= DateTime.Now;
    }

    private async Task RecomputeEnrollmentProgress(EnrollmentEntity enrollment, long courseId, string studentId)
    {
        var lessonIds = await (from l in _db.Lessons
                               join s in _db.Sections on l.SectionId equals s.Id
                               where s.CourseId == courseId
                               select l.Id).ToListAsync();

        var completed = lessonIds.Count == 0 ? 0 : await _db.LessonProgresses
            .CountAsync(p => p.StudentId == studentId && lessonIds.Contains(p.LessonId) && p.Status == Completed);

        var percent = lessonIds.Count > 0 ? (int)Math.Round(100.0 * completed / lessonIds.Count, MidpointRounding.AwayFromZero) : 0;
        enrollment.ProgressPercent = percent;
        if (percent >= 100 && enrollment.Status != Completed)
        {
            enrollment.Status = Completed;
            enrollment.CompletedAt = DateTime.Now;
        }
        await _db.SaveChangesAsync();
    }

    private static LessonProgressResponse ToLessonProgress(LessonEntity lesson, LessonProgressEntity p) => new()
    {
        LessonId = lesson.Id,
        SectionId = lesson.SectionId,
        Title = lesson.Title,
        Type = lesson.Type,
        DurationSeconds = lesson.DurationSeconds,
        IsPreview = lesson.IsPreview,
        Status = p != null ? p.Status : NotStarted,
        WatchedSeconds = p != null ? p.WatchedSeconds : 0,
        CompletedAt = p?.CompletedAt,
    };

    private async Task<EnrollmentEntity> GetActiveEnrollmentOrThrow(string studentId, long courseId) =>
        await _db.Enrollments.FirstOrDefaultAsync(e => e.StudentId == studentId && e.CourseId == courseId
            && (e.Status == "ACTIVE" || e.Status == "COMPLETED"))
        ?? throw new BusinessException(ErrorCode.NOT_ENROLLED);
}
