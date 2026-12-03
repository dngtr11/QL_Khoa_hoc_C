using System.Net;

namespace baitaplon.Tests;

/// <summary>Orders, VNPay IPN (signature, idempotency, amount), enrollment, revenue split, wallet, withdrawals (TC-ORDER-*, TC-PAY-*).</summary>
[Collection("api")]
public class OrderPaymentTests
{
    private readonly ApiFixture _api;
    public OrderPaymentTests(ApiFixture api) { _api = api; }

    private async Task<(long CourseId, string Instructor, string Admin)> Course(decimal price = 1_000_000)
    {
        var (_, inst) = await _api.RegisterAsync("INSTRUCTOR");
        var admin = await _api.AdminToken();
        return (await _api.PublishedCourseAsync(inst, admin, price), inst, admin);
    }

    private async Task<(string OrderCode, long OrderId, decimal Amount)> Order(string student, long courseId)
    {
        var r = await _api.Post("/api/orders", new { courseIds = new[] { courseId } }, student);
        Assert.Equal(HttpStatusCode.OK, r.Status);
        return (r.Data.GetProperty("orderCode").GetString(), r.Data.GetProperty("id").GetInt64(), r.Data.GetProperty("finalAmount").GetDecimal());
    }

    private Task<Resp> Ipn(string query) => _api.Get("/api/payments/vnpay/ipn?" + query);

    [Fact(DisplayName = "TC-ORDER-01 Student creates a PENDING order with the course price")]
    public async Task Create_order()
    {
        var (courseId, _, _) = await Course(750_000);
        var (_, student) = await _api.RegisterAsync("STUDENT");
        var r = await _api.Post("/api/orders", new { courseIds = new[] { courseId } }, student);
        Assert.Equal("PENDING", r.Data.GetProperty("status").GetString());
        Assert.Equal(750_000m, r.Data.GetProperty("finalAmount").GetDecimal());
    }

    [Fact(DisplayName = "TC-ORDER-02 Validation: an order without courses returns 400")]
    public async Task Order_validation()
    {
        var (_, student) = await _api.RegisterAsync("STUDENT");
        Assert.Equal(HttpStatusCode.BadRequest, (await _api.Post("/api/orders", new { courseIds = Array.Empty<long>() }, student)).Status);
    }

    [Fact(DisplayName = "TC-ORDER-03 A DRAFT course cannot be ordered (error 20)")]
    public async Task Cannot_order_unpublished()
    {
        var (_, inst) = await _api.RegisterAsync("INSTRUCTOR");
        var admin = await _api.AdminToken();
        var categoryId = await _api.CreateCategoryAsync(admin);
        var slug = "unpub-" + Guid.NewGuid().ToString("N")[..8];
        var c = await _api.Post("/api/courses", new { title = "T " + slug, slug, price = 100, level = "BEGINNER", categoryId }, inst);
        var (_, student) = await _api.RegisterAsync("STUDENT");
        var r = await _api.Post("/api/orders", new { courseIds = new[] { c.Data.GetProperty("id").GetInt64() } }, student);
        Assert.Equal("20", r.ErrorCode);
    }

    [Fact(DisplayName = "TC-ORDER-04 Another student cannot read or cancel my order (error 22)")]
    public async Task Order_ownership()
    {
        var (courseId, _, _) = await Course();
        var (_, owner) = await _api.RegisterAsync("STUDENT");
        var (_, intruder) = await _api.RegisterAsync("STUDENT");
        var (_, orderId, _) = await Order(owner, courseId);
        Assert.Equal("22", (await _api.Get($"/api/orders/{orderId}", intruder)).ErrorCode);
        Assert.Equal("22", (await _api.Post($"/api/orders/{orderId}/cancel", null, intruder)).ErrorCode);
    }

    [Fact(DisplayName = "TC-ORDER-05 A PENDING order can be cancelled once; a second cancel fails (error 23)")]
    public async Task Cancel_order()
    {
        var (courseId, _, _) = await Course();
        var (_, student) = await _api.RegisterAsync("STUDENT");
        var (_, orderId, _) = await Order(student, courseId);
        var first = await _api.Post($"/api/orders/{orderId}/cancel", null, student);
        Assert.Equal("CANCELLED", first.Data.GetProperty("status").GetString());
        Assert.Equal("23", (await _api.Post($"/api/orders/{orderId}/cancel", null, student)).ErrorCode);
    }

    [Fact(DisplayName = "TC-PAY-01 IPN with a bad signature is refused (97) and the order stays PENDING")]
    public async Task Ipn_bad_signature()
    {
        var (courseId, _, _) = await Course();
        var (_, student) = await _api.RegisterAsync("STUDENT");
        var (code, orderId, amount) = await Order(student, courseId);

        var r = await Ipn(ApiFixture.SignedIpnQuery(code, amount, "T" + Guid.NewGuid().ToString("N")[..8], secret: "ANOTHER-SECRET-ANOTHER-SECRET-12"));
        Assert.Equal("97", r.Root.GetProperty("RspCode").GetString());
        Assert.Equal("PENDING", (await _api.Get($"/api/orders/{orderId}", student)).Data.GetProperty("status").GetString());
    }

    [Fact(DisplayName = "TC-PAY-02 IPN with a wrong amount is refused (04) and the order stays PENDING")]
    public async Task Ipn_wrong_amount()
    {
        var (courseId, _, _) = await Course();
        var (_, student) = await _api.RegisterAsync("STUDENT");
        var (code, orderId, amount) = await Order(student, courseId);

        var r = await Ipn(ApiFixture.SignedIpnQuery(code, amount - 1, "T" + Guid.NewGuid().ToString("N")[..8]));
        Assert.Equal("04", r.Root.GetProperty("RspCode").GetString());
        Assert.Equal("PENDING", (await _api.Get($"/api/orders/{orderId}", student)).Data.GetProperty("status").GetString());
    }

    [Fact(DisplayName = "TC-PAY-03 Failed payment (response code != 00) leaves the order PENDING")]
    public async Task Ipn_failed_payment()
    {
        var (courseId, _, _) = await Course();
        var (_, student) = await _api.RegisterAsync("STUDENT");
        var (code, orderId, amount) = await Order(student, courseId);

        await Ipn(ApiFixture.SignedIpnQuery(code, amount, "T" + Guid.NewGuid().ToString("N")[..8], responseCode: "24"));
        Assert.Equal("PENDING", (await _api.Get($"/api/orders/{orderId}", student)).Data.GetProperty("status").GetString());
    }

    [Fact(DisplayName = "TC-PAY-04 Successful IPN: order PAID, student enrolled, instructor wallet credited 70%")]
    public async Task Ipn_success_end_to_end()
    {
        var (courseId, inst, _) = await Course(1_000_000);
        var (_, student) = await _api.RegisterAsync("STUDENT");
        var (code, orderId, amount) = await Order(student, courseId);

        var walletBefore = (await _api.Get("/api/instructor/wallet", inst)).Data.GetProperty("balance").GetDecimal();
        var r = await Ipn(ApiFixture.SignedIpnQuery(code, amount, "T" + Guid.NewGuid().ToString("N")[..8]));
        Assert.Equal("00", r.Root.GetProperty("RspCode").GetString());

        Assert.Equal("PAID", (await _api.Get($"/api/orders/{orderId}", student)).Data.GetProperty("status").GetString());
        Assert.Equal(HttpStatusCode.OK, (await _api.Get($"/api/courses/{courseId}/progress", student)).Status); // enrolled
        var walletAfter = (await _api.Get("/api/instructor/wallet", inst)).Data.GetProperty("balance").GetDecimal();
        Assert.Equal(700_000m, walletAfter - walletBefore);
    }

    [Fact(DisplayName = "TC-PAY-05 Replaying the same IPN does not credit the wallet twice (idempotent)")]
    public async Task Ipn_idempotent()
    {
        var (courseId, inst, _) = await Course(1_000_000);
        var (_, student) = await _api.RegisterAsync("STUDENT");
        var (code, _, amount) = await Order(student, courseId);
        var query = ApiFixture.SignedIpnQuery(code, amount, "T" + Guid.NewGuid().ToString("N")[..8]);

        await Ipn(query);
        var once = (await _api.Get("/api/instructor/wallet", inst)).Data.GetProperty("balance").GetDecimal();
        var replay = await Ipn(query);
        var twice = (await _api.Get("/api/instructor/wallet", inst)).Data.GetProperty("balance").GetDecimal();

        Assert.Equal("02", replay.Root.GetProperty("RspCode").GetString());
        Assert.Equal(once, twice);
    }

    [Fact(DisplayName = "TC-PAY-06 Ten simultaneous identical IPN deliveries credit the wallet exactly once")]
    public async Task Ipn_concurrent_duplicates()
    {
        var (courseId, inst, _) = await Course(1_000_000);
        var (_, student) = await _api.RegisterAsync("STUDENT");
        var (code, _, amount) = await Order(student, courseId);
        var query = ApiFixture.SignedIpnQuery(code, amount, "T" + Guid.NewGuid().ToString("N")[..8]);

        var results = await Task.WhenAll(Enumerable.Range(0, 10).Select(_ => Ipn(query)));
        Assert.Equal(1, results.Count(r => r.Root.GetProperty("RspCode").GetString() == "00"));
        Assert.Equal(700_000m, (await _api.Get("/api/instructor/wallet", inst)).Data.GetProperty("balance").GetDecimal());
    }

    [Fact(DisplayName = "TC-PAY-07 Withdrawal: below the minimum is rejected (400)")]
    public async Task Withdrawal_minimum()
    {
        var (_, inst) = await _api.RegisterAsync("INSTRUCTOR");
        var r = await _api.Post("/api/instructor/withdraw", new { amount = 1000, bankName = "B", bankAccountNumber = "1", bankAccountHolder = "H" }, inst);
        Assert.Equal(HttpStatusCode.BadRequest, r.Status);
    }

    [Fact(DisplayName = "TC-PAY-08 Withdrawal: more than the balance is rejected (error 41)")]
    public async Task Withdrawal_insufficient()
    {
        var (_, inst) = await _api.RegisterAsync("INSTRUCTOR");
        var r = await _api.Post("/api/instructor/withdraw", new { amount = 600_000, bankName = "B", bankAccountNumber = "1", bankAccountHolder = "H" }, inst);
        Assert.Equal("41", r.ErrorCode);
    }

    [Fact(DisplayName = "TC-PAY-09 Withdrawal: request freezes funds; admin rejection returns them; it cannot be processed twice")]
    public async Task Withdrawal_flow()
    {
        var (courseId, inst, admin) = await Course(1_000_000);
        var (_, student) = await _api.RegisterAsync("STUDENT");
        var (code, _, amount) = await Order(student, courseId);
        await Ipn(ApiFixture.SignedIpnQuery(code, amount, "T" + Guid.NewGuid().ToString("N")[..8])); // wallet = 700,000

        var req = await _api.Post("/api/instructor/withdraw", new { amount = 600_000, bankName = "Bank", bankAccountNumber = "123", bankAccountHolder = "Holder" }, inst);
        Assert.Equal(HttpStatusCode.OK, req.Status);
        var w = (await _api.Get("/api/instructor/wallet", inst)).Data;
        Assert.Equal(100_000m, w.GetProperty("balance").GetDecimal());
        Assert.Equal(600_000m, w.GetProperty("frozenBalance").GetDecimal());

        var id = req.Data.GetProperty("id").GetInt64();
        Assert.Equal("44", (await _api.Post($"/api/admin/withdrawals/{id}/process", new { action = "REJECT" }, admin)).ErrorCode);
        Assert.Equal(HttpStatusCode.OK, (await _api.Post($"/api/admin/withdrawals/{id}/process", new { action = "REJECT", reason = "Wrong bank info" }, admin)).Status);
        w = (await _api.Get("/api/instructor/wallet", inst)).Data;
        Assert.Equal(700_000m, w.GetProperty("balance").GetDecimal());
        Assert.Equal(0m, w.GetProperty("frozenBalance").GetDecimal());
        Assert.Equal("43", (await _api.Post($"/api/admin/withdrawals/{id}/process", new { action = "APPROVE" }, admin)).ErrorCode);
    }

    [Fact(DisplayName = "TC-PAY-10 A student cannot call the instructor wallet or admin withdrawal endpoints (403)")]
    public async Task Wallet_authorization()
    {
        var (_, student) = await _api.RegisterAsync("STUDENT");
        Assert.Equal(HttpStatusCode.Forbidden, (await _api.Get("/api/instructor/wallet", student)).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await _api.Get("/api/admin/withdrawals", student)).Status);
    }
}
