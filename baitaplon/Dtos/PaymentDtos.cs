using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace baitaplon.Dtos;

public class VnpayPaymentUrlResponse
{
    public string PaymentUrl { get; set; }
}

/// <summary>VNPay expects exactly {"RspCode": "...", "Message": "..."} - not the ResponseData envelope.</summary>
public class VnpayIpnResponse
{
    [JsonPropertyName("RspCode")] public string RspCode { get; set; }
    [JsonPropertyName("Message")] public string Message { get; set; }
}

public class CreateWithdrawalRequest
{
    [Required(ErrorMessage = "amount is mandatory")]
    [Range(typeof(decimal), "500000", "79228162514264337593543950335", ErrorMessage = "amount must be at least 500,000")]
    public decimal? Amount { get; set; }

    [Required(ErrorMessage = "bankName is mandatory")]
    public string BankName { get; set; }

    [Required(ErrorMessage = "bankAccountNumber is mandatory")]
    public string BankAccountNumber { get; set; }

    [Required(ErrorMessage = "bankAccountHolder is mandatory")]
    public string BankAccountHolder { get; set; }
}

public class ProcessWithdrawalRequest
{
    /// <summary>APPROVE | REJECT</summary>
    [Required(ErrorMessage = "action is mandatory")]
    public string Action { get; set; }
    public string Reason { get; set; }
}

public class WalletResponse
{
    public decimal Balance { get; set; }
    public decimal FrozenBalance { get; set; }
}

public class WithdrawalResponse
{
    public long Id { get; set; }
    public string InstructorId { get; set; }
    public string InstructorName { get; set; }
    public decimal Amount { get; set; }
    public string BankName { get; set; }
    public string BankAccountNumber { get; set; }
    public string BankAccountHolder { get; set; }
    public string Status { get; set; }
    public string Reason { get; set; }
    public string ProcessedBy { get; set; }
    public DateTime? ProcessedAt { get; set; }
    public DateTime? CreateDate { get; set; }
}
