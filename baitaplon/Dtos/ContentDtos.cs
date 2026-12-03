using System.ComponentModel.DataAnnotations;

namespace baitaplon.Dtos;

public class SectionRequest
{
    [Required(ErrorMessage = "title is mandatory")] public string Title { get; set; }
    public int? OrderIndex { get; set; }
}

public class SectionResponse
{
    public long Id { get; set; }
    public long CourseId { get; set; }
    public string Title { get; set; }
    public int? OrderIndex { get; set; }
    public List<LessonResponse> Lessons { get; set; }
}

public class LessonRequest
{
    [Required(ErrorMessage = "title is mandatory")] public string Title { get; set; }
    /// <summary>VIDEO | DOCUMENT | QUIZ</summary>
    [Required(ErrorMessage = "type is mandatory")] public string Type { get; set; }
    public string ContentUrl { get; set; }
    public int? DurationSeconds { get; set; }
    public int? OrderIndex { get; set; }
    public bool? IsPreview { get; set; }
}

public class LessonResponse
{
    public long Id { get; set; }
    public long SectionId { get; set; }
    public string Title { get; set; }
    public string Type { get; set; }
    public string ContentUrl { get; set; }
    public int? DurationSeconds { get; set; }
    public int? OrderIndex { get; set; }
    public bool? IsPreview { get; set; }
}

public class LessonProgressUpdateRequest
{
    public int? WatchedSeconds { get; set; }
    public bool? MarkCompleted { get; set; }
}

public class LessonProgressResponse
{
    public long LessonId { get; set; }
    public long SectionId { get; set; }
    public string Title { get; set; }
    public string Type { get; set; }
    public int? DurationSeconds { get; set; }
    public bool? IsPreview { get; set; }
    public string Status { get; set; }
    public int? WatchedSeconds { get; set; }
    public DateTime? CompletedAt { get; set; }
}

public class SectionProgressResponse
{
    public long SectionId { get; set; }
    public string SectionTitle { get; set; }
    public List<LessonProgressResponse> Lessons { get; set; }
}

public class CourseProgressResponse
{
    public long CourseId { get; set; }
    public string CourseTitle { get; set; }
    public int? ProgressPercent { get; set; }
    public string EnrollmentStatus { get; set; }
    public List<SectionProgressResponse> Sections { get; set; }
}
