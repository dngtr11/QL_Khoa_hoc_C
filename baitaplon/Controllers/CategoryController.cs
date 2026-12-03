using baitaplon.Common;
using baitaplon.Dtos;
using baitaplon.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace baitaplon.Controllers;

[ApiController]
[Route("api/categories")]
public class CategoryController : ControllerBase
{
    private readonly CategoryService _service;
    public CategoryController(CategoryService service) { _service = service; }

    // Reads are public; writes need ADMIN.
    [HttpGet, AllowAnonymous]
    public async Task<ResponseData<List<CategoryResponse>>> GetAll() =>
        ResponseData.Success(await _service.FindAllAsync());

    [HttpGet("{id:long}"), AllowAnonymous]
    public async Task<ResponseData<CategoryResponse>> GetById(long id) =>
        ResponseData.Success(await _service.FindByIdAsync(id));

    [HttpPost, Authorize(Roles = "ADMIN")]
    public async Task<ResponseData<CategoryResponse>> Create([FromBody] CategoryRequest request) =>
        ResponseData.Success(await _service.CreateAsync(request));

    [HttpPut("{id:long}"), Authorize(Roles = "ADMIN")]
    public async Task<ResponseData<CategoryResponse>> Update(long id, [FromBody] CategoryRequest request) =>
        ResponseData.Success(await _service.UpdateAsync(id, request));

    /// <summary>Lists the related data a delete would soft-delete too, so the UI can warn first.</summary>
    [HttpGet("{id:long}/delete-impact"), Authorize(Roles = "ADMIN")]
    public async Task<ResponseData<DeleteImpactResponse>> DeleteImpact(long id) =>
        ResponseData.Success(await _service.GetDeleteImpactAsync(id));

    /// <summary>Soft delete; when related data exists it is refused unless confirm=true.</summary>
    [HttpDelete("{id:long}"), Authorize(Roles = "ADMIN")]
    public async Task<ResponseData<object>> Delete(long id, [FromQuery] bool confirm = false)
    {
        await _service.DeleteAsync(id, confirm);
        return ResponseData.Success();
    }
}
