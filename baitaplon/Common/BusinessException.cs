namespace baitaplon.Common;

/// <summary>Maps to HTTP 406 + ResponseData (same as the Java GlobalExceptionHandler).</summary>
public class BusinessException : Exception
{
    public ErrorCode ErrorCode { get; }
    public string DetailMessage { get; }

    public BusinessException(ErrorCode errorCode, string detailMessage = null) : base(errorCode.Message)
    {
        ErrorCode = errorCode;
        DetailMessage = detailMessage;
    }
}
