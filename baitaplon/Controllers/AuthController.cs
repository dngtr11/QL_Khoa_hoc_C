using baitaplon.Common;
using baitaplon.Dtos;
using baitaplon.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace baitaplon.Controllers;

[ApiController]
[AllowAnonymous]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly UserService _users;
    public AuthController(UserService users) { _users = users; }

    [HttpPost("login")]
    public async Task<ResponseData<JwtResponse>> Login([FromBody] AuthRequest request) =>
        ResponseData.Success(await _users.LoginAsync(request));

    [HttpPost("register")]
    public async Task<ResponseData<JwtResponse>> Register([FromBody] RegisterRequest request) =>
        ResponseData.Success(await _users.RegisterAsync(request, "STUDENT"));

    [HttpPost("register-instructor")]
    public async Task<ResponseData<JwtResponse>> RegisterInstructor([FromBody] RegisterRequest request) =>
        ResponseData.Success(await _users.RegisterAsync(request, "INSTRUCTOR"));

    [HttpPost("forgot-password")]
    public async Task<ResponseData<object>> ForgotPassword([FromBody] ForgotPasswordRequest request)
    {
        await _users.ForgotPasswordAsync(request);
        return ResponseData.Success();
    }

    [HttpPost("reset-password")]
    public async Task<ResponseData<object>> ResetPassword([FromBody] ResetPasswordByTokenRequest request)
    {
        await _users.ResetPasswordByTokenAsync(request);
        return ResponseData.Success();
    }
}
