using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using baitaplon.Common;
using baitaplon.Data;
using baitaplon.Dtos;
using baitaplon.Entities;
using baitaplon.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Services;

/// <summary>
/// VNPay integration. buildPaymentUrl creates the signed redirect URL; HandleIpnAsync is used by BOTH the
/// server-to-server IPN and the browser "return-confirm" call: whichever arrives first wins, the other is a no-op
/// thanks to the unique TransactionCode index. Trust comes only from the vnp_SecureHash signature.
/// </summary>
public class VnpayService
{
    /// <summary>Instructors keep 70% of each sale.</summary>
    private static readonly decimal InstructorCommissionRate = 0.70m;

    private readonly AppDbContext _db;
    private readonly ICurrentUser _user;
    private readonly CourseEnrollmentGranter _granter;
    private readonly InstructorWalletHelper _wallets;
    private readonly IConfiguration _config;
    private readonly ILogger<VnpayService> _log;

    public VnpayService(AppDbContext db, ICurrentUser user, CourseEnrollmentGranter granter,
        InstructorWalletHelper wallets, IConfiguration config, ILogger<VnpayService> log)
    {
        _db = db; _user = user; _granter = granter; _wallets = wallets; _config = config; _log = log;
    }

    private string TmnCode => _config["Vnpay:TmnCode"];
    private string HashSecret => _config["Vnpay:HashSecret"];
    private string PayUrl => _config["Vnpay:PayUrl"];
    private string FrontendUrl => (_config["App:FrontendUrl"] ?? "").TrimEnd('/');

    public async Task<string> BuildPaymentUrlAsync(long orderId, string clientIp)
    {
        if (string.IsNullOrEmpty(TmnCode) || string.IsNullOrEmpty(HashSecret))
            throw new BusinessException(ErrorCode.EXCEPTION, "VNPay is not configured (Vnpay:TmnCode / Vnpay:HashSecret)");

        var order = await _db.Orders.FirstOrDefaultAsync(o => o.Id == orderId)
                    ?? throw new BusinessException(ErrorCode.ORDER_NOT_FOUND);

        var uid = _user.UserId;
        if (uid == null || uid != order.StudentId) throw new BusinessException(ErrorCode.ORDER_ACCESS_DENIED);
        if (order.Status != "PENDING") throw new BusinessException(ErrorCode.INVALID_ORDER_STATUS);

        // VNPay validates create/expire dates in GMT+7; the container clock is UTC.
        var now = DateTime.UtcNow.AddHours(7);
        // VNPay wants the amount x100 with no decimals.
        var vnpAmount = (long)Math.Round(order.FinalAmount * 100, 0, MidpointRounding.AwayFromZero);

        var p = new SortedDictionary<string, string>(StringComparer.Ordinal)
        {
            ["vnp_Version"] = "2.1.0",
            ["vnp_Command"] = "pay",
            ["vnp_TmnCode"] = TmnCode,
            ["vnp_Amount"] = vnpAmount.ToString(),
            ["vnp_CurrCode"] = "VND",
            ["vnp_TxnRef"] = order.OrderCode,
            ["vnp_OrderInfo"] = "Thanh toan don hang " + order.OrderCode,
            ["vnp_OrderType"] = "other",
            ["vnp_Locale"] = "vn",
            ["vnp_ReturnUrl"] = FrontendUrl + "/app/orders/" + orderId,
            ["vnp_IpAddr"] = clientIp,
            ["vnp_CreateDate"] = now.ToString("yyyyMMddHHmmss"),
            ["vnp_ExpireDate"] = now.AddMinutes(15).ToString("yyyyMMddHHmmss"),
        };

        var hashData = BuildQueryString(p);
        return PayUrl + "?" + hashData + "&vnp_SecureHash=" + HmacSha512(HashSecret, hashData);
    }

    public async Task<VnpayIpnResponse> HandleIpnAsync(Dictionary<string, string> allParams)
    {
        var p = new SortedDictionary<string, string>(allParams, StringComparer.Ordinal);
        p.Remove("vnp_SecureHash", out var receivedHash);
        p.Remove("vnp_SecureHashType");

        // 1. Verify signature first - never trust anything below until this passes.
        var computed = HmacSha512(HashSecret ?? "", BuildQueryString(p));
        if (string.IsNullOrEmpty(HashSecret) || receivedHash == null
            || !string.Equals(computed, receivedHash, StringComparison.OrdinalIgnoreCase))
        {
            _log.LogWarning("VNPay IPN: invalid signature, txnRef=[{TxnRef}]", allParams.GetValueOrDefault("vnp_TxnRef"));
            return Response("97", "Invalid Signature");
        }

        // 2. Match the order by vnp_TxnRef (== order code).
        var orderCode = allParams.GetValueOrDefault("vnp_TxnRef");
        var order = orderCode == null ? null : await _db.Orders.FirstOrDefaultAsync(o => o.OrderCode == orderCode);
        if (order == null)
        {
            _log.LogWarning("VNPay IPN: no order found for txnRef=[{TxnRef}]", orderCode);
            return Response("01", "Order not found");
        }

        var txNo = allParams.GetValueOrDefault("vnp_TransactionNo");

        // 3. Idempotency: never reprocess a VNPay transaction id we've already seen.
        if (txNo != null && await _db.PaymentTransactions.AnyAsync(t => t.TransactionCode == txNo))
        {
            _log.LogInformation("VNPay IPN: transaction [{TxNo}] already processed, skipping", txNo);
            return Response("02", "Order already confirmed");
        }

        // 4. Defensive re-check on top of the transaction-id idempotency check.
        if (order.Status != "PENDING")
        {
            _log.LogInformation("VNPay IPN: order [{Code}] is not PENDING (status={Status}), skipping", orderCode, order.Status);
            return Response("02", "Order already confirmed");
        }

        // 5. Amount must match exactly (VNPay sends amount x100).
        decimal vnpAmount;
        try { vnpAmount = decimal.Parse(allParams["vnp_Amount"], System.Globalization.CultureInfo.InvariantCulture) / 100m; }
        catch (Exception)
        {
            _log.LogWarning("VNPay IPN: invalid vnp_Amount=[{Amount}]", allParams.GetValueOrDefault("vnp_Amount"));
            return Response("04", "Invalid amount");
        }
        if (vnpAmount != order.FinalAmount)
        {
            _log.LogWarning("VNPay IPN: amount mismatch for order [{Code}], expected {Expected} got {Got}", orderCode, order.FinalAmount, vnpAmount);
            return Response("04", "Invalid amount");
        }

        var responseCode = allParams.GetValueOrDefault("vnp_ResponseCode");
        if (responseCode != "00")
        {
            // RspCode 00 only means "IPN received", NOT "payment succeeded": the order stays untouched.
            _log.LogInformation("VNPay IPN: order [{Code}] payment not successful, vnp_ResponseCode=[{Rc}]", orderCode, responseCode);
            return Response("00", "Confirm Success");
        }

        await using var tx = await _db.Database.BeginTransactionAsync();
        try
        {
            // 6. Mark paid and grant course access.
            order.Status = "PAID";
            await _db.SaveChangesAsync();
            await _granter.GrantAccessAsync(order);

            // 7. Record the transaction. TransactionCode is unique in the DB, so a concurrent duplicate delivery fails here.
            _db.PaymentTransactions.Add(new PaymentTransactionEntity
            {
                OrderId = order.Id,
                Provider = "VNPAY",
                TransactionCode = txNo,
                Amount = order.FinalAmount,
                Status = "SUCCESS",
                PaidAt = DateTime.Now,
                RawResponse = Truncate(JsonSerializer.Serialize(allParams), 2000),
            });
            await _db.SaveChangesAsync();

            // 8. Revenue split: 70% of each item's price goes to the instructor's wallet.
            var items = await _db.OrderItems.Where(i => i.OrderId == order.Id).ToListAsync();
            foreach (var item in items)
            {
                var course = await _db.Courses.FirstOrDefaultAsync(c => c.Id == item.CourseId);
                if (course == null)
                {
                    _log.LogWarning("VNPay IPN: course [{CourseId}] not found for order item [{ItemId}], skipping earning", item.CourseId, item.Id);
                    continue;
                }

                var instructorAmount = Math.Round(item.Price * InstructorCommissionRate, 2, MidpointRounding.AwayFromZero);
                _db.Earnings.Add(new EarningEntity
                {
                    OrderId = order.Id,
                    OrderItemId = item.Id,
                    CourseId = course.Id,
                    InstructorId = course.InstructorId,
                    Amount = instructorAmount,
                    CommissionRate = InstructorCommissionRate,
                    Status = "AVAILABLE",
                });

                var wallet = await _wallets.GetOrCreateForUpdateAsync(course.InstructorId);
                wallet.Balance += instructorAmount;
                await _db.SaveChangesAsync();
            }

            await tx.CommitAsync();
        }
        catch (DbUpdateException e)
        {
            // Lost the race on the unique TransactionCode: roll everything back so only the winner's data remains.
            _log.LogInformation(e, "VNPay IPN: lost idempotency race for transaction [{TxNo}], rolling back", txNo);
            await tx.RollbackAsync();
            _db.ChangeTracker.Clear();
            return Response("02", "Order already confirmed");
        }

        return Response("00", "Confirm Success");
    }

    /// <summary>
    /// "key=urlEncodedValue&amp;..." used BOTH to compute vnp_SecureHash and as the payment URL's query string,
    /// so the two are byte-for-byte identical. Space is encoded as '+' (Java URLEncoder / VNPay sample).
    /// </summary>
    private static string BuildQueryString(SortedDictionary<string, string> p)
    {
        var sb = new StringBuilder();
        foreach (var (key, value) in p)
        {
            if (string.IsNullOrEmpty(value)) continue;
            if (sb.Length > 0) sb.Append('&');
            sb.Append(key).Append('=').Append(WebUtility.UrlEncode(value));
        }
        return sb.ToString();
    }

    private static string HmacSha512(string key, string data)
    {
        using var hmac = new HMACSHA512(Encoding.UTF8.GetBytes(key));
        return Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(data))).ToLowerInvariant();
    }

    private static string Truncate(string s, int max) => s.Length <= max ? s : s[..max];

    private static VnpayIpnResponse Response(string code, string message) => new() { RspCode = code, Message = message };
}
