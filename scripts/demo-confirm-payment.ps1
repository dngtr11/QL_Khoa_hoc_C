<#
.SYNOPSIS
  Xác nhận thanh toán GIẢ LẬP cho một đơn hàng đang PENDING, dùng để DEMO khi cổng VNPay Sandbox chưa dùng được.

.DESCRIPTION
  Script đóng vai VNPay: tự tạo thông báo IPN có chữ ký HMAC-SHA512 (đúng khóa Vnpay:HashSecret của app)
  rồi gửi tới /api/payments/vnpay/ipn. App xử lý y hệt thanh toán thật: đơn -> PAID, ghi danh học viên,
  tạo Earning 70% và cộng ví giảng viên.

  CHỈ DÙNG ĐỂ TRÌNH DIỄN trên máy local. Không phải thanh toán thật, không có tiền chuyển đi.

.EXAMPLE
  .\demo-confirm-payment.ps1 -Email dung.tran@demo.local
  .\demo-confirm-payment.ps1 -Email hocvien@example.com -OrderCode ORD123456 -BaseUrl http://localhost:8082
#>
param(
    [string]$BaseUrl = "http://localhost:8082",
    [Parameter(Mandatory = $true)][string]$Email,   # tài khoản HỌC VIÊN đã đặt đơn
    [string]$Password,                              # bỏ trống thì script sẽ hỏi
    [string]$OrderCode,                             # bỏ trống thì chọn trong danh sách đơn PENDING
    [string]$TmnCode,                               # mặc định: biến môi trường VNPAY_TMN_CODE hoặc dotnet user-secrets
    [string]$HashSecret,                            # mặc định: biến môi trường VNPAY_HASH_SECRET hoặc dotnet user-secrets
    [switch]$Force                                  # cho phép gọi tới địa chỉ không phải localhost
)

$ErrorActionPreference = "Stop"
$BaseUrl = $BaseUrl.TrimEnd("/")

if (-not $Force -and $BaseUrl -notmatch '^https?://(localhost|127\.0\.0\.1)(:\d+)?$') {
    throw "BaseUrl '$BaseUrl' không phải localhost. Script này chỉ để demo local; thêm -Force nếu bạn thật sự muốn."
}

# ---- 1. Lấy TmnCode / HashSecret (cùng giá trị mà app đang dùng) ------------------------------------------
function Get-AppSecret($name, $envName) {
    $v = [Environment]::GetEnvironmentVariable($envName)
    if ($v) { return $v }
    $proj = Join-Path $PSScriptRoot "..\baitaplon"
    if (Test-Path $proj) {
        $line = & dotnet user-secrets list --project $proj 2>$null | Where-Object { $_ -like "$name = *" } | Select-Object -First 1
        if ($line) { return $line.Substring($name.Length + 3) }
    }
    return $null
}
if (-not $TmnCode)    { $TmnCode    = Get-AppSecret "Vnpay:TmnCode"    "VNPAY_TMN_CODE" }
if (-not $HashSecret) { $HashSecret = Get-AppSecret "Vnpay:HashSecret" "VNPAY_HASH_SECRET" }
if (-not $TmnCode -or -not $HashSecret) {
    throw "Không tìm thấy Vnpay:TmnCode / Vnpay:HashSecret. Truyền -TmnCode và -HashSecret, hoặc đặt biến môi trường VNPAY_TMN_CODE / VNPAY_HASH_SECRET."
}

# ---- 2. Đăng nhập học viên ---------------------------------------------------------------------------------
if (-not $Password) {
    $sec = Read-Host "Mật khẩu của $Email" -AsSecureString
    $Password = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
}
$login = Invoke-RestMethod -Method Post -Uri "$BaseUrl/api/auth/login" -ContentType "application/json" `
    -Body (@{ email = $Email; password = $Password } | ConvertTo-Json)
$headers = @{ Authorization = "Bearer $($login.data.token)" }
Write-Host "Đã đăng nhập: $($login.data.fullName)" -ForegroundColor Green

# ---- 3. Chọn đơn PENDING ------------------------------------------------------------------------------------
$orders = (Invoke-RestMethod -Uri "$BaseUrl/api/orders?pageNumber=1&pageSize=50" -Headers $headers).data.content
$pending = @($orders | Where-Object { $_.status -eq "PENDING" })
if ($OrderCode) {
    $order = $orders | Where-Object { $_.orderCode -eq $OrderCode } | Select-Object -First 1
    if (-not $order) { throw "Không thấy đơn $OrderCode của tài khoản này." }
    if ($order.status -ne "PENDING") { throw "Đơn $OrderCode đang ở trạng thái $($order.status), chỉ xác nhận được đơn PENDING." }
} else {
    if ($pending.Count -eq 0) { throw "Tài khoản này không có đơn nào đang PENDING. Hãy tạo đơn trong giao diện trước." }
    Write-Host "`nCác đơn đang chờ thanh toán:" -ForegroundColor Cyan
    for ($i = 0; $i -lt $pending.Count; $i++) {
        $o = $pending[$i]
        $titles = ($o.items | ForEach-Object { $_.courseTitle }) -join "; "
        Write-Host ("[{0}] {1}  {2:N0} đ  - {3}" -f ($i + 1), $o.orderCode, $o.finalAmount, $titles)
    }
    $pick = if ($pending.Count -eq 1) { 1 } else { [int](Read-Host "Chọn số thứ tự đơn") }
    $order = $pending[$pick - 1]
}

Write-Host ("`nSẽ xác nhận GIẢ LẬP thanh toán cho đơn {0} ({1:N0} đ)." -f $order.orderCode, $order.finalAmount) -ForegroundColor Yellow
if ((Read-Host "Gõ 'y' để tiếp tục") -ne "y") { Write-Host "Đã hủy."; return }

# ---- 4. Dựng IPN có chữ ký (đúng thuật toán của VnpayService) ----------------------------------------------
$txnNo = "DEMO" + (Get-Date -Format "yyMMddHHmmssfff")
$p = [ordered]@{
    vnp_Amount        = ([long]([decimal]$order.finalAmount * 100)).ToString()
    vnp_PayDate       = (Get-Date -Format "yyyyMMddHHmmss")
    vnp_ResponseCode  = "00"
    vnp_TmnCode       = $TmnCode
    vnp_TransactionNo = $txnNo
    vnp_TxnRef        = $order.orderCode
}
$sorted = $p.GetEnumerator() | Sort-Object { $_.Key } -CaseSensitive
$data = ($sorted | ForEach-Object { "$($_.Key)=$([System.Net.WebUtility]::UrlEncode([string]$_.Value))" }) -join "&"
$hmac = New-Object System.Security.Cryptography.HMACSHA512 (, [Text.Encoding]::UTF8.GetBytes($HashSecret))
$hash = ([BitConverter]::ToString($hmac.ComputeHash([Text.Encoding]::UTF8.GetBytes($data)))).Replace("-", "").ToLower()

$res = Invoke-RestMethod -Uri "$BaseUrl/api/payments/vnpay/ipn?$data&vnp_SecureHash=$hash"
Write-Host "Phản hồi IPN: RspCode=$($res.RspCode)  Message=$($res.Message)"

# ---- 5. Kiểm tra kết quả -----------------------------------------------------------------------------------
$after = (Invoke-RestMethod -Uri "$BaseUrl/api/orders/$($order.id)" -Headers $headers).data
if ($after.status -eq "PAID") {
    Write-Host "`nĐơn $($after.orderCode) đã chuyển sang PAID. Học viên đã được ghi danh; ví giảng viên được cộng 70%." -ForegroundColor Green
    Write-Host "Mở 'Khóa học của tôi' để xem khóa học vừa mở."
} else {
    Write-Host "`nĐơn vẫn ở trạng thái $($after.status). RspCode=$($res.RspCode) ($($res.Message))." -ForegroundColor Red
    if ($res.RspCode -eq "97") { Write-Host "Chữ ký sai: HashSecret của script khác với Vnpay:HashSecret mà app đang chạy (khởi động lại app sau khi đổi secret)." }
    if ($res.RspCode -eq "04") { Write-Host "Số tiền không khớp với đơn." }
}
