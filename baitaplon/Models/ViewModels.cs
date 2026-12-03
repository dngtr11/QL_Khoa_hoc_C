using System.ComponentModel.DataAnnotations;
using baitaplon.Dtos;

namespace baitaplon.Models;

public class LoginViewModel
{
    [Required(ErrorMessage = "Email is required")]
    [EmailAddress(ErrorMessage = "Email is not valid")]
    public string Email { get; set; }

    [Required(ErrorMessage = "Password is required")]
    [DataType(DataType.Password)]
    public string Password { get; set; }

    public bool RememberMe { get; set; }
    public string ReturnUrl { get; set; }
}

public class RegisterViewModel
{
    [Required(ErrorMessage = "Full name is required")]
    [StringLength(100, ErrorMessage = "Full name must be at most 100 characters")]
    public string FullName { get; set; }

    [Required(ErrorMessage = "Email is required")]
    [EmailAddress(ErrorMessage = "Email is not valid")]
    public string Email { get; set; }

    [Required(ErrorMessage = "Password is required")]
    [StringLength(100, MinimumLength = 8, ErrorMessage = "Password must be 8-100 characters")]
    [DataType(DataType.Password)]
    public string Password { get; set; }

    [Required(ErrorMessage = "Please confirm the password")]
    [Compare(nameof(Password), ErrorMessage = "Passwords do not match")]
    [DataType(DataType.Password)]
    public string ConfirmPassword { get; set; }

    /// <summary>Only STUDENT or INSTRUCTOR is honoured; anything else (e.g. ADMIN) is treated as STUDENT on the server.</summary>
    public string AccountType { get; set; } = "STUDENT";
}

public class CourseListViewModel
{
    public List<CourseResponse> Courses { get; set; } = new();
    public List<CategoryResponse> Categories { get; set; } = new();
    public string Keyword { get; set; }
    public long? CategoryId { get; set; }
    public string Level { get; set; }
    public decimal? MinPrice { get; set; }
    public decimal? MaxPrice { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 9;
    public long TotalElements { get; set; }
    public int TotalPages => (int)Math.Ceiling(TotalElements / (double)Math.Max(PageSize, 1));
}

public class CourseDetailViewModel
{
    public CourseResponse Course { get; set; }
    public List<SectionResponse> Sections { get; set; } = new();
    public List<ReviewResponse> Reviews { get; set; } = new();
}

public class PagedViewModel<T>
{
    public List<T> Items { get; set; } = new();
    public string Keyword { get; set; }
    public string Filter { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 10;
    public long TotalElements { get; set; }
    public int TotalPages => (int)Math.Ceiling(TotalElements / (double)Math.Max(PageSize, 1));
}

public class ErrorViewModel
{
    public int Code { get; set; } = 500;
    public string Title { get; set; }
    public string Message { get; set; }
    public string RequestId { get; set; }
}
