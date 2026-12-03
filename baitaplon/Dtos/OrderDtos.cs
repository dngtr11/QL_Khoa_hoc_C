using System.ComponentModel.DataAnnotations;

namespace baitaplon.Dtos;

public class CreateOrderRequest
{
    [Required(ErrorMessage = "courseIds is mandatory")]
    [MinLength(1, ErrorMessage = "courseIds is mandatory")]
    public List<long> CourseIds { get; set; }
}

public class OrderItemResponse
{
    public long Id { get; set; }
    public long CourseId { get; set; }
    public string CourseTitle { get; set; }
    public string CourseThumbnailUrl { get; set; }
    public decimal Price { get; set; }
}

public class OrderResponse
{
    public long Id { get; set; }
    public string OrderCode { get; set; }
    public string StudentId { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal? DiscountAmount { get; set; }
    public decimal FinalAmount { get; set; }
    public string Status { get; set; }
    public string PaymentMethod { get; set; }
    public DateTime? CreateDate { get; set; }
    public List<OrderItemResponse> Items { get; set; }
}

public class AdminOrderResponse : OrderResponse
{
    public string StudentName { get; set; }
    public string StudentEmail { get; set; }
    public string TransactionCode { get; set; }
    public string TransactionProvider { get; set; }
    public string TransactionStatus { get; set; }
    public DateTime? PaidAt { get; set; }
}
