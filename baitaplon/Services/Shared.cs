using baitaplon.Common;
using baitaplon.Data;
using baitaplon.Dtos;
using baitaplon.Entities;
using baitaplon.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Services;

/// <summary>Only the owning instructor or an ADMIN may modify a course's content.</summary>
public class CourseOwnershipChecker
{
    private readonly ICurrentUser _user;
    public CourseOwnershipChecker(ICurrentUser user) { _user = user; }

    public bool IsOwnerOrAdmin(CourseEntity course) =>
        _user.HasRole("ADMIN") || (_user.UserId != null && _user.UserId == course.InstructorId);

    public void AssertOwnershipOrAdmin(CourseEntity course)
    {
        if (!IsOwnerOrAdmin(course)) throw new BusinessException(ErrorCode.COURSE_ACCESS_DENIED);
    }
}

/// <summary>Creates enrollments for a paid order + bumps Course.TotalStudents. Caller owns the transaction.</summary>
public class CourseEnrollmentGranter
{
    private readonly AppDbContext _db;
    public CourseEnrollmentGranter(AppDbContext db) { _db = db; }

    public async Task GrantAccessAsync(OrderEntity order)
    {
        var items = await _db.OrderItems.Where(i => i.OrderId == order.Id).ToListAsync();
        foreach (var item in items)
        {
            var enrolled = await _db.Enrollments.AnyAsync(e => e.StudentId == order.StudentId && e.CourseId == item.CourseId);
            if (!enrolled)
            {
                _db.Enrollments.Add(new EnrollmentEntity
                {
                    StudentId = order.StudentId,
                    CourseId = item.CourseId,
                    EnrolledAt = DateTime.Now,
                    Status = "ACTIVE",
                    ProgressPercent = 0,
                });
            }
            var course = await _db.Courses.FirstOrDefaultAsync(c => c.Id == item.CourseId);
            if (course != null) course.TotalStudents = (course.TotalStudents ?? 0) + 1;
        }
        await _db.SaveChangesAsync();
    }
}

/// <summary>
/// Wallet access for every money-moving operation. GetOrCreateForUpdateAsync locks the row
/// (UPDLOCK) until the surrounding transaction ends, so concurrent requests on the same
/// instructor are serialised. Must be called inside db.Database.BeginTransactionAsync().
/// </summary>
public class InstructorWalletHelper
{
    private readonly AppDbContext _db;
    public InstructorWalletHelper(AppDbContext db) { _db = db; }

    public async Task<InstructorWalletEntity> GetOrCreateForUpdateAsync(string instructorId)
    {
        if (_db.Database.CurrentTransaction == null)
            throw new InvalidOperationException("Wallet access requires an active transaction.");

        var wallet = await Locked(instructorId);
        if (wallet != null) return wallet;
        try
        {
            wallet = new InstructorWalletEntity { InstructorId = instructorId, Balance = 0, FrozenBalance = 0 };
            _db.InstructorWallets.Add(wallet);
            await _db.SaveChangesAsync();
            return wallet;
        }
        catch (DbUpdateException) // lost the first-sale race on the unique InstructorId index: re-read the winner's row
        {
            _db.Entry(wallet).State = EntityState.Detached;
            return await Locked(instructorId) ?? throw new BusinessException(ErrorCode.EXCEPTION);
        }
    }

    private Task<InstructorWalletEntity> Locked(string instructorId) =>
        _db.InstructorWallets
            .FromSqlInterpolated($"SELECT * FROM InstructorWallets WITH (UPDLOCK, ROWLOCK) WHERE InstructorId = {instructorId} AND Deleted = 0")
            .AsTracking()
            .FirstOrDefaultAsync();
}

/// <summary>
/// Single place that knows which rows "belong" to a category / course / section / lesson / quiz / question / user.
/// Build a Plan (used for the delete-impact preview and the delete itself), then ExecuteAsync soft-deletes it.
/// Financial records (orders, payments, earnings, wallets, withdrawals) are never part of a plan.
/// </summary>
public class SoftDeleteCascader
{
    private readonly AppDbContext _db;
    public SoftDeleteCascader(AppDbContext db) { _db = db; }

    public class Plan
    {
        internal readonly Dictionary<long, CategoryEntity> Categories = new();
        internal readonly Dictionary<long, CourseEntity> Courses = new();
        internal readonly Dictionary<long, CourseSectionEntity> Sections = new();
        internal readonly Dictionary<long, LessonEntity> Lessons = new();
        internal readonly Dictionary<long, QuizEntity> Quizzes = new();
        internal readonly Dictionary<long, QuizQuestionEntity> Questions = new();
        internal readonly Dictionary<long, QuizAnswerEntity> Answers = new();
        internal readonly Dictionary<long, QuizAttemptEntity> Attempts = new();
        internal readonly Dictionary<long, QuizAttemptDetailEntity> AttemptDetails = new();
        internal readonly Dictionary<long, LessonProgressEntity> LessonProgresses = new();
        internal readonly Dictionary<long, EnrollmentEntity> Enrollments = new();
        internal readonly Dictionary<long, ReviewEntity> Reviews = new();
        internal readonly Dictionary<string, UserRoleEntity> UserRoles = new();
        internal readonly Dictionary<string, UserEntity> Users = new();
        /// <summary>Surviving course whose lesson list shrinks: enrollment progress must be recomputed.</summary>
        internal long? CourseToRecomputeProgress;
        /// <summary>The root entity's map: excluded from the impact counts.</summary>
        internal System.Collections.IDictionary RootMap;
    }

    // ------------------------------------------------------------------ plans
    public async Task<Plan> PlanForCategoryAsync(CategoryEntity category)
    {
        var plan = new Plan { RootMap = null };
        plan.RootMap = plan.Categories;
        await AddCategories(plan, new[] { category });
        return plan;
    }

    public async Task<Plan> PlanForCourseAsync(CourseEntity course)
    {
        var plan = new Plan();
        plan.RootMap = plan.Courses;
        await AddCourses(plan, new[] { course });
        return plan;
    }

    public async Task<Plan> PlanForSectionAsync(CourseSectionEntity section)
    {
        var plan = new Plan { CourseToRecomputeProgress = section.CourseId };
        plan.RootMap = plan.Sections;
        await AddSections(plan, new[] { section });
        return plan;
    }

    public async Task<Plan> PlanForLessonAsync(LessonEntity lesson, long courseId)
    {
        var plan = new Plan { CourseToRecomputeProgress = courseId };
        plan.RootMap = plan.Lessons;
        await AddLessons(plan, new[] { lesson });
        return plan;
    }

    public async Task<Plan> PlanForQuizAsync(QuizEntity quiz)
    {
        var plan = new Plan();
        plan.RootMap = plan.Quizzes;
        await AddQuizzes(plan, new[] { quiz });
        return plan;
    }

    public async Task<Plan> PlanForQuestionAsync(QuizQuestionEntity question)
    {
        var plan = new Plan();
        plan.RootMap = plan.Questions;
        await AddQuestions(plan, new[] { question });
        return plan;
    }

    /// <summary>A user's own learning data plus, for an instructor, every course they teach.</summary>
    public async Task<Plan> PlanForUserAsync(UserEntity user)
    {
        var plan = new Plan();
        plan.RootMap = plan.Users;
        plan.Users[user.Id] = user;

        foreach (var r in await _db.UserRoles.Where(x => x.UserId == user.Id).ToListAsync()) plan.UserRoles[r.Id] = r;
        foreach (var e in await _db.Enrollments.Where(x => x.StudentId == user.Id).ToListAsync()) plan.Enrollments[e.Id] = e;
        foreach (var r in await _db.Reviews.Where(x => x.StudentId == user.Id).ToListAsync()) plan.Reviews[r.Id] = r;
        foreach (var p in await _db.LessonProgresses.Where(x => x.StudentId == user.Id).ToListAsync()) plan.LessonProgresses[p.Id] = p;
        await AddAttempts(plan, await _db.QuizAttempts.Where(x => x.StudentId == user.Id).ToListAsync());
        await AddCourses(plan, await _db.Courses.Where(x => x.InstructorId == user.Id).ToListAsync());
        return plan;
    }

    // --------------------------------------------------------------- traversal
    private async Task AddCategories(Plan plan, IEnumerable<CategoryEntity> categories)
    {
        foreach (var c in categories)
        {
            if (!plan.Categories.TryAdd(c.Id, c)) continue; // guards against a ParentId cycle
            await AddCategories(plan, await _db.Categories.Where(x => x.ParentId == c.Id).ToListAsync());
            await AddCourses(plan, await _db.Courses.Where(x => x.CategoryId == c.Id).ToListAsync());
        }
    }

    private async Task AddCourses(Plan plan, IEnumerable<CourseEntity> courses)
    {
        foreach (var c in courses)
        {
            if (!plan.Courses.TryAdd(c.Id, c)) continue;
            await AddSections(plan, await _db.Sections.Where(x => x.CourseId == c.Id).ToListAsync());
            foreach (var e in await _db.Enrollments.Where(x => x.CourseId == c.Id).ToListAsync()) plan.Enrollments[e.Id] = e;
            foreach (var r in await _db.Reviews.Where(x => x.CourseId == c.Id).ToListAsync()) plan.Reviews[r.Id] = r;
        }
    }

    private async Task AddSections(Plan plan, IEnumerable<CourseSectionEntity> sectionsIn)
    {
        var sections = sectionsIn.ToList();
        foreach (var s in sections) plan.Sections[s.Id] = s;
        var ids = sections.Select(s => s.Id).ToList();
        if (ids.Count > 0) await AddLessons(plan, await _db.Lessons.Where(l => ids.Contains(l.SectionId)).ToListAsync());
    }

    private async Task AddLessons(Plan plan, IEnumerable<LessonEntity> lessons)
    {
        var list = lessons.ToList();
        foreach (var l in list) plan.Lessons[l.Id] = l;
        var ids = list.Select(l => l.Id).ToList();
        if (ids.Count == 0) return;
        await AddQuizzes(plan, await _db.Quizzes.Where(q => ids.Contains(q.LessonId)).ToListAsync());
        foreach (var p in await _db.LessonProgresses.Where(p => ids.Contains(p.LessonId)).ToListAsync()) plan.LessonProgresses[p.Id] = p;
    }

    private async Task AddQuizzes(Plan plan, IEnumerable<QuizEntity> quizzes)
    {
        var list = quizzes.ToList();
        foreach (var q in list) plan.Quizzes[q.Id] = q;
        var ids = list.Select(q => q.Id).ToList();
        if (ids.Count == 0) return;
        await AddQuestions(plan, await _db.QuizQuestions.Where(q => ids.Contains(q.QuizId)).ToListAsync());
        await AddAttempts(plan, await _db.QuizAttempts.Where(a => ids.Contains(a.QuizId)).ToListAsync());
    }

    private async Task AddQuestions(Plan plan, IEnumerable<QuizQuestionEntity> questions)
    {
        var list = questions.ToList();
        foreach (var q in list) plan.Questions[q.Id] = q;
        var ids = list.Select(q => q.Id).ToList();
        if (ids.Count == 0) return;
        foreach (var a in await _db.QuizAnswers.Where(a => ids.Contains(a.QuestionId)).ToListAsync()) plan.Answers[a.Id] = a;
        foreach (var d in await _db.QuizAttemptDetails.Where(d => ids.Contains(d.QuestionId)).ToListAsync()) plan.AttemptDetails[d.Id] = d;
    }

    private async Task AddAttempts(Plan plan, IEnumerable<QuizAttemptEntity> attemptsIn)
    {
        var attempts = attemptsIn.ToList();
        foreach (var a in attempts) plan.Attempts[a.Id] = a;
        var ids = attempts.Select(a => a.Id).ToList();
        if (ids.Count > 0)
            foreach (var d in await _db.QuizAttemptDetails.Where(d => ids.Contains(d.AttemptId)).ToListAsync()) plan.AttemptDetails[d.Id] = d;
    }

    // ------------------------------------------------------------------ impact
    public DeleteImpactResponse ToImpact(Plan plan)
    {
        var items = new List<DeleteImpactResponse.Item>();
        void Add(System.Collections.IDictionary map, string key, string label)
        {
            long count = map.Count - (ReferenceEquals(map, plan.RootMap) ? 1 : 0);
            if (count > 0) items.Add(new DeleteImpactResponse.Item { Key = key, Label = label, Count = count });
        }
        Add(plan.Categories, "categories", "Danh mục con");
        Add(plan.Courses, "courses", "Khóa học");
        Add(plan.Sections, "sections", "Chương");
        Add(plan.Lessons, "lessons", "Bài học");
        Add(plan.Quizzes, "quizzes", "Bài kiểm tra");
        Add(plan.Questions, "questions", "Câu hỏi");
        Add(plan.Answers, "answers", "Đáp án");
        Add(plan.Enrollments, "enrollments", "Lượt ghi danh của học viên");
        Add(plan.LessonProgresses, "lessonProgresses", "Bản ghi tiến độ học");
        Add(plan.Attempts, "attempts", "Lượt làm bài kiểm tra");
        Add(plan.AttemptDetails, "attemptDetails", "Câu trả lời trong bài làm");
        Add(plan.Reviews, "reviews", "Đánh giá");
        Add(plan.UserRoles, "userRoles", "Phân quyền");

        var total = items.Sum(i => i.Count);
        return new DeleteImpactResponse { HasRelatedData = total > 0, TotalRelated = total, Items = items };
    }

    /// <summary>Refuses a delete that would take related data with it unless the caller confirmed it.</summary>
    public void AssertConfirmed(Plan plan, bool confirmed)
    {
        if (!confirmed && ToImpact(plan).HasRelatedData) throw new BusinessException(ErrorCode.RELATED_DATA_EXISTS);
    }

    // ----------------------------------------------------------------- execute
    /// <summary>Call inside a transaction owned by the caller.</summary>
    public async Task ExecuteAsync(Plan plan)
    {
        // Surviving courses that lose learners/reviews (only when a user is deleted).
        var lostStudents = plan.Enrollments.Values
            .Where(e => !plan.Courses.ContainsKey(e.CourseId))
            .GroupBy(e => e.CourseId).ToDictionary(g => g.Key, g => g.Count());
        var coursesToRecomputeRating = plan.Reviews.Values
            .Select(r => r.CourseId).Where(id => !plan.Courses.ContainsKey(id)).ToHashSet();

        _db.QuizAttemptDetails.RemoveRange(plan.AttemptDetails.Values);
        _db.QuizAttempts.RemoveRange(plan.Attempts.Values);
        _db.QuizAnswers.RemoveRange(plan.Answers.Values);
        _db.QuizQuestions.RemoveRange(plan.Questions.Values);
        _db.Quizzes.RemoveRange(plan.Quizzes.Values);
        _db.LessonProgresses.RemoveRange(plan.LessonProgresses.Values);
        _db.Lessons.RemoveRange(plan.Lessons.Values);
        _db.Sections.RemoveRange(plan.Sections.Values);
        _db.Reviews.RemoveRange(plan.Reviews.Values);
        _db.Enrollments.RemoveRange(plan.Enrollments.Values);
        _db.Courses.RemoveRange(plan.Courses.Values);
        _db.Categories.RemoveRange(plan.Categories.Values);
        _db.UserRoles.RemoveRange(plan.UserRoles.Values);
        _db.Users.RemoveRange(plan.Users.Values);
        await _db.SaveChangesAsync(); // flush soft-deletes before re-reading surviving data below

        foreach (var (courseId, lost) in lostStudents)
        {
            var c = await _db.Courses.FirstOrDefaultAsync(x => x.Id == courseId);
            if (c != null) c.TotalStudents = Math.Max(0, (c.TotalStudents ?? 0) - lost);
        }
        foreach (var courseId in coursesToRecomputeRating) await RecomputeRating(courseId);
        if (plan.CourseToRecomputeProgress is long pc && !plan.Courses.ContainsKey(pc)) await RecomputeProgress(pc);
        await _db.SaveChangesAsync();
    }

    /// <summary>Same aggregate rule as ReviewService: average of remaining ratings, 1 decimal.</summary>
    private async Task RecomputeRating(long courseId)
    {
        var course = await _db.Courses.FirstOrDefaultAsync(c => c.Id == courseId);
        if (course == null) return;
        var ratings = await _db.Reviews.Where(r => r.CourseId == courseId).Select(r => r.Rating).ToListAsync();
        if (ratings.Count == 0) { course.RatingAvg = null; course.TotalReviews = 0; }
        else { course.RatingAvg = Math.Round(ratings.Average() * 10.0, MidpointRounding.AwayFromZero) / 10.0; course.TotalReviews = ratings.Count; }
    }

    /// <summary>Same progress rule as ProgressService: completed lessons / remaining lessons of the course.</summary>
    private async Task RecomputeProgress(long courseId)
    {
        var lessonIds = await (from l in _db.Lessons join s in _db.Sections on l.SectionId equals s.Id
                               where s.CourseId == courseId select l.Id).ToListAsync();
        foreach (var enrollment in await _db.Enrollments.Where(e => e.CourseId == courseId).ToListAsync())
        {
            var completed = lessonIds.Count == 0 ? 0 : await _db.LessonProgresses.CountAsync(p =>
                p.StudentId == enrollment.StudentId && lessonIds.Contains(p.LessonId) && p.Status == "COMPLETED");
            var percent = lessonIds.Count == 0 ? 0 : (int)Math.Round(100.0 * completed / lessonIds.Count, MidpointRounding.AwayFromZero);
            enrollment.ProgressPercent = percent;
            if (percent >= 100 && enrollment.Status != "COMPLETED")
            {
                enrollment.Status = "COMPLETED";
                enrollment.CompletedAt = DateTime.Now;
            }
        }
    }
}
