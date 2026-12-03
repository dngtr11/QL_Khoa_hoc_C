using baitaplon.Common;
using baitaplon.Data;
using baitaplon.Entities;
using baitaplon.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Services;

/// <summary>Lookup helpers shared by the course / section / lesson / quiz / progress / review services.
/// Abstract, so Program.cs does not register it itself.</summary>
public abstract class ContentServiceBase
{
    protected readonly AppDbContext _db;
    protected readonly ICurrentUser _user;

    protected ContentServiceBase(AppDbContext db, ICurrentUser user)
    {
        _db = db;
        _user = user;
    }

    protected async Task<CourseEntity> GetCourseOrThrow(long id) =>
        await _db.Courses.FirstOrDefaultAsync(c => c.Id == id) ?? throw new BusinessException(ErrorCode.COURSE_NOT_FOUND);

    protected async Task<CourseSectionEntity> GetSectionOrThrow(long id) =>
        await _db.Sections.FirstOrDefaultAsync(s => s.Id == id) ?? throw new BusinessException(ErrorCode.SECTION_NOT_FOUND);

    protected async Task<LessonEntity> GetLessonOrThrow(long id) =>
        await _db.Lessons.FirstOrDefaultAsync(l => l.Id == id) ?? throw new BusinessException(ErrorCode.LESSON_NOT_FOUND);

    protected async Task<QuizEntity> GetQuizOrThrow(long id) =>
        await _db.Quizzes.FirstOrDefaultAsync(q => q.Id == id) ?? throw new BusinessException(ErrorCode.QUIZ_NOT_FOUND);

    protected async Task<CourseEntity> GetCourseForLesson(LessonEntity lesson)
    {
        var section = await GetSectionOrThrow(lesson.SectionId);
        return await GetCourseOrThrow(section.CourseId);
    }

    /// <summary>ACTIVE or COMPLETED enrollment of the current user.</summary>
    protected async Task<bool> IsActivelyEnrolled(long courseId)
    {
        var uid = _user.UserId;
        if (uid == null) return false;
        return await _db.Enrollments.AnyAsync(e => e.StudentId == uid && e.CourseId == courseId
            && (e.Status == "ACTIVE" || e.Status == "COMPLETED"));
    }

    /// <summary>1-based page number (Java PageRequest.of(max(n-1,0), size)).</summary>
    protected static async Task<(List<T> Items, long Total)> Paginate<T>(IQueryable<T> ordered, int pageNumber, int pageSize)
    {
        var size = Math.Max(pageSize, 1);
        var total = await ordered.LongCountAsync();
        var items = await ordered.Skip(Math.Max(pageNumber - 1, 0) * size).Take(size).ToListAsync();
        return (items, total);
    }
}

/// <summary>Runs work in one transaction, or joins the caller's if one is already open
/// (Java @Transactional propagation REQUIRED).</summary>
public static class LearningTx
{
    public static async Task RunAsync(this AppDbContext db, Func<Task> work)
    {
        if (db.Database.CurrentTransaction != null) { await work(); return; }
        await using var tx = await db.Database.BeginTransactionAsync();
        await work();
        await tx.CommitAsync();
    }

    public static async Task<T> RunAsync<T>(this AppDbContext db, Func<Task<T>> work)
    {
        if (db.Database.CurrentTransaction != null) return await work();
        await using var tx = await db.Database.BeginTransactionAsync();
        var result = await work();
        await tx.CommitAsync();
        return result;
    }
}
