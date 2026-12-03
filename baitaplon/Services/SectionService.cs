using baitaplon.Common;
using baitaplon.Data;
using baitaplon.Dtos;
using baitaplon.Entities;
using baitaplon.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Services;

public class SectionService : ContentServiceBase
{
    private readonly CourseOwnershipChecker _ownership;
    private readonly SoftDeleteCascader _cascader;

    public SectionService(AppDbContext db, ICurrentUser user, CourseOwnershipChecker ownership, SoftDeleteCascader cascader)
        : base(db, user)
    {
        _ownership = ownership;
        _cascader = cascader;
    }

    public async Task<List<SectionResponse>> FindByCourseIdAsync(long courseId)
    {
        var course = await GetCourseOrThrow(courseId);
        var canViewFull = _ownership.IsOwnerOrAdmin(course) || await IsActivelyEnrolled(courseId);

        var sections = await _db.Sections.Where(s => s.CourseId == courseId).OrderBy(s => s.OrderIndex).ThenBy(s => s.Id).ToListAsync();
        var ids = sections.Select(s => s.Id).ToList();
        var lessons = await _db.Lessons.Where(l => ids.Contains(l.SectionId)).OrderBy(l => l.OrderIndex).ThenBy(l => l.Id).ToListAsync();
        var bySection = lessons.ToLookup(l => l.SectionId);

        return sections.Select(s => ToResponse(s, bySection[s.Id], canViewFull)).ToList();
    }

    public async Task<SectionResponse> CreateAsync(long courseId, SectionRequest r)
    {
        var course = await GetCourseOrThrow(courseId);
        _ownership.AssertOwnershipOrAdmin(course);

        var section = new CourseSectionEntity { CourseId = courseId, Title = r.Title, OrderIndex = r.OrderIndex };
        _db.Sections.Add(section);
        await _db.SaveChangesAsync();
        return await ToResponseWithLessons(section);
    }

    public async Task<SectionResponse> UpdateAsync(long id, SectionRequest r)
    {
        var section = await GetSectionOrThrow(id);
        _ownership.AssertOwnershipOrAdmin(await GetCourseOrThrow(section.CourseId));

        section.Title = r.Title;
        section.OrderIndex = r.OrderIndex;
        await _db.SaveChangesAsync();
        return await ToResponseWithLessons(section);
    }

    public async Task<DeleteImpactResponse> GetDeleteImpactAsync(long id)
    {
        var section = await GetSectionOrThrow(id);
        _ownership.AssertOwnershipOrAdmin(await GetCourseOrThrow(section.CourseId));
        return _cascader.ToImpact(await _cascader.PlanForSectionAsync(section));
    }

    public Task DeleteAsync(long id, bool confirmed) => _db.RunAsync(async () =>
    {
        var section = await GetSectionOrThrow(id);
        _ownership.AssertOwnershipOrAdmin(await GetCourseOrThrow(section.CourseId));
        var plan = await _cascader.PlanForSectionAsync(section);
        _cascader.AssertConfirmed(plan, confirmed);
        await _cascader.ExecuteAsync(plan);
    });

    private async Task<SectionResponse> ToResponseWithLessons(CourseSectionEntity section)
    {
        var lessons = await _db.Lessons.Where(l => l.SectionId == section.Id).OrderBy(l => l.OrderIndex).ThenBy(l => l.Id).ToListAsync();
        return ToResponse(section, lessons, true);
    }

    private static SectionResponse ToResponse(CourseSectionEntity s, IEnumerable<LessonEntity> lessons, bool canViewFull) => new()
    {
        Id = s.Id,
        CourseId = s.CourseId,
        Title = s.Title,
        OrderIndex = s.OrderIndex,
        // contentUrl of non-preview lessons is hidden from people who may not view the full course
        Lessons = lessons.Select(l => new LessonResponse
        {
            Id = l.Id,
            SectionId = l.SectionId,
            Title = l.Title,
            Type = l.Type,
            ContentUrl = (l.IsPreview == true || canViewFull) ? l.ContentUrl : null,
            DurationSeconds = l.DurationSeconds,
            OrderIndex = l.OrderIndex,
            IsPreview = l.IsPreview,
        }).ToList(),
    };
}
