using baitaplon.Common;
using baitaplon.Dtos;
using baitaplon.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace baitaplon.Controllers;

[ApiController]
[Route("api/orders")]
public class OrderController : ControllerBase
{
    private readonly OrderService _orders;
    public OrderController(OrderService orders) { _orders = orders; }

    [HttpPost, Authorize(Roles = "STUDENT")]
    public async Task<ResponseData<OrderResponse>> Create([FromBody] CreateOrderRequest request) =>
        ResponseData.Success(await _orders.CreateAsync(request));

    [HttpGet, Authorize(Roles = "STUDENT")]
    public async Task<ResponseData<PageResponse<List<OrderResponse>>>> MyOrders(
        [FromQuery] int pageNumber = 1, [FromQuery] int pageSize = 10) =>
        ResponseData.Success(await _orders.FindMyOrdersAsync(pageNumber, pageSize));

    [HttpGet("{id:long}")]
    public async Task<ResponseData<OrderResponse>> GetById(long id) =>
        ResponseData.Success(await _orders.FindByIdAsync(id));

    [HttpPost("{id:long}/cancel"), Authorize(Roles = "STUDENT")]
    public async Task<ResponseData<OrderResponse>> Cancel(long id) =>
        ResponseData.Success(await _orders.CancelAsync(id));
}

[ApiController]
[Route("api/admin/orders")]
[Authorize(Roles = "ADMIN")]
public class AdminOrderController : ControllerBase
{
    private readonly AdminOrderService _service;
    public AdminOrderController(AdminOrderService service) { _service = service; }

    [HttpGet]
    public async Task<ResponseData<PageResponse<List<AdminOrderResponse>>>> FindOrders(
        [FromQuery] string keyword, [FromQuery] string status,
        [FromQuery] DateOnly? from, [FromQuery] DateOnly? to,
        [FromQuery] int pageNumber = 1, [FromQuery] int pageSize = 10) =>
        ResponseData.Success(await _service.FindOrdersAsync(keyword, status, from, to, pageNumber, pageSize));

    [HttpGet("export")]
    public async Task<IActionResult> Export(
        [FromQuery] string keyword, [FromQuery] string status,
        [FromQuery] DateOnly? from, [FromQuery] DateOnly? to)
    {
        var bytes = await _service.ExportCsvAsync(keyword, status, from, to);
        return File(bytes, "text/csv; charset=utf-8", $"bao-cao-don-hang-{DateTime.Now:yyyy-MM-dd}.csv");
    }
}

/// <summary>
/// VNPay entry points. ipn / return-confirm are public because they carry no JWT: they are trusted only via the
/// vnp_SecureHash signature checked in VnpayService. Both answer HTTP 200 with the bare {RspCode, Message} JSON VNPay expects.
/// </summary>
[ApiController]
public class VnpayController : ControllerBase
{
    private readonly VnpayService _vnpay;
    public VnpayController(VnpayService vnpay) { _vnpay = vnpay; }

    [HttpPost("api/orders/{id:long}/vnpay-payment-url"), Authorize(Roles = "STUDENT")]
    public async Task<ResponseData<VnpayPaymentUrlResponse>> BuildPaymentUrl(long id)
    {
        var ip = HttpContext.Connection.RemoteIpAddress?.MapToIPv4().ToString() ?? "127.0.0.1";
        var url = await _vnpay.BuildPaymentUrlAsync(id, ip);
        return ResponseData.Success(new VnpayPaymentUrlResponse { PaymentUrl = url });
    }

    [HttpGet("api/payments/vnpay/ipn"), AllowAnonymous]
    public Task<VnpayIpnResponse> HandleIpn() => _vnpay.HandleIpnAsync(QueryParams());

    [HttpPost("api/payments/vnpay/return-confirm"), AllowAnonymous]
    public Task<VnpayIpnResponse> ConfirmFromReturnUrl() => _vnpay.HandleIpnAsync(QueryParams());

    private Dictionary<string, string> QueryParams() =>
        Request.Query.ToDictionary(kv => kv.Key, kv => kv.Value.ToString());
}

[ApiController]
[Route("api/instructor")]
public class InstructorWalletController : ControllerBase
{
    private readonly InstructorWalletService _service;
    public InstructorWalletController(InstructorWalletService service) { _service = service; }

    [HttpGet("wallet"), Authorize(Roles = "INSTRUCTOR")]
    public async Task<ResponseData<WalletResponse>> GetWallet() =>
        ResponseData.Success(await _service.GetMyWalletAsync());

    [HttpGet("withdrawals"), Authorize(Roles = "INSTRUCTOR")]
    public async Task<ResponseData<PageResponse<List<WithdrawalResponse>>>> MyWithdrawals(
        [FromQuery] int pageNumber = 1, [FromQuery] int pageSize = 10) =>
        ResponseData.Success(await _service.FindMyWithdrawalsAsync(pageNumber, pageSize));

    [HttpPost("withdraw"), Authorize(Roles = "INSTRUCTOR")]
    public async Task<ResponseData<WithdrawalResponse>> Withdraw([FromBody] CreateWithdrawalRequest request) =>
        ResponseData.Success(await _service.CreateWithdrawalAsync(request));
}

[ApiController]
[Route("api/admin/withdrawals")]
[Authorize(Roles = "ADMIN")]
public class AdminWithdrawalController : ControllerBase
{
    private readonly AdminWithdrawalService _service;
    public AdminWithdrawalController(AdminWithdrawalService service) { _service = service; }

    [HttpGet]
    public async Task<ResponseData<PageResponse<List<WithdrawalResponse>>>> Search(
        [FromQuery] string status, [FromQuery] int pageNumber = 1, [FromQuery] int pageSize = 10) =>
        ResponseData.Success(await _service.SearchAsync(status, pageNumber, pageSize));

    [HttpPost("{id:long}/process")]
    public async Task<ResponseData<WithdrawalResponse>> Process(long id, [FromBody] ProcessWithdrawalRequest request) =>
        ResponseData.Success(await _service.ProcessAsync(id, request));
}

[ApiController]
[Route("api/dashboard")]
public class DashboardController : ControllerBase
{
    private readonly DashboardService _service;
    public DashboardController(DashboardService service) { _service = service; }

    [HttpGet("admin"), Authorize(Roles = "ADMIN")]
    public async Task<ResponseData<AdminDashboardResponse>> Admin(
        [FromQuery] DateOnly? from, [FromQuery] DateOnly? to, [FromQuery] RevenueGroupBy groupBy = RevenueGroupBy.MONTH) =>
        ResponseData.Success(await _service.GetAdminDashboardAsync(from, to, groupBy));

    [HttpGet("instructor"), Authorize(Roles = "INSTRUCTOR")]
    public async Task<ResponseData<InstructorDashboardResponse>> Instructor(
        [FromQuery] DateOnly? from, [FromQuery] DateOnly? to, [FromQuery] RevenueGroupBy groupBy = RevenueGroupBy.MONTH) =>
        ResponseData.Success(await _service.GetInstructorDashboardAsync(from, to, groupBy));

    [HttpGet("student"), Authorize(Roles = "STUDENT")]
    public async Task<ResponseData<StudentDashboardResponse>> Student() =>
        ResponseData.Success(await _service.GetStudentDashboardAsync());
}
