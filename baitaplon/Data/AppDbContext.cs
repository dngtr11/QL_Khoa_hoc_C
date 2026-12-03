using System.Linq.Expressions;
using baitaplon.Entities;
using baitaplon.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Data;

public class AppDbContext : DbContext
{
    private readonly ICurrentUser _currentUser;

    public AppDbContext(DbContextOptions<AppDbContext> options, ICurrentUser currentUser) : base(options)
    {
        _currentUser = currentUser;
    }

    public DbSet<RoleEntity> Roles => Set<RoleEntity>();
    public DbSet<UserEntity> Users => Set<UserEntity>();
    public DbSet<UserRoleEntity> UserRoles => Set<UserRoleEntity>();
    public DbSet<PasswordResetTokenEntity> PasswordResetTokens => Set<PasswordResetTokenEntity>();
    public DbSet<CategoryEntity> Categories => Set<CategoryEntity>();
    public DbSet<CourseEntity> Courses => Set<CourseEntity>();
    public DbSet<CourseSectionEntity> Sections => Set<CourseSectionEntity>();
    public DbSet<LessonEntity> Lessons => Set<LessonEntity>();
    public DbSet<LessonProgressEntity> LessonProgresses => Set<LessonProgressEntity>();
    public DbSet<QuizEntity> Quizzes => Set<QuizEntity>();
    public DbSet<QuizQuestionEntity> QuizQuestions => Set<QuizQuestionEntity>();
    public DbSet<QuizAnswerEntity> QuizAnswers => Set<QuizAnswerEntity>();
    public DbSet<QuizAttemptEntity> QuizAttempts => Set<QuizAttemptEntity>();
    public DbSet<QuizAttemptDetailEntity> QuizAttemptDetails => Set<QuizAttemptDetailEntity>();
    public DbSet<ReviewEntity> Reviews => Set<ReviewEntity>();
    public DbSet<EnrollmentEntity> Enrollments => Set<EnrollmentEntity>();
    public DbSet<OrderEntity> Orders => Set<OrderEntity>();
    public DbSet<OrderItemEntity> OrderItems => Set<OrderItemEntity>();
    public DbSet<PaymentTransactionEntity> PaymentTransactions => Set<PaymentTransactionEntity>();
    public DbSet<EarningEntity> Earnings => Set<EarningEntity>();
    public DbSet<InstructorWalletEntity> InstructorWallets => Set<InstructorWalletEntity>();
    public DbSet<WithdrawalRequestEntity> WithdrawalRequests => Set<WithdrawalRequestEntity>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        // Soft-delete filter on every entity that has a Deleted flag.
        foreach (var type in b.Model.GetEntityTypes().Select(t => t.ClrType).ToList())
        {
            if (!typeof(BaseEntity).IsAssignableFrom(type) && !typeof(GuidEntity).IsAssignableFrom(type)) continue;
            var p = Expression.Parameter(type, "e");
            var body = Expression.Equal(Expression.Property(p, nameof(BaseEntity.Deleted)), Expression.Constant(false));
            b.Entity(type).HasQueryFilter(Expression.Lambda(body, p));
        }

        // Unique indexes only cover live rows, so a soft-deleted slug/username can be reused
        // (the Java version renamed the value to "x__deleted_id" instead).
        b.Entity<UserEntity>().HasIndex(x => x.Username).IsUnique().HasFilter("[Deleted] = 0");
        b.Entity<UserEntity>().HasIndex(x => x.Email);
        b.Entity<CategoryEntity>().HasIndex(x => x.Slug).IsUnique().HasFilter("[Deleted] = 0");
        b.Entity<CourseEntity>().HasIndex(x => x.Slug).IsUnique().HasFilter("[Deleted] = 0");
        b.Entity<OrderEntity>().HasIndex(x => x.OrderCode).IsUnique();
        b.Entity<PaymentTransactionEntity>().HasIndex(x => x.TransactionCode).IsUnique().HasFilter("[TransactionCode] IS NOT NULL");
        b.Entity<InstructorWalletEntity>().HasIndex(x => x.InstructorId).IsUnique().HasFilter("[Deleted] = 0");
        b.Entity<PasswordResetTokenEntity>().HasIndex(x => x.Token).IsUnique();

        b.Entity<UserEntity>().Property(x => x.Username).HasMaxLength(256);
        b.Entity<UserEntity>().Property(x => x.Email).HasMaxLength(256);
        b.Entity<CategoryEntity>().Property(x => x.Slug).HasMaxLength(256);
        b.Entity<CourseEntity>().Property(x => x.Slug).HasMaxLength(256);
        b.Entity<CourseEntity>().Property(x => x.Description).HasMaxLength(4000);
        b.Entity<CourseEntity>().Property(x => x.RejectionReason).HasMaxLength(1000);
        b.Entity<OrderEntity>().Property(x => x.OrderCode).HasMaxLength(64);
        b.Entity<PaymentTransactionEntity>().Property(x => x.TransactionCode).HasMaxLength(128);
        b.Entity<PaymentTransactionEntity>().Property(x => x.RawResponse).HasMaxLength(2000);
        b.Entity<PasswordResetTokenEntity>().Property(x => x.Token).HasMaxLength(128);
        b.Entity<QuizQuestionEntity>().Property(x => x.Content).HasMaxLength(2000);
        b.Entity<ReviewEntity>().Property(x => x.Comment).HasMaxLength(2000);
        b.Entity<WithdrawalRequestEntity>().Property(x => x.Reason).HasMaxLength(1000);

        foreach (var prop in b.Model.GetEntityTypes().SelectMany(t => t.GetProperties())
                     .Where(p => p.ClrType == typeof(decimal) || p.ClrType == typeof(decimal?)))
        {
            prop.SetPrecision(18);
            prop.SetScale(2); // enough for VND amounts
        }
        b.Entity<EarningEntity>().Property(x => x.CommissionRate).HasPrecision(9, 4);

        // ---- relationships -------------------------------------------------------------------
        // Foreign keys are discovered from navigation + "<Nav>Id" columns; the self-reference is explicit.
        b.Entity<CategoryEntity>().HasOne(c => c.Parent).WithMany(c => c.Children)
            .HasForeignKey(c => c.ParentId).IsRequired(false);
        b.Entity<QuizAttemptDetailEntity>().HasOne(d => d.SelectedAnswer).WithMany()
            .HasForeignKey(d => d.SelectedAnswerId).IsRequired(false);

        // Rows are never physically removed (soft delete, see SaveChanges), so nothing may cascade:
        // this also avoids SQL Server "multiple cascade paths" errors.
        foreach (var fk in b.Model.GetEntityTypes().SelectMany(t => t.GetForeignKeys()))
            fk.DeleteBehavior = DeleteBehavior.Restrict;
    }

    /// <summary>Audit columns (Java @CreatedDate etc.) + turn Remove() into a soft delete.</summary>
    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        ApplyAuditAndSoftDelete();
        return base.SaveChanges(acceptAllChangesOnSuccess);
    }

    public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken ct = default)
    {
        ApplyAuditAndSoftDelete();
        return base.SaveChangesAsync(acceptAllChangesOnSuccess, ct);
    }

    private void ApplyAuditAndSoftDelete()
    {
        var now = DateTime.Now;
        var uid = _currentUser?.UserId;
        foreach (var e in ChangeTracker.Entries().ToList())
        {
            if (e.Entity is BaseEntity be)
            {
                if (e.State == EntityState.Added)
                {
                    be.CreateDate ??= now; be.CreateBy ??= uid; be.ModifiedDate = now; be.ModifiedBy = uid;
                }
                else if (e.State == EntityState.Modified)
                {
                    be.ModifiedDate = now; be.ModifiedBy = uid;
                }
            }
            if (e.State == EntityState.Deleted && (e.Entity is BaseEntity || e.Entity is GuidEntity))
            {
                e.State = EntityState.Modified;
                if (e.Entity is BaseEntity d) { d.Deleted = true; d.DeletedAt = now; }
                else if (e.Entity is GuidEntity g) { g.Deleted = true; g.DeletedAt = now; }
            }
        }
    }
}
