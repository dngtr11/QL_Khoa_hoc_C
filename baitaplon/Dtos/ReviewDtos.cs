using System.ComponentModel.DataAnnotations;

namespace baitaplon.Dtos;

/// <summary>Java @Min(1)/@Max(5) with their two separate messages.</summary>
[AttributeUsage(AttributeTargets.Property)]
public sealed class RatingRangeAttribute : ValidationAttribute
{
    protected override ValidationResult IsValid(object value, ValidationContext context)
    {
        if (value is not int rating) return ValidationResult.Success; // null handled by [Required]
        if (rating < 1) return new ValidationResult("rating must be at least 1");
        if (rating > 5) return new ValidationResult("rating must be at most 5");
        return ValidationResult.Success;
    }
}

public class ReviewRequest
{
    [Required(ErrorMessage = "rating is mandatory")]
    [RatingRange]
    public int? Rating { get; set; }
    public string Comment { get; set; }
}

public class ReviewResponse
{
    public long Id { get; set; }
    public long CourseId { get; set; }
    public string StudentId { get; set; }
    public string StudentName { get; set; }
    public int Rating { get; set; }
    public string Comment { get; set; }
    public DateTime? CreateDate { get; set; }
}
