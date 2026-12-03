using baitaplon.Common;
using baitaplon.Data;
using baitaplon.Dtos;
using baitaplon.Entities;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Services;

public class CategoryService
{
    private readonly AppDbContext _db;
    private readonly SoftDeleteCascader _cascader;

    public CategoryService(AppDbContext db, SoftDeleteCascader cascader)
    {
        _db = db;
        _cascader = cascader;
    }

    public async Task<List<CategoryResponse>> FindAllAsync() =>
        (await _db.Categories.OrderBy(c => c.Id).ToListAsync()).Select(ToResponse).ToList();

    public async Task<CategoryResponse> FindByIdAsync(long id) => ToResponse(await GetOrThrowAsync(id));

    public async Task<CategoryResponse> CreateAsync(CategoryRequest request)
    {
        if (await _db.Categories.AnyAsync(c => c.Slug == request.Slug))
            throw new BusinessException(ErrorCode.DATA_ALREADY_EXISTS);
        if (request.ParentId != null) await GetOrThrowAsync(request.ParentId.Value);

        var category = new CategoryEntity
        {
            Name = request.Name,
            Slug = request.Slug,
            Description = request.Description,
            ParentId = request.ParentId,
        };
        _db.Categories.Add(category);
        await _db.SaveChangesAsync();
        return ToResponse(category);
    }

    public async Task<CategoryResponse> UpdateAsync(long id, CategoryRequest request)
    {
        var category = await GetOrThrowAsync(id);
        if (await _db.Categories.AnyAsync(c => c.Slug == request.Slug && c.Id != id))
            throw new BusinessException(ErrorCode.DATA_ALREADY_EXISTS);
        if (request.ParentId != null) await GetOrThrowAsync(request.ParentId.Value);

        category.Name = request.Name;
        category.Slug = request.Slug;
        category.Description = request.Description;
        category.ParentId = request.ParentId;
        await _db.SaveChangesAsync();
        return ToResponse(category);
    }

    public async Task<DeleteImpactResponse> GetDeleteImpactAsync(long id) =>
        _cascader.ToImpact(await _cascader.PlanForCategoryAsync(await GetOrThrowAsync(id)));

    public async Task DeleteAsync(long id, bool confirmed)
    {
        await using var tx = await _db.Database.BeginTransactionAsync();
        var plan = await _cascader.PlanForCategoryAsync(await GetOrThrowAsync(id));
        _cascader.AssertConfirmed(plan, confirmed);
        await _cascader.ExecuteAsync(plan);
        await tx.CommitAsync();
    }

    private async Task<CategoryEntity> GetOrThrowAsync(long id) =>
        await _db.Categories.FirstOrDefaultAsync(c => c.Id == id) ?? throw new BusinessException(ErrorCode.CATEGORY_NOT_FOUND);

    private static CategoryResponse ToResponse(CategoryEntity c) => new()
    {
        Id = c.Id,
        Name = c.Name,
        Slug = c.Slug,
        Description = c.Description,
        ParentId = c.ParentId,
        CreateDate = c.CreateDate,
        ModifiedDate = c.ModifiedDate,
    };
}
