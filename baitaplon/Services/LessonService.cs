using baitaplon.Data;
using baitaplon.Dtos;
using baitaplon.Entities;
using baitaplon.Infrastructure;

namespace baitaplon.Services;

public class LessonService : ContentServiceBase
{
    private readonly CourseOwnershipChecker _ownership;
    private readonly SoftDeleteCascader _cascader;

    public LessonService(AppDbContext db, ICurrentUser user, CourseOwnershipChecker ownership, SoftDeleteCascader cascader)
        : base(db, user)
    {
        _ownership = ownership;
        _cascader = cascader;
    }

    public async Task<LessonResponse> CreateAsync(long sectionId, LessonRequest r)
    {
        var section = await GetSectionOrThrow(sectionId);
        await AssertOwnership(section);

        var lesson = new LessonEntity
        {
            SectionId = sectionId,
            Title = r.Title,
            Type = r.Type,
            ContentUrl = r.ContentUrl,
            DurationSeconds = r.DurationSeconds,
            OrderIndex = r.OrderIndex,
            IsPreview = r.IsPreview,
        };
        _db.Lessons.Add(lesson);
        await _db.SaveChangesAsync();
        return ToResponse(lesson);
    }

    public async Task<LessonResponse> UpdateAsync(long id, LessonRequest r)
    {
        var lesson = await GetLessonOrThrow(id);
        await AssertOwnership(await GetSectionOrThrow(lesson.SectionId));

        lesson.Title = r.Title;
        lesson.Type = r.Type;
        lesson.ContentUrl = r.ContentUrl;
        lesson.DurationSeconds = r.DurationSeconds;
        lesson.OrderIndex = r.OrderIndex;
        lesson.IsPreview = r.IsPreview;
        await _db.SaveChangesAsync();
        return ToResponse(lesson);
    }

    public async Task<DeleteImpactResponse> GetDeleteImpactAsync(long id)
    {
        var lesson = await GetLessonOrThrow(id);
        var section = await GetSectionOrThrow(lesson.SectionId);
        await AssertOwnership(section);
        return _cascader.ToImpact(await _cascader.PlanForLessonAsync(lesson, section.CourseId));
    }

    public Task DeleteAsync(long id, bool confirmed) => _db.RunAsync(async () =>
    {
        var lesson = await GetLessonOrThrow(id);
        var section = await GetSectionOrThrow(lesson.SectionId);
        await AssertOwnership(section);
        var plan = await _cascader.PlanForLessonAsync(lesson, section.CourseId);
        _cascader.AssertConfirmed(plan, confirmed);
        await _cascader.ExecuteAsync(plan);
    });

    private async Task AssertOwnership(CourseSectionEntity section) =>
        _ownership.AssertOwnershipOrAdmin(await GetCourseOrThrow(section.CourseId));

    private static LessonResponse ToResponse(LessonEntity l) => new()
    {
        Id = l.Id,
        SectionId = l.SectionId,
        Title = l.Title,
        Type = l.Type,
        ContentUrl = l.ContentUrl,
        DurationSeconds = l.DurationSeconds,
        OrderIndex = l.OrderIndex,
        IsPreview = l.IsPreview,
    };
}
