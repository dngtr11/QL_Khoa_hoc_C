using System.ComponentModel.DataAnnotations;

namespace baitaplon.Dtos;

public class CourseRequest
{
    [Required(ErrorMessage = "title is mandatory")] public string Title { get; set; }
    [Required(ErrorMessage = "slug is mandatory")] public string Slug { get; set; }
    public string ShortDescription { get; set; }
    public string Description { get; set; }
    public string ThumbnailUrl { get; set; }
    [Required(ErrorMessage = "price is mandatory")]
    [Range(0.0, double.MaxValue, ErrorMessage = "price must not be negative")]
    public decimal? Price { get; set; }
    public decimal? DiscountPrice { get; set; }
    [Required(ErrorMessage = "level is mandatory")] public string Level { get; set; }
    [Required(ErrorMessage = "categoryId is mandatory")] public long? CategoryId { get; set; }
}

public class CourseStatusRequest
{
    [Required(ErrorMessage = "status is mandatory")] public string Status { get; set; }
    /// <summary>Required when an admin rejects a PENDING_REVIEW course (status=DRAFT); ignored otherwise.</summary>
    public string Reason { get; set; }
}

public class CourseResponse
{
    public long Id { get; set; }
    public string Title { get; set; }
    public string Slug { get; set; }
    public string ShortDescription { get; set; }
    public string Description { get; set; }
    public string ThumbnailUrl { get; set; }
    public decimal Price { get; set; }
    public decimal? DiscountPrice { get; set; }
    public string Level { get; set; }
    public string Status { get; set; }
    public string RejectionReason { get; set; }
    public long CategoryId { get; set; }
    public string CategoryName { get; set; }
    public string InstructorId { get; set; }
    public string InstructorName { get; set; }
    public int? TotalDurationMinutes { get; set; }
    public double? RatingAvg { get; set; }
    public int? TotalReviews { get; set; }
    public int? TotalStudents { get; set; }
    public DateTime? CreateDate { get; set; }
}

public class CourseStudentResponse
{
    public string StudentId { get; set; }
    public string StudentName { get; set; }
    public string StudentEmail { get; set; }
    public string EnrollmentStatus { get; set; }
    public int? ProgressPercent { get; set; }
    public DateTime? EnrolledAt { get; set; }
    public DateTime? CompletedAt { get; set; }
}

public class EnrollmentResponse
{
    public long Id { get; set; }
    public long CourseId { get; set; }
    public string CourseTitle { get; set; }
    public string CourseThumbnailUrl { get; set; }
    public string Status { get; set; }
    public int? ProgressPercent { get; set; }
    public DateTime? EnrolledAt { get; set; }
    public DateTime? CompletedAt { get; set; }
}
