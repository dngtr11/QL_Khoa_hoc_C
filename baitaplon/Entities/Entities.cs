namespace baitaplon.Entities;

/// <summary>Soft-delete + audit columns shared by most tables (Java BaseEntity).
/// A global query filter hides Deleted rows; use IgnoreQueryFilters() to read them.</summary>
public abstract class BaseEntity
{
    public long Id { get; set; }
    public DateTime? CreateDate { get; set; }
    public DateTime? ModifiedDate { get; set; }
    public string CreateBy { get; set; }
    public string ModifiedBy { get; set; }
    public bool Deleted { get; set; }
    public DateTime? DeletedAt { get; set; }
}

/// <summary>Soft-delete entities keyed by GUID string (users/roles/user_roles).</summary>
public abstract class GuidEntity
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public bool Deleted { get; set; }
    public DateTime? DeletedAt { get; set; }
}

// ---------------------------------------------------------------- auth
public class RoleEntity : GuidEntity { public string RoleName { get; set; } }

public class UserEntity : GuidEntity
{
    public string Username { get; set; }
    public string Email { get; set; }
    public string Password { get; set; }
    public string FullName { get; set; }

    // navigation properties
    public ICollection<UserRoleEntity> UserRoles { get; set; } = new List<UserRoleEntity>();
    public ICollection<CourseEntity> TaughtCourses { get; set; } = new List<CourseEntity>();
    public ICollection<EnrollmentEntity> Enrollments { get; set; } = new List<EnrollmentEntity>();
    public ICollection<OrderEntity> Orders { get; set; } = new List<OrderEntity>();
}

public class UserRoleEntity : GuidEntity
{
    public string UserId { get; set; }
    public string RoleId { get; set; }

    // navigation properties
    public UserEntity User { get; set; }
    public RoleEntity Role { get; set; }
}

public class PasswordResetTokenEntity : BaseEntity
{
    public string UserId { get; set; }
    public string Token { get; set; }
    public DateTime ExpiresAt { get; set; }
    public bool Used { get; set; }

    // navigation properties
    public UserEntity User { get; set; }
}

// -------------------------------------------------------------- course
public class CategoryEntity : BaseEntity
{
    public string Name { get; set; }
    public string Slug { get; set; }
    public string Description { get; set; }
    public long? ParentId { get; set; }

    // navigation properties
    public CategoryEntity Parent { get; set; }
    public ICollection<CategoryEntity> Children { get; set; } = new List<CategoryEntity>();
    public ICollection<CourseEntity> Courses { get; set; } = new List<CourseEntity>();
}

public class CourseEntity : BaseEntity
{
    public string Title { get; set; }
    public string Slug { get; set; }
    public string ShortDescription { get; set; }
    public string Description { get; set; }
    public string ThumbnailUrl { get; set; }
    public decimal Price { get; set; }
    public decimal? DiscountPrice { get; set; }
    /// <summary>BEGINNER | INTERMEDIATE | ADVANCED</summary>
    public string Level { get; set; }
    /// <summary>DRAFT | PENDING_REVIEW | PUBLISHED | ARCHIVED</summary>
    public string Status { get; set; }
    public string RejectionReason { get; set; }
    public long CategoryId { get; set; }
    public string InstructorId { get; set; }
    public int? TotalDurationMinutes { get; set; }
    public double? RatingAvg { get; set; }
    public int? TotalReviews { get; set; }
    public int? TotalStudents { get; set; }

    // navigation properties
    public CategoryEntity Category { get; set; }
    public UserEntity Instructor { get; set; }
    public ICollection<CourseSectionEntity> Sections { get; set; } = new List<CourseSectionEntity>();
    public ICollection<EnrollmentEntity> Enrollments { get; set; } = new List<EnrollmentEntity>();
    public ICollection<ReviewEntity> Reviews { get; set; } = new List<ReviewEntity>();
}

public class CourseSectionEntity : BaseEntity
{
    public long CourseId { get; set; }
    public string Title { get; set; }
    public int? OrderIndex { get; set; }

    // navigation properties
    public CourseEntity Course { get; set; }
    public ICollection<LessonEntity> Lessons { get; set; } = new List<LessonEntity>();
}

public class LessonEntity : BaseEntity
{
    public long SectionId { get; set; }
    public string Title { get; set; }
    /// <summary>VIDEO | DOCUMENT | QUIZ</summary>
    public string Type { get; set; }
    public string ContentUrl { get; set; }
    public int? DurationSeconds { get; set; }
    public int? OrderIndex { get; set; }
    public bool? IsPreview { get; set; }

    // navigation properties
    public CourseSectionEntity Section { get; set; }
    public ICollection<QuizEntity> Quizzes { get; set; } = new List<QuizEntity>();
    public ICollection<LessonProgressEntity> Progresses { get; set; } = new List<LessonProgressEntity>();
}

// ------------------------------------------------------------ learning
public class LessonProgressEntity : BaseEntity
{
    public string StudentId { get; set; }
    public long LessonId { get; set; }
    /// <summary>NOT_STARTED | IN_PROGRESS | COMPLETED</summary>
    public string Status { get; set; }
    public int? WatchedSeconds { get; set; }
    public DateTime? CompletedAt { get; set; }

    // navigation properties
    public LessonEntity Lesson { get; set; }
    public UserEntity Student { get; set; }
}

public class QuizEntity : BaseEntity
{
    public long LessonId { get; set; }
    public string Title { get; set; }
    public int? PassScore { get; set; }
    public int? TimeLimitMinutes { get; set; }
    public int? MaxAttempts { get; set; }

    // navigation properties
    public LessonEntity Lesson { get; set; }
    public ICollection<QuizQuestionEntity> Questions { get; set; } = new List<QuizQuestionEntity>();
    public ICollection<QuizAttemptEntity> Attempts { get; set; } = new List<QuizAttemptEntity>();
}

public class QuizQuestionEntity : BaseEntity
{
    public long QuizId { get; set; }
    public string Content { get; set; }
    /// <summary>SINGLE_CHOICE | MULTIPLE_CHOICE | TRUE_FALSE | SHORT_ANSWER</summary>
    public string Type { get; set; }
    public int? OrderIndex { get; set; }
    public int? Points { get; set; }

    // navigation properties
    public QuizEntity Quiz { get; set; }
    public ICollection<QuizAnswerEntity> Answers { get; set; } = new List<QuizAnswerEntity>();
}

public class QuizAnswerEntity : BaseEntity
{
    public long QuestionId { get; set; }
    public string Content { get; set; }
    public bool IsCorrect { get; set; }

    // navigation properties
    public QuizQuestionEntity Question { get; set; }
}

public class QuizAttemptEntity : BaseEntity
{
    public long QuizId { get; set; }
    public string StudentId { get; set; }
    public int? Score { get; set; }
    /// <summary>IN_PROGRESS | SUBMITTED | GRADED</summary>
    public string Status { get; set; }
    public DateTime StartedAt { get; set; }
    public DateTime? SubmittedAt { get; set; }

    // navigation properties
    public QuizEntity Quiz { get; set; }
    public UserEntity Student { get; set; }
    public ICollection<QuizAttemptDetailEntity> Details { get; set; } = new List<QuizAttemptDetailEntity>();
}

public class QuizAttemptDetailEntity : BaseEntity
{
    public long AttemptId { get; set; }
    public long QuestionId { get; set; }
    public long? SelectedAnswerId { get; set; }
    public string TextAnswer { get; set; }
    public bool? IsCorrect { get; set; }

    // navigation properties
    public QuizAttemptEntity Attempt { get; set; }
    public QuizQuestionEntity Question { get; set; }
    public QuizAnswerEntity SelectedAnswer { get; set; }
}

public class ReviewEntity : BaseEntity
{
    public string StudentId { get; set; }
    public long CourseId { get; set; }
    public int Rating { get; set; }
    public string Comment { get; set; }

    // navigation properties
    public CourseEntity Course { get; set; }
    public UserEntity Student { get; set; }
}

// --------------------------------------------------------------- order
public class EnrollmentEntity : BaseEntity
{
    public string StudentId { get; set; }
    public long CourseId { get; set; }
    public DateTime EnrolledAt { get; set; }
    /// <summary>ACTIVE | COMPLETED | CANCELLED</summary>
    public string Status { get; set; }
    public int? ProgressPercent { get; set; }
    public DateTime? CompletedAt { get; set; }

    // navigation properties
    public CourseEntity Course { get; set; }
    public UserEntity Student { get; set; }
}

public class OrderEntity : BaseEntity
{
    public string OrderCode { get; set; }
    public string StudentId { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal? DiscountAmount { get; set; }
    public decimal FinalAmount { get; set; }
    /// <summary>PENDING | PAID | FAILED | CANCELLED | REFUNDED</summary>
    public string Status { get; set; }
    public string PaymentMethod { get; set; }

    // navigation properties
    public UserEntity Student { get; set; }
    public ICollection<OrderItemEntity> Items { get; set; } = new List<OrderItemEntity>();
    public ICollection<PaymentTransactionEntity> Transactions { get; set; } = new List<PaymentTransactionEntity>();
}

public class OrderItemEntity : BaseEntity
{
    public long OrderId { get; set; }
    public long CourseId { get; set; }
    public decimal Price { get; set; }

    // navigation properties
    public OrderEntity Order { get; set; }
    public CourseEntity Course { get; set; }
}

public class PaymentTransactionEntity : BaseEntity
{
    public long OrderId { get; set; }
    /// <summary>VNPAY | MOMO | BANK_TRANSFER</summary>
    public string Provider { get; set; }
    /// <summary>Unique index so concurrent duplicate IPN deliveries cannot both credit a wallet.</summary>
    public string TransactionCode { get; set; }
    public decimal Amount { get; set; }
    /// <summary>SUCCESS | FAILED | PENDING</summary>
    public string Status { get; set; }
    public DateTime? PaidAt { get; set; }
    public string RawResponse { get; set; }

    // navigation properties
    public OrderEntity Order { get; set; }
}

// ------------------------------------------------------------- payment
public class EarningEntity : BaseEntity
{
    public long OrderId { get; set; }
    public long? OrderItemId { get; set; }
    public long? CourseId { get; set; }
    public string InstructorId { get; set; }
    public decimal Amount { get; set; }
    public decimal CommissionRate { get; set; }
    /// <summary>AVAILABLE</summary>
    public string Status { get; set; }

    // navigation properties
    public OrderEntity Order { get; set; }
    public OrderItemEntity OrderItem { get; set; }
    public CourseEntity Course { get; set; }
    public UserEntity Instructor { get; set; }
}

public class InstructorWalletEntity : BaseEntity
{
    public string InstructorId { get; set; }
    public decimal Balance { get; set; }
    public decimal FrozenBalance { get; set; }

    // navigation properties
    public UserEntity Instructor { get; set; }
}

public class WithdrawalRequestEntity : BaseEntity
{
    public string InstructorId { get; set; }
    public decimal Amount { get; set; }
    public string BankName { get; set; }
    public string BankAccountNumber { get; set; }
    public string BankAccountHolder { get; set; }
    /// <summary>PENDING | APPROVED | REJECTED</summary>
    public string Status { get; set; }
    public string Reason { get; set; }
    public string ProcessedBy { get; set; }
    public DateTime? ProcessedAt { get; set; }

    // navigation properties
    public UserEntity Instructor { get; set; }
}
