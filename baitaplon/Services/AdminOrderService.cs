using System.Globalization;
using System.Text;
using baitaplon.Common;
using baitaplon.Data;
using baitaplon.Dtos;
using baitaplon.Entities;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Services;

public class AdminOrderService
{
    private readonly AppDbContext _db;
    public AdminOrderService(AppDbContext db) { _db = db; }

    public async Task<PageResponse<List<AdminOrderResponse>>> FindOrdersAsync(
        string keyword, string status, DateOnly? from, DateOnly? to, int pageNumber, int pageSize)
    {
        pageSize = Math.Min(Math.Max(pageSize, 1), 100);
        var page = Math.Max(pageNumber - 1, 0);
        var query = BuildQuery(keyword, status, from, to);
        var total = await query.LongCountAsync();
        var orders = await query.OrderByDescending(o => o.CreateDate).Skip(page * pageSize).Take(pageSize).ToListAsync();
        return new PageResponse<List<AdminOrderResponse>>(await ToResponsesAsync(orders), page + 1, pageSize, total);
    }

    public async Task<byte[]> ExportCsvAsync(string keyword, string status, DateOnly? from, DateOnly? to)
    {
        var orders = await BuildQuery(keyword, status, from, to).OrderByDescending(o => o.CreateDate).ToListAsync();
        var rows = await ToResponsesAsync(orders);

        var csv = new StringBuilder("Ma don,Khach hang,Email,Trang thai,Tong tien,Giam gia,Thanh toan,Phuong thuc,Ma giao dich,Nha cung cap,Ngay tao,Ngay thanh toan\r\n");
        foreach (var r in rows)
        {
            csv.Append(Csv(r.OrderCode)).Append(',')
                .Append(Csv(r.StudentName)).Append(',')
                .Append(Csv(r.StudentEmail)).Append(',')
                .Append(Csv(r.Status)).Append(',')
                .Append(Number(r.TotalAmount)).Append(',')
                .Append(Number(r.DiscountAmount)).Append(',')
                .Append(Number(r.FinalAmount)).Append(',')
                .Append(Csv(r.PaymentMethod)).Append(',')
                .Append(Csv(r.TransactionCode)).Append(',')
                .Append(Csv(r.TransactionProvider)).Append(',')
                .Append(Csv(r.CreateDate?.ToString("yyyy-MM-dd HH:mm:ss"))).Append(',')
                .Append(Csv(r.PaidAt?.ToString("yyyy-MM-dd HH:mm:ss"))).Append("\r\n");
        }
        // UTF-8 BOM so Excel opens Vietnamese text correctly.
        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(csv.ToString())).ToArray();
    }

    private IQueryable<OrderEntity> BuildQuery(string keyword, string status, DateOnly? from, DateOnly? to)
    {
        var q = _db.Orders.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(status))
        {
            var s = status.Trim().ToUpperInvariant();
            q = q.Where(o => o.Status == s);
        }
        if (from != null)
        {
            var f = from.Value.ToDateTime(TimeOnly.MinValue);
            q = q.Where(o => o.CreateDate >= f);
        }
        if (to != null)
        {
            var t = to.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);
            q = q.Where(o => o.CreateDate < t);
        }
        if (!string.IsNullOrWhiteSpace(keyword))
        {
            var v = keyword.Trim().ToLower();
            var studentIds = _db.Users.Where(u => u.Username.ToLower().Contains(v)
                                                  || u.FullName.ToLower().Contains(v)
                                                  || u.Email.ToLower().Contains(v)).Select(u => u.Id);
            q = q.Where(o => o.OrderCode.ToLower().Contains(v) || studentIds.Contains(o.StudentId));
        }
        return q;
    }

    private async Task<List<AdminOrderResponse>> ToResponsesAsync(List<OrderEntity> orders)
    {
        var orderIds = orders.Select(o => o.Id).ToList();
        var studentIds = orders.Select(o => o.StudentId).Distinct().ToList();

        var students = await _db.Users.IgnoreQueryFilters().AsNoTracking()
            .Where(u => studentIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id);
        var transactions = (await _db.PaymentTransactions.AsNoTracking()
                .Where(t => orderIds.Contains(t.OrderId)).ToListAsync())
            .GroupBy(t => t.OrderId)
            .ToDictionary(g => g.Key, g => g.OrderByDescending(t => t.CreateDate).First());
        var items = (await _db.OrderItems.AsNoTracking().Where(i => orderIds.Contains(i.OrderId)).ToListAsync())
            .GroupBy(i => i.OrderId).ToDictionary(g => g.Key, g => g.ToList());
        var courseIds = items.Values.SelectMany(x => x).Select(i => i.CourseId).Distinct().ToList();
        var courses = await _db.Courses.IgnoreQueryFilters().AsNoTracking()
            .Where(c => courseIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id);

        return orders.Select(o =>
        {
            students.TryGetValue(o.StudentId, out var student);
            transactions.TryGetValue(o.Id, out var tx);
            items.TryGetValue(o.Id, out var orderItems);
            return new AdminOrderResponse
            {
                Id = o.Id,
                OrderCode = o.OrderCode,
                StudentId = o.StudentId,
                StudentName = student != null ? student.FullName : "Tài khoản đã xóa",
                StudentEmail = student?.Email,
                TotalAmount = o.TotalAmount,
                DiscountAmount = o.DiscountAmount,
                FinalAmount = o.FinalAmount,
                Status = o.Status,
                PaymentMethod = o.PaymentMethod,
                CreateDate = o.CreateDate,
                TransactionCode = tx?.TransactionCode,
                TransactionProvider = tx?.Provider,
                TransactionStatus = tx?.Status,
                PaidAt = tx?.PaidAt,
                Items = (orderItems ?? new List<OrderItemEntity>()).Select(i =>
                {
                    courses.TryGetValue(i.CourseId, out var c);
                    return new OrderItemResponse
                    {
                        Id = i.Id,
                        CourseId = i.CourseId,
                        CourseTitle = c != null ? c.Title : "Khóa học đã xóa",
                        CourseThumbnailUrl = c?.ThumbnailUrl,
                        Price = i.Price,
                    };
                }).ToList(),
            };
        }).ToList();
    }

    private static string Number(decimal? v) =>
        v == null ? "0" : v.Value.ToString("0.##", CultureInfo.InvariantCulture);

    private static string Csv(string text) => "\"" + (text ?? "").Replace("\"", "\"\"") + "\"";
}
