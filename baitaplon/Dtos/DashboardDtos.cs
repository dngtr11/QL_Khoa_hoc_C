using baitaplon.Common;

namespace baitaplon.Dtos;

public class RevenuePointResponse
{
    /// <summary>Bucket key: "yyyy-MM-dd" (DAY), "yyyy-MM" (MONTH) or "yyyy" (YEAR).</summary>
    public string Period { get; set; }
    public decimal Revenue { get; set; }
}

public class TopCourseResponse
{
    public long CourseId { get; set; }
    public string Title { get; set; }
    public int TotalStudents { get; set; }
    public decimal Revenue { get; set; }
    public double? RatingAvg { get; set; }
}

public class InstructorCourseResponse
{
    public long CourseId { get; set; }
    public string Title { get; set; }
    public string Status { get; set; }
    public int TotalStudents { get; set; }
    public decimal Revenue { get; set; }
    public double? RatingAvg { get; set; }
    public int? TotalReviews { get; set; }
}

public class StudentCourseProgressResponse
{
    public long CourseId { get; set; }
    public string Title { get; set; }
    public int ProgressPercent { get; set; }
    public string Status { get; set; }
}

public class AdminDashboardResponse
{
    public decimal TotalRevenue { get; set; }
    /// <summary>Portion retained by the platform after instructor commission.</summary>
    public decimal PlatformRevenue { get; set; }
    /// <summary>Total commission credited to instructors for the paid orders in range.</summary>
    public decimal InstructorEarnings { get; set; }
    public decimal AverageOrderValue { get; set; }
    public long TotalOrders { get; set; }
    public long PendingOrders { get; set; }
    public long FailedOrders { get; set; }
    public long CancelledOrders { get; set; }
    /// <summary>Paid orders whose amount or 70/30 ledger split does not reconcile.</summary>
    public long FinancialDataIssues { get; set; }
    public long TotalStudents { get; set; }
    public long TotalInstructors { get; set; }
    public long TotalCourses { get; set; }
    public long PublishedCourses { get; set; }
    public List<RevenuePointResponse> RevenueSeries { get; set; }
    public RevenueGroupBy GroupBy { get; set; }
    public DateOnly FromDate { get; set; }
    public DateOnly ToDate { get; set; }
    public List<TopCourseResponse> TopCourses { get; set; }
}

public class InstructorDashboardResponse
{
    public decimal TotalRevenue { get; set; }
    public int TotalStudents { get; set; }
    public int TotalCourses { get; set; }
    public List<InstructorCourseResponse> Courses { get; set; }
    /// <summary>Take-home amount after commission (gross order value is TotalRevenue).</summary>
    public decimal NetEarnings { get; set; }
    public List<RevenuePointResponse> RevenueSeries { get; set; }
    public RevenueGroupBy GroupBy { get; set; }
    public DateOnly FromDate { get; set; }
    public DateOnly ToDate { get; set; }
    /// <summary>Average progressPercent across non-cancelled enrollments in this instructor's courses, 0-100.</summary>
    public double AvgCompletionRate { get; set; }
    public InstructorCourseResponse TopCourse { get; set; }
}

public class StudentDashboardResponse
{
    public int TotalEnrolledCourses { get; set; }
    public int CompletedCourses { get; set; }
    public int InProgressCourses { get; set; }
    public double AvgProgressPercent { get; set; }
    public int TotalLessonsCompleted { get; set; }
    public long TotalWatchedSeconds { get; set; }
    public int TotalQuizzesTaken { get; set; }
    public double? AvgQuizScore { get; set; }
    public List<StudentCourseProgressResponse> CourseProgress { get; set; }
}
