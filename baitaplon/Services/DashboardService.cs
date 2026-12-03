using baitaplon.Common;
using baitaplon.Data;
using baitaplon.Dtos;
using baitaplon.Entities;
using baitaplon.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Services;

public class DashboardService
{
    private static readonly decimal InstructorCommissionRate = 0.70m;
    private const int MaxDayBuckets = 366;
    private const int TopCoursesLimit = 5;

    private readonly AppDbContext _db;
    private readonly ICurrentUser _user;

    public DashboardService(AppDbContext db, ICurrentUser user) { _db = db; _user = user; }

    private sealed record DateRange(DateOnly From, DateOnly To)
    {
        public bool Contains(DateOnly d) => d >= From && d <= To;
    }

    private sealed record RealPayment(OrderEntity Order, PaymentTransactionEntity Transaction);

    // ------------------------------------------------------------------ admin
    public async Task<AdminDashboardResponse> GetAdminDashboardAsync(DateOnly? from, DateOnly? to, RevenueGroupBy groupBy)
    {
        var allPayments = await FindRealPaymentsAsync();
        var range = ResolvePaymentRange(from, to, groupBy, allPayments);
        var payments = allPayments.Where(p => range.Contains(PaymentDate(p.Transaction))).ToList();
        var paidOrders = payments.Select(p => p.Order).ToList();
        var paidOrderIds = paidOrders.Select(o => o.Id).ToHashSet();

        var totalRevenue = payments.Sum(p => p.Transaction.Amount);
        var earnings = await _db.Earnings.AsNoTracking().ToListAsync();
        var instructorEarnings = earnings.Where(e => paidOrderIds.Contains(e.OrderId)).Sum(e => e.Amount);
        var platformRevenue = totalRevenue - instructorEarnings;
        var averageOrderValue = paidOrders.Count == 0
            ? 0m
            : Math.Round(totalRevenue / paidOrders.Count, 0, MidpointRounding.AwayFromZero);

        var ordersInRange = (await _db.Orders.AsNoTracking().ToListAsync())
            .Where(o => range.Contains(EntityDate(o))).ToList();

        var revenueByCourse = await BuildRevenueByCourseAsync(paidOrderIds);
        var studentCountByCourse = await BuildStudentCountByCourseAsync();
        var allCourses = await _db.Courses.AsNoTracking().ToListAsync();

        var topCourses = allCourses
            .Select(c => new TopCourseResponse
            {
                CourseId = c.Id,
                Title = c.Title,
                TotalStudents = studentCountByCourse.GetValueOrDefault(c.Id),
                Revenue = revenueByCourse.GetValueOrDefault(c.Id),
                RatingAvg = c.RatingAvg,
            })
            .OrderByDescending(c => c.Revenue).ThenByDescending(c => c.TotalStudents)
            .Take(TopCoursesLimit).ToList();

        return new AdminDashboardResponse
        {
            TotalRevenue = totalRevenue,
            PlatformRevenue = platformRevenue,
            InstructorEarnings = instructorEarnings,
            AverageOrderValue = averageOrderValue,
            TotalOrders = paidOrders.Count,
            PendingOrders = ordersInRange.Count(o => o.Status == "PENDING"),
            FailedOrders = ordersInRange.Count(o => o.Status == "FAILED"),
            CancelledOrders = ordersInRange.Count(o => o.Status == "CANCELLED"),
            FinancialDataIssues = await CountFinancialDataIssuesAsync(payments),
            TotalStudents = await CountUsersByRoleAsync("STUDENT"),
            TotalInstructors = await CountUsersByRoleAsync("INSTRUCTOR"),
            TotalCourses = allCourses.Count,
            PublishedCourses = allCourses.Count(c => c.Status == "PUBLISHED"),
            RevenueSeries = ToRevenuePoints(
                SumByPeriod(payments.Select(p => (PaymentDate(p.Transaction), p.Transaction.Amount)), groupBy), range, groupBy),
            GroupBy = groupBy,
            FromDate = range.From,
            ToDate = range.To,
            TopCourses = topCourses,
        };
    }

    private async Task<long> CountFinancialDataIssuesAsync(List<RealPayment> payments)
    {
        var orderIds = payments.Select(p => p.Order.Id).ToList();
        var items = (await _db.OrderItems.AsNoTracking().Where(i => orderIds.Contains(i.OrderId)).ToListAsync())
            .GroupBy(i => i.OrderId).ToDictionary(g => g.Key, g => g.ToList());
        var earnings = (await _db.Earnings.AsNoTracking().Where(e => orderIds.Contains(e.OrderId)).ToListAsync())
            .GroupBy(e => e.OrderId).ToDictionary(g => g.Key, g => g.Sum(e => e.Amount));

        return payments.Count(p =>
        {
            var amountMismatch = p.Transaction.Amount != p.Order.FinalAmount;
            var expected = items.GetValueOrDefault(p.Order.Id, new List<OrderItemEntity>())
                .Sum(i => Math.Round(i.Price * InstructorCommissionRate, 0, MidpointRounding.AwayFromZero));
            var actual = earnings.GetValueOrDefault(p.Order.Id);
            return amountMismatch || expected != actual;
        });
    }

    /// <summary>
    /// Legacy demo payments used provider SIMULATED and never created earnings: they must not count as real revenue.
    /// One order contributes at most once, even if a provider retried callbacks (latest payment wins).
    /// </summary>
    private async Task<List<RealPayment>> FindRealPaymentsAsync()
    {
        var paidOrders = await _db.Orders.AsNoTracking().Where(o => o.Status == "PAID").ToDictionaryAsync(o => o.Id);
        var transactions = await _db.PaymentTransactions.AsNoTracking()
            .Where(t => t.Status == "SUCCESS" && t.Provider != "SIMULATED").ToListAsync();

        var byOrder = new Dictionary<long, PaymentTransactionEntity>();
        foreach (var t in transactions)
        {
            if (!paidOrders.ContainsKey(t.OrderId)) continue;
            if (!byOrder.TryGetValue(t.OrderId, out var existing) || PaymentDate(t) >= PaymentDate(existing))
                byOrder[t.OrderId] = t;
        }
        return byOrder.Select(kv => new RealPayment(paidOrders[kv.Key], kv.Value)).ToList();
    }

    // ------------------------------------------------------------- instructor
    public async Task<InstructorDashboardResponse> GetInstructorDashboardAsync(DateOnly? from, DateOnly? to, RevenueGroupBy groupBy)
    {
        var instructorId = _user.UserId;
        var myCourses = await _db.Courses.AsNoTracking().Where(c => c.InstructorId == instructorId).ToListAsync();
        var myCourseIds = myCourses.Select(c => c.Id).ToHashSet();

        var allPayments = await FindRealPaymentsAsync();
        var range = ResolvePaymentRange(from, to, groupBy, allPayments);
        var payments = allPayments.Where(p => range.Contains(PaymentDate(p.Transaction))).ToList();
        var paidOrderIds = payments.Select(p => p.Order.Id).ToHashSet();
        var paidDateByOrder = payments.ToDictionary(p => p.Order.Id, p => PaymentDate(p.Transaction));

        var revenueByCourse = await BuildRevenueByCourseAsync(paidOrderIds);
        var allEnrollments = await _db.Enrollments.AsNoTracking().ToListAsync();
        var studentCountByCourse = BuildStudentCountByCourse(allEnrollments);

        var courses = myCourses.Select(c => new InstructorCourseResponse
        {
            CourseId = c.Id,
            Title = c.Title,
            Status = c.Status,
            TotalStudents = studentCountByCourse.GetValueOrDefault(c.Id),
            Revenue = revenueByCourse.GetValueOrDefault(c.Id),
            RatingAvg = c.RatingAvg,
            TotalReviews = c.TotalReviews,
        }).ToList();

        var periodEarnings = (await _db.Earnings.AsNoTracking().Where(e => e.InstructorId == instructorId).ToListAsync())
            .Where(e => paidOrderIds.Contains(e.OrderId)).ToList();
        var netEarnings = periodEarnings.Sum(e => e.Amount);
        var totalRevenue = periodEarnings.Sum(GrossAmountOf);

        var totalStudents = allEnrollments
            .Where(e => myCourseIds.Contains(e.CourseId) && (e.Status == "ACTIVE" || e.Status == "COMPLETED"))
            .Select(e => e.StudentId).Distinct().Count();

        var rates = allEnrollments
            .Where(e => myCourseIds.Contains(e.CourseId) && e.Status != "CANCELLED")
            .Select(e => e.ProgressPercent ?? 0).ToList();
        var avgCompletionRate = rates.Count == 0 ? 0.0 : rates.Average();

        var topCourse = courses.OrderByDescending(c => c.Revenue).FirstOrDefault();

        return new InstructorDashboardResponse
        {
            TotalRevenue = totalRevenue,
            TotalStudents = totalStudents,
            TotalCourses = courses.Count,
            Courses = courses,
            NetEarnings = netEarnings,
            RevenueSeries = ToRevenuePoints(SumByPeriod(
                periodEarnings.Where(e => paidDateByOrder.ContainsKey(e.OrderId))
                    .Select(e => (paidDateByOrder[e.OrderId], GrossAmountOf(e))), groupBy), range, groupBy),
            GroupBy = groupBy,
            FromDate = range.From,
            ToDate = range.To,
            AvgCompletionRate = avgCompletionRate,
            TopCourse = topCourse,
        };
    }

    // ---------------------------------------------------------------- student
    public async Task<StudentDashboardResponse> GetStudentDashboardAsync()
    {
        var studentId = _user.UserId;
        var enrollments = await _db.Enrollments.AsNoTracking().Where(e => e.StudentId == studentId).ToListAsync();

        var completed = enrollments.Count(e => e.Status == "COMPLETED");
        var inProgress = enrollments.Count(e => e.Status == "ACTIVE");
        var progress = enrollments.Where(e => e.Status != "CANCELLED").Select(e => e.ProgressPercent ?? 0).ToList();

        var lessonProgress = await _db.LessonProgresses.AsNoTracking().Where(p => p.StudentId == studentId).ToListAsync();
        var attempts = await _db.QuizAttempts.AsNoTracking().Where(a => a.StudentId == studentId).ToListAsync();
        var scores = attempts.Where(a => a.Score != null).Select(a => a.Score.Value).ToList();

        var courseIds = enrollments.Select(e => e.CourseId).Distinct().ToList();
        var courses = await _db.Courses.AsNoTracking().Where(c => courseIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id);

        var courseProgress = enrollments.Where(e => e.Status != "CANCELLED")
            .Select(e => new StudentCourseProgressResponse
            {
                CourseId = e.CourseId,
                Title = courses.TryGetValue(e.CourseId, out var c) ? c.Title : "",
                ProgressPercent = e.ProgressPercent ?? 0,
                Status = e.Status,
            })
            .OrderByDescending(x => x.ProgressPercent).ToList();

        return new StudentDashboardResponse
        {
            TotalEnrolledCourses = completed + inProgress,
            CompletedCourses = completed,
            InProgressCourses = inProgress,
            AvgProgressPercent = progress.Count == 0 ? 0.0 : progress.Average(),
            TotalLessonsCompleted = lessonProgress.Count(p => p.Status == "COMPLETED"),
            TotalWatchedSeconds = lessonProgress.Sum(p => (long)(p.WatchedSeconds ?? 0)),
            TotalQuizzesTaken = attempts.Select(a => a.QuizId).Distinct().Count(),
            AvgQuizScore = scores.Count == 0 ? null : scores.Average(),
            CourseProgress = courseProgress,
        };
    }

    // ---------------------------------------------------------------- helpers
    private async Task<Dictionary<long, decimal>> BuildRevenueByCourseAsync(HashSet<long> paidOrderIds)
    {
        var ids = paidOrderIds.ToList();
        var items = await _db.OrderItems.AsNoTracking().Where(i => ids.Contains(i.OrderId)).ToListAsync();
        return items.GroupBy(i => i.CourseId).ToDictionary(g => g.Key, g => g.Sum(i => i.Price));
    }

    private async Task<Dictionary<long, int>> BuildStudentCountByCourseAsync() =>
        BuildStudentCountByCourse(await _db.Enrollments.AsNoTracking().ToListAsync());

    private static Dictionary<long, int> BuildStudentCountByCourse(IEnumerable<EnrollmentEntity> enrollments) =>
        enrollments.Where(e => e.Status == "ACTIVE" || e.Status == "COMPLETED")
            .GroupBy(e => e.CourseId).ToDictionary(g => g.Key, g => g.Count());

    private async Task<long> CountUsersByRoleAsync(string roleName)
    {
        // Both Users and UserRoles are soft-delete filtered, so deleted accounts are excluded automatically.
        var roleId = await _db.Roles.Where(r => r.RoleName == roleName).Select(r => r.Id).FirstOrDefaultAsync();
        if (roleId == null) return 0;
        return await (from ur in _db.UserRoles
                      join u in _db.Users on ur.UserId equals u.Id
                      where ur.RoleId == roleId
                      select u.Id).Distinct().LongCountAsync();
    }

    private DateRange ResolvePaymentRange(DateOnly? from, DateOnly? to, RevenueGroupBy groupBy, List<RealPayment> payments)
    {
        var effectiveTo = to ?? DateOnly.FromDateTime(DateTime.Now);
        var effectiveFrom = from ?? (payments.Count == 0 ? effectiveTo : payments.Min(p => PaymentDate(p.Transaction)));
        if (effectiveFrom > effectiveTo)
            throw new BusinessException(ErrorCode.INPUT_INVALID, "from must not be after to");
        if (groupBy == RevenueGroupBy.DAY && effectiveTo.DayNumber - effectiveFrom.DayNumber + 1 > MaxDayBuckets)
            throw new BusinessException(ErrorCode.INPUT_INVALID, "DAY grouping supports at most " + MaxDayBuckets + " days");
        return new DateRange(effectiveFrom, effectiveTo);
    }

    private static Dictionary<string, decimal> SumByPeriod(IEnumerable<(DateOnly Date, decimal Amount)> rows, RevenueGroupBy groupBy)
    {
        var map = new Dictionary<string, decimal>();
        foreach (var (date, amount) in rows)
        {
            var key = PeriodKey(date, groupBy);
            map[key] = map.GetValueOrDefault(key) + amount;
        }
        return map;
    }

    private static List<RevenuePointResponse> ToRevenuePoints(Dictionary<string, decimal> byPeriod, DateRange range, RevenueGroupBy groupBy) =>
        PeriodKeys(range, groupBy)
            .Select(k => new RevenuePointResponse { Period = k, Revenue = byPeriod.GetValueOrDefault(k) }).ToList();

    private static List<string> PeriodKeys(DateRange range, RevenueGroupBy groupBy)
    {
        var keys = new List<string>();
        switch (groupBy)
        {
            case RevenueGroupBy.DAY:
                for (var d = range.From; d <= range.To; d = d.AddDays(1)) keys.Add(PeriodKey(d, groupBy));
                break;
            case RevenueGroupBy.MONTH:
                var last = new DateOnly(range.To.Year, range.To.Month, 1);
                for (var m = new DateOnly(range.From.Year, range.From.Month, 1); m <= last; m = m.AddMonths(1))
                    keys.Add(PeriodKey(m, groupBy));
                break;
            case RevenueGroupBy.YEAR:
                for (var y = range.From.Year; y <= range.To.Year; y++) keys.Add(y.ToString());
                break;
        }
        return keys;
    }

    private static string PeriodKey(DateOnly d, RevenueGroupBy groupBy) => groupBy switch
    {
        RevenueGroupBy.DAY => d.ToString("yyyy-MM-dd"),
        RevenueGroupBy.MONTH => d.ToString("yyyy-MM"),
        _ => d.Year.ToString(),
    };

    /// <summary>Gross order value implied by an earning: amount / commission rate.</summary>
    private static decimal GrossAmountOf(EarningEntity e) =>
        e.CommissionRate <= 0 ? 0m : Math.Round(e.Amount / e.CommissionRate, 2, MidpointRounding.AwayFromZero);

    private static DateOnly PaymentDate(PaymentTransactionEntity t)
    {
        var date = t.PaidAt ?? t.CreateDate ?? t.ModifiedDate;
        return date == null ? DateOnly.FromDateTime(DateTime.Now) : DateOnly.FromDateTime(date.Value);
    }

    /// <summary>Legacy rows may lack CreateDate: fall back to ModifiedDate, then today, so filtering never drops revenue.</summary>
    private static DateOnly EntityDate(BaseEntity e)
    {
        var date = e.CreateDate ?? e.ModifiedDate;
        return date == null ? DateOnly.FromDateTime(DateTime.Now) : DateOnly.FromDateTime(date.Value);
    }
}
