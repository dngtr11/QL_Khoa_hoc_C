using baitaplon.Common;
using baitaplon.Dtos;
using baitaplon.Services;
using Microsoft.AspNetCore.Mvc;

namespace baitaplon.Controllers;

[ApiController]
[Route("api/users")]
public class UserController : ControllerBase
{
    private readonly UserService _users;
    public UserController(UserService users) { _users = users; }

    [HttpGet("me")]
    public async Task<ResponseData<ProfileResponse>> GetMyProfile() =>
        ResponseData.Success(await _users.GetMyProfileAsync());

    [HttpPut("me")]
    public async Task<ResponseData<ProfileResponse>> UpdateMyProfile([FromBody] UpdateProfileRequest request) =>
        ResponseData.Success(await _users.UpdateMyProfileAsync(request));

    [HttpPut("me/password")]
    public async Task<ResponseData<object>> ChangeMyPassword([FromBody] ChangePasswordRequest request)
    {
        await _users.ChangeMyPasswordAsync(request);
        return ResponseData.Success();
    }
}
