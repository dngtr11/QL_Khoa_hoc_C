using baitaplon.Common;
using baitaplon.Data;
using baitaplon.Dtos;
using baitaplon.Entities;
using baitaplon.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Services;

public class OrderService
{
    private readonly AppDbContext _db;
    private readonly ICurrentUser _user;

    private readonly ILogger<OrderService> _log;
    public OrderService(AppDbContext db, ICurrentUser user, ILogger<OrderService> log) { _db = db; _user = user; _log = log; }

    public async Task<OrderResponse> CreateAsync(CreateOrderRequest request)
    {
        var studentId = _user.UserId;
        var courseIds = request.CourseIds.Distinct().ToList();
        if (courseIds.Count == 0) throw new BusinessException(ErrorCode.INPUT_INVALID);

        var courses = new List<CourseEntity>();
        foreach (var courseId in courseIds)
        {
            var course = await _db.Courses.FirstOrDefaultAsync(c => c.Id == courseId)
                         ?? throw new BusinessException(ErrorCode.COURSE_NOT_FOUND);
            if (course.Status != "PUBLISHED") throw new BusinessException(ErrorCode.COURSE_NOT_PUBLISHED);

            var enrolled = await _db.Enrollments.AnyAsync(e => e.StudentId == studentId && e.CourseId == courseId
                                                               && (e.Status == "ACTIVE" || e.Status == "COMPLETED"));
            if (enrolled) throw new BusinessException(ErrorCode.ALREADY_ENROLLED);
            courses.Add(course);
        }

        var totalAmount = courses.Sum(c => c.Price);
        var finalAmount = courses.Sum(UnitPriceOf);

        await using var tx = await _db.Database.BeginTransactionAsync();
        var order = new OrderEntity
        {
            OrderCode = GenerateOrderCode(),
            StudentId = studentId,
            TotalAmount = totalAmount,
            DiscountAmount = totalAmount - finalAmount,
            FinalAmount = finalAmount,
            Status = "PENDING",
            PaymentMethod = null,
        };
        _db.Orders.Add(order);
        await _db.SaveChangesAsync();

        foreach (var course in courses)
            _db.OrderItems.Add(new OrderItemEntity { OrderId = order.Id, CourseId = course.Id, Price = UnitPriceOf(course) });
        await _db.SaveChangesAsync();
        await tx.CommitAsync();
        _log.LogInformation("Order {OrderCode} created by {StudentId}, total {Total}", order.OrderCode, studentId, order.FinalAmount);

        return await ToResponseAsync(order);
    }

    public async Task<PageResponse<List<OrderResponse>>> FindMyOrdersAsync(int pageNumber, int pageSize)
    {
        var studentId = _user.UserId;
        pageSize = Math.Max(pageSize, 1);
        var page = Math.Max(pageNumber - 1, 0);
        var query = _db.Orders.AsNoTracking().Where(o => o.StudentId == studentId);
        var total = await query.LongCountAsync();
        var orders = await query.OrderByDescending(o => o.CreateDate).Skip(page * pageSize).Take(pageSize).ToListAsync();

        var content = new List<OrderResponse>();
        foreach (var o in orders) content.Add(await ToResponseAsync(o));
        return new PageResponse<List<OrderResponse>>(content, page + 1, pageSize, total);
    }

    public async Task<OrderResponse> FindByIdAsync(long id)
    {
        var order = await GetOrderOrThrowAsync(id);
        if (!_user.HasRole("ADMIN")) AssertOwner(order);
        return await ToResponseAsync(order);
    }

    public async Task<OrderResponse> CancelAsync(long id)
    {
        var order = await GetOrderOrThrowAsync(id);
        AssertOwner(order);
        if (order.Status != "PENDING") throw new BusinessException(ErrorCode.INVALID_ORDER_STATUS);

        order.Status = "CANCELLED";
        await _db.SaveChangesAsync();
        _log.LogInformation("Order {OrderCode} cancelled by {UserId}", order.OrderCode, _user.UserId);
        return await ToResponseAsync(order);
    }

    private static decimal UnitPriceOf(CourseEntity c) => c.DiscountPrice ?? c.Price;

    private void AssertOwner(OrderEntity order)
    {
        var uid = _user.UserId;
        if (uid == null || uid != order.StudentId) throw new BusinessException(ErrorCode.ORDER_ACCESS_DENIED);
    }

    private async Task<OrderEntity> GetOrderOrThrowAsync(long id) =>
        await _db.Orders.FirstOrDefaultAsync(o => o.Id == id) ?? throw new BusinessException(ErrorCode.ORDER_NOT_FOUND);

    private static string GenerateOrderCode() =>
        "ORD" + DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant();

    private async Task<OrderResponse> ToResponseAsync(OrderEntity order)
    {
        var items = await _db.OrderItems.AsNoTracking().Where(i => i.OrderId == order.Id).ToListAsync();
        var courseIds = items.Select(i => i.CourseId).Distinct().ToList();
        // order history must still show the title of a course that was soft-deleted later
        var courses = await _db.Courses.IgnoreQueryFilters().AsNoTracking()
            .Where(c => courseIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id);

        return new OrderResponse
        {
            Id = order.Id,
            OrderCode = order.OrderCode,
            StudentId = order.StudentId,
            TotalAmount = order.TotalAmount,
            DiscountAmount = order.DiscountAmount,
            FinalAmount = order.FinalAmount,
            Status = order.Status,
            PaymentMethod = order.PaymentMethod,
            CreateDate = order.CreateDate,
            Items = items.Select(i =>
            {
                courses.TryGetValue(i.CourseId, out var c);
                return new OrderItemResponse
                {
                    Id = i.Id,
                    CourseId = i.CourseId,
                    CourseTitle = c?.Title,
                    CourseThumbnailUrl = c?.ThumbnailUrl,
                    Price = i.Price,
                };
            }).ToList(),
        };
    }
}
