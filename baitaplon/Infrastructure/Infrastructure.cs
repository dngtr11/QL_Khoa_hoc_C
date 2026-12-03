using System.Security.Claims;
using System.Text;
using baitaplon.Common;
using baitaplon.Entities;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace baitaplon.Infrastructure;

/// <summary>Replaces Java SecurityContextUtils.</summary>
public interface ICurrentUser
{
    string UserId { get; }
    string Username { get; }
    bool IsAuthenticated { get; }
    bool HasRole(string role);
}

public class CurrentUser : ICurrentUser
{
    private readonly IHttpContextAccessor _accessor;
    public CurrentUser(IHttpContextAccessor accessor) { _accessor = accessor; }

    private ClaimsPrincipal Principal => _accessor.HttpContext?.User;
    public bool IsAuthenticated => Principal?.Identity?.IsAuthenticated == true;
    public string UserId => IsAuthenticated ? Principal.FindFirstValue(JwtRegisteredClaimNames.Sub) : null;
    public string Username => IsAuthenticated ? Principal.FindFirstValue("username") : "";
    public bool HasRole(string role) => Principal?.IsInRole(role) == true;
}

public class JwtOptions
{
    public string Secret { get; set; }
    public int ExpireMinutes { get; set; } = 150;

    public SymmetricSecurityKey Key => new(Encoding.UTF8.GetBytes(Secret));
}

/// <summary>Issues the login token. Roles are NOT put in the token: they are reloaded from the DB on every
/// request (see Program.cs OnTokenValidated), same as the Java JwtAuthenticationFilter.</summary>
public class JwtService
{
    private readonly JwtOptions _options;
    public JwtService(Microsoft.Extensions.Options.IOptions<JwtOptions> options) { _options = options.Value; }

    public string GenerateToken(UserEntity user)
    {
        var descriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(new[]
            {
                new Claim(JwtRegisteredClaimNames.Sub, user.Id),
                new Claim("username", user.Username),
            }),
            Expires = DateTime.UtcNow.AddMinutes(_options.ExpireMinutes),
            SigningCredentials = new SigningCredentials(_options.Key, SecurityAlgorithms.HmacSha256),
        };
        return new JsonWebTokenHandler().CreateToken(descriptor);
    }
}

/// <summary>Anything that must map to a specific HTTP status (e.g. 401 bad password, 404 unknown account).</summary>
public class HttpStatusException : Exception
{
    public int Status { get; }
    public HttpStatusException(int status, string message) : base(message) { Status = status; }
}

/// <summary>Java GlobalExceptionHandler: every error is returned as the ResponseData envelope.</summary>
public class ExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionMiddleware> _log;

    public ExceptionMiddleware(RequestDelegate next, ILogger<ExceptionMiddleware> log) { _next = next; _log = log; }

    public async Task Invoke(HttpContext ctx)
    {
        try { await _next(ctx); }
        catch (BusinessException e) when (IsApi(ctx))
        {
            var msg = string.IsNullOrEmpty(e.DetailMessage) ? e.Message : e.Message + " " + e.DetailMessage;
            await Write(ctx, 406, e.ErrorCode.Code, msg);
        }
        catch (HttpStatusException e) when (IsApi(ctx)) { await Write(ctx, e.Status, null, e.Message); }
        catch (Exception e) when (IsApi(ctx) && !ctx.Response.HasStarted)
        {
            _log.LogError(e, "Unhandled exception");
            await Write(ctx, 500, ErrorCode.EXCEPTION.Code, e.Message);
        }
    }

    private static bool IsApi(HttpContext ctx) => ctx.Request.Path.StartsWithSegments("/api");

    private static Task Write(HttpContext ctx, int status, string code, string message)
    {
        ctx.Response.Clear();
        ctx.Response.StatusCode = status;
        return ctx.Response.WriteAsJsonAsync(ResponseData.Failed(status, code, message));
    }
}

/// <summary>Java @Valid + MethodArgumentNotValidException: 400, errorCode 03, message "[msg1, msg2]".</summary>
public class ValidationFilter : IActionFilter
{
    public void OnActionExecuting(ActionExecutingContext context)
    {
        if (context.ModelState.IsValid) return;
        if (!context.Controller.GetType().IsDefined(typeof(ApiControllerAttribute), true)) return;
        var errors = context.ModelState.Values
            .SelectMany(v => v.Errors)
            .Select(e => string.IsNullOrEmpty(e.ErrorMessage) ? "Input invalid" : e.ErrorMessage);
        var body = ResponseData.Failed(400, ErrorCode.INPUT_INVALID.Code, "[" + string.Join(", ", errors) + "]");
        context.Result = new ObjectResult(body) { StatusCode = 400 };
    }

    public void OnActionExecuted(ActionExecutedContext context) { }
}
