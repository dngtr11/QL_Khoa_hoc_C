using baitaplon.Common;
using baitaplon.Data;
using baitaplon.Dtos;
using baitaplon.Entities;
using baitaplon.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Services;

/// <summary>Admin user management (Java UserAdminServiceImpl).</summary>
public class UserAdminService
{
    private const string RoleAdmin = "ADMIN";

    private readonly AppDbContext _db;
    private readonly ICurrentUser _currentUser;
    private readonly SoftDeleteCascader _cascader;

    private readonly ILogger<UserAdminService> _log;

    public UserAdminService(AppDbContext db, ICurrentUser currentUser, SoftDeleteCascader cascader, ILogger<UserAdminService> log)
    {
        _log = log;
        _db = db;
        _currentUser = currentUser;
        _cascader = cascader;
    }

    public async Task<PageResponse<List<AdminUserResponse>>> SearchAsync(string keyword, string role, int pageNumber, int pageSize)
    {
        var query = _db.Users.AsQueryable();
        if (!string.IsNullOrWhiteSpace(keyword))
            query = query.Where(u => u.Username.Contains(keyword) || u.FullName.Contains(keyword) || u.Email.Contains(keyword));

        var users = await query.OrderBy(u => u.Username).ToListAsync();
        var rolesByUser = await RolesByUserAsync();
        var all = users.Select(u => ToResponse(u, rolesByUser.GetValueOrDefault(u.Id) ?? new List<string>())).ToList();
        if (!string.IsNullOrWhiteSpace(role)) all = all.Where(r => r.Roles.Contains(role)).ToList();

        // 1-based page number, same in-memory slicing as Java.
        var page = Math.Max(pageNumber - 1, 0);
        var content = all.Skip(page * pageSize).Take(pageSize).ToList();
        return new PageResponse<List<AdminUserResponse>>(content, pageNumber, pageSize, all.Count);
    }

    public async Task<AdminUserResponse> FindByIdAsync(string id) => await ToResponseAsync(await GetUserOrThrowAsync(id));

    public async Task<AdminUserResponse> CreateAsync(CreateUserRequest request)
    {
        if (await _db.Users.AnyAsync(u => u.Username == request.Username))
            throw new BusinessException(ErrorCode.USERNAME_ALREADY_EXITS);
        if (await _db.Users.AnyAsync(u => u.Email == request.Email))
            throw new BusinessException(ErrorCode.EMAIL_ALREADY_EXISTS);
        var role = await _db.Roles.FirstOrDefaultAsync(r => r.RoleName == request.Role)
                   ?? throw new BusinessException(ErrorCode.ROLE_NOT_EXISTS);

        var user = new UserEntity
        {
            Username = request.Username,
            Email = request.Email,
            FullName = request.FullName,
            Password = BCrypt.Net.BCrypt.HashPassword(request.Password),
        };
        try
        {
            await using var tx = await _db.Database.BeginTransactionAsync();
            _db.Users.Add(user);
            _db.UserRoles.Add(new UserRoleEntity { UserId = user.Id, RoleId = role.Id });
            await _db.SaveChangesAsync();
            await tx.CommitAsync();
            _log.LogInformation("Admin {AdminId} created user {Username} with role {Role}", _currentUser.UserId, user.Username, request.Role);
        }
        catch (DbUpdateException e)
        {
            _log.LogError(e, "Admin user creation failed for {Username}", request.Username);
            throw new BusinessException(ErrorCode.EXCEPTION, e.InnerException?.Message ?? e.Message);
        }
        return await ToResponseAsync(user);
    }

    public async Task<AdminUserResponse> UpdateAsync(string id, UpdateUserRequest request)
    {
        var user = await GetUserOrThrowAsync(id);
        if (IsEmailChanged(user.Email, request.Email)
            && await _db.Users.AnyAsync(u => u.Email == request.Email && u.Id != id))
            throw new BusinessException(ErrorCode.EMAIL_ALREADY_EXISTS);

        await using var tx = await _db.Database.BeginTransactionAsync();
        user.FullName = request.FullName;
        user.Email = request.Email;

        var currentRoles = await _db.UserRoles.Where(ur => ur.UserId == id).ToListAsync();
        var currentNames = await RoleNamesAsync(id);
        if (!currentNames.Contains(request.Role))
        {
            var newRole = await _db.Roles.FirstOrDefaultAsync(r => r.RoleName == request.Role)
                          ?? throw new BusinessException(ErrorCode.ROLE_NOT_EXISTS);
            _db.UserRoles.RemoveRange(currentRoles);
            _db.UserRoles.Add(new UserRoleEntity { UserId = id, RoleId = newRole.Id });
        }
        await _db.SaveChangesAsync();
        await tx.CommitAsync();
        return await ToResponseAsync(user);
    }

    public async Task<DeleteImpactResponse> GetDeleteImpactAsync(string id) =>
        _cascader.ToImpact(await _cascader.PlanForUserAsync(await GetUserOrThrowAsync(id)));

    public async Task DeleteAsync(string id, bool confirmed)
    {
        var user = await GetUserOrThrowAsync(id);
        if (id == _currentUser.UserId) throw new BusinessException(ErrorCode.CANNOT_DELETE_SELF);

        if ((await RoleNamesAsync(id)).Contains(RoleAdmin) && await CountAdminsAsync() <= 1)
            throw new BusinessException(ErrorCode.CANNOT_DELETE_LAST_ADMIN);

        await using var tx = await _db.Database.BeginTransactionAsync();
        var plan = await _cascader.PlanForUserAsync(user);
        _cascader.AssertConfirmed(plan, confirmed);
        await _cascader.ExecuteAsync(plan);
        await tx.CommitAsync();
        _log.LogWarning("Admin {AdminId} deleted user {Username} (soft delete)", _currentUser.UserId, user.Username);
    }

    public async Task ResetPasswordAsync(string id, ResetPasswordRequest request)
    {
        var user = await GetUserOrThrowAsync(id);
        user.Password = BCrypt.Net.BCrypt.HashPassword(request.NewPassword);
        await _db.SaveChangesAsync();
        _log.LogWarning("Admin {AdminId} reset the password of {Username}", _currentUser.UserId, user.Username);
    }

    // --------------------------------------------------------------- helpers
    private async Task<long> CountAdminsAsync()
    {
        var roleId = await _db.Roles.Where(r => r.RoleName == RoleAdmin).Select(r => r.Id).FirstOrDefaultAsync();
        if (roleId == null) return 0;
        return await _db.UserRoles.Where(ur => ur.RoleId == roleId).Select(ur => ur.UserId).Distinct().CountAsync();
    }

    private static bool IsEmailChanged(string current, string requested) =>
        !string.Equals((current ?? "").Trim(), (requested ?? "").Trim(), StringComparison.OrdinalIgnoreCase);

    private async Task<UserEntity> GetUserOrThrowAsync(string id) =>
        await _db.Users.FirstOrDefaultAsync(u => u.Id == id) ?? throw new BusinessException(ErrorCode.USER_NOT_FOUND);

    private Task<List<string>> RoleNamesAsync(string userId) =>
        (from ur in _db.UserRoles
         join r in _db.Roles on ur.RoleId equals r.Id
         where ur.UserId == userId
         select r.RoleName).ToListAsync();

    /// <summary>One query for every user's roles (avoids an N+1 in the list).</summary>
    private async Task<Dictionary<string, List<string>>> RolesByUserAsync()
    {
        var pairs = await (from ur in _db.UserRoles
                           join r in _db.Roles on ur.RoleId equals r.Id
                           select new { ur.UserId, r.RoleName }).ToListAsync();
        return pairs.GroupBy(p => p.UserId).ToDictionary(g => g.Key, g => g.Select(p => p.RoleName).ToList());
    }

    private static AdminUserResponse ToResponse(UserEntity u, List<string> roles) => new()
    {
        Id = u.Id,
        Username = u.Username,
        Email = u.Email,
        FullName = u.FullName,
        Roles = roles,
    };

    private async Task<AdminUserResponse> ToResponseAsync(UserEntity u) => ToResponse(u, await RoleNamesAsync(u.Id));
}
