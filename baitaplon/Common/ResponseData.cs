using System.Text.Json.Serialization;

namespace baitaplon.Common;

/// <summary>JSON envelope every endpoint returns: { status, errorCode, message, timestamp, data }.</summary>
public class ResponseData<T>
{
    public int Status { get; set; }
    public string ErrorCode { get; set; }
    public string Message { get; set; }
    public string Timestamp { get; set; } = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss");
    public T Data { get; set; }
}

public static class ResponseData
{
    public static ResponseData<T> Success<T>(T data) =>
        new() { Status = 200, Message = "Success!", Data = data };

    public static ResponseData<object> Success() => Success<object>(null);

    public static ResponseData<object> Failed(int status, string errorCode, string message) =>
        new() { Status = status, ErrorCode = errorCode, Message = message };
}

public class PageResponse<T>
{
    public T Content { get; set; }
    public int PageNumber { get; set; }
    public int PageSize { get; set; }
    public long TotalElements { get; set; }

    public PageResponse() { }

    public PageResponse(T content, int pageNumber, int pageSize, long totalElements)
    {
        Content = content;
        PageNumber = pageNumber;
        PageSize = pageSize;
        TotalElements = totalElements;
    }
}
