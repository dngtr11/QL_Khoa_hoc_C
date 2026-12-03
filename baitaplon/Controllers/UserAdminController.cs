using baitaplon.Common;
using baitaplon.Dtos;
using baitaplon.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace baitaplon.Controllers;

[ApiController]
[Authorize(Roles = "ADMIN")]
[Route("api/admin/users")]
public class UserAdminController : ControllerBase
{
    private readonly UserAdminService _service;
    public UserAdminController(UserAdminService service) { _service = service; }

    [HttpGet]
    public async Task<ResponseData<PageResponse<List<AdminUserResponse>>>> Search(
        [FromQuery] string keyword, [FromQuery] string role,
        [FromQuery] int pageNumber = 1, [FromQuery] int pageSize = 10) =>
        ResponseData.Success(await _service.SearchAsync(keyword, role, pageNumber, pageSize));

    [HttpGet("{id}")]
    public async Task<ResponseData<AdminUserResponse>> GetById(string id) =>
        ResponseData.Success(await _service.FindByIdAsync(id));

    [HttpPost]
    public async Task<ResponseData<AdminUserResponse>> Create([FromBody] CreateUserRequest request) =>
        ResponseData.Success(await _service.CreateAsync(request));

    [HttpPut("{id}")]
    public async Task<ResponseData<AdminUserResponse>> Update(string id, [FromBody] UpdateUserRequest request) =>
        ResponseData.Success(await _service.UpdateAsync(id, request));

    /// <summary>Lists the related data a delete would soft-delete too, so the UI can warn first.</summary>
    [HttpGet("{id}/delete-impact")]
    public async Task<ResponseData<DeleteImpactResponse>> DeleteImpact(string id) =>
        ResponseData.Success(await _service.GetDeleteImpactAsync(id));

    /// <summary>Soft delete; when related data exists it is refused unless confirm=true.</summary>
    [HttpDelete("{id}")]
    public async Task<ResponseData<object>> Delete(string id, [FromQuery] bool confirm = false)
    {
        await _service.DeleteAsync(id, confirm);
        return ResponseData.Success();
    }

    [HttpPut("{id}/password")]
    public async Task<ResponseData<object>> ResetPassword(string id, [FromBody] ResetPasswordRequest request)
    {
        await _service.ResetPasswordAsync(id, request);
        return ResponseData.Success();
    }
}
