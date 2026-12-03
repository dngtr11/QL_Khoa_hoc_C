using System.Net;
using baitaplon.Common;
using baitaplon.Data;
using baitaplon.Dtos;
using baitaplon.Entities;
using baitaplon.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Services;

/// <summary>Login, registration, own profile and password reset (Java UserServiceImpl + AuthService).</summary>
public class UserService
{
    private const int ResetTokenValidMinutes = 30;

    private readonly AppDbContext _db;
    private readonly ICurrentUser _currentUser;
    private readonly JwtService _jwt;
    private readonly MailService _mail;
    private readonly IConfiguration _config;
    private readonly ILogger<UserService> _log;

    public UserService(AppDbContext db, ICurrentUser currentUser, JwtService jwt, MailService mail, IConfiguration config, ILogger<UserService> log)
    {
        _log = log;
        _db = db;
        _currentUser = currentUser;
        _jwt = jwt;
        _mail = mail;
        _config = config;
    }

    // ------------------------------------------------------------------ auth
    public async Task<JwtResponse> LoginAsync(AuthRequest request)
    {
        var login = request.Email.Trim().ToLowerInvariant();
        var user = await FindByLoginAsync(login);
        if (user == null)
        {
            _log.LogWarning("Login failed: unknown account {Login}", login);
            throw new HttpStatusException(404, "Account not found");
        }
        if (!BCrypt.Net.BCrypt.Verify(request.Password, user.Password))
        {
            _log.LogWarning("Login failed: wrong password for {Username}", user.Username);
            throw new HttpStatusException(401, "Password mismatch");
        }
        _log.LogInformation("User {Username} logged in", user.Username);

        return new JwtResponse
        {
            Id = user.Id,
            Token = _jwt.GenerateToken(user),
            Username = user.Username,
            FullName = user.FullName,
            Roles = (await RoleNamesAsync(user.Id)).Select(r => new GrantedAuthorityDto { Authority = r }).ToList(),
        };
    }

    /// <summary>Username first (new accounts use email as username), else the email only when it belongs to exactly one account.</summary>
    private async Task<UserEntity> FindByLoginAsync(string login)
    {
        login = login.Trim();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Username == login);
        if (user != null) return user;
        var byEmail = await _db.Users.Where(u => u.Email == login).Take(2).ToListAsync();
        return byEmail.Count == 1 ? byEmail[0] : null;
    }

    public async Task<JwtResponse> RegisterAsync(RegisterRequest request, string role)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        // Email is the only login identifier for public registration; the role is decided by the endpoint.
        await RegistrationUserAsync(email, email, request.Password, request.FullName, role);
        return await LoginAsync(new AuthRequest { Email = email, Password = request.Password });
    }

    private async Task RegistrationUserAsync(string username, string email, string password, string fullName, string roleName)
    {
        if (await _db.Users.AnyAsync(u => u.Username == username))
            throw new BusinessException(ErrorCode.USERNAME_ALREADY_EXITS);
        if (await _db.Users.AnyAsync(u => u.Email == email))
            throw new BusinessException(ErrorCode.EMAIL_ALREADY_EXISTS);
        var role = await _db.Roles.FirstOrDefaultAsync(r => r.RoleName == roleName)
                   ?? throw new BusinessException(ErrorCode.ROLE_NOT_EXISTS);

        try
        {
            await using var tx = await _db.Database.BeginTransactionAsync();
            var user = new UserEntity
            {
                Username = username,
                Email = email,
                FullName = fullName,
                Password = BCrypt.Net.BCrypt.HashPassword(password),
            };
            _db.Users.Add(user);
            _db.UserRoles.Add(new UserRoleEntity { UserId = user.Id, RoleId = role.Id });
            await _db.SaveChangesAsync();
            await tx.CommitAsync();
            _log.LogInformation("User registered: {Username} as {Role}", username, roleName);
        }
        catch (DbUpdateException e)
        {
            _log.LogError(e, "Registration failed for {Username}", username);
            throw new BusinessException(ErrorCode.EXCEPTION, e.InnerException?.Message ?? e.Message);
        }
    }

    // --------------------------------------------------------------- profile
    public async Task<ProfileResponse> GetMyProfileAsync() => await ToProfileAsync(await CurrentUserAsync());

    public async Task<ProfileResponse> UpdateMyProfileAsync(UpdateProfileRequest request)
    {
        var user = await CurrentUserAsync();
        if (IsEmailChanged(user.Email, request.Email)
            && await _db.Users.AnyAsync(u => u.Email == request.Email && u.Id != user.Id))
            throw new BusinessException(ErrorCode.EMAIL_ALREADY_EXISTS);

        user.Email = request.Email;
        user.FullName = request.FullName;
        await _db.SaveChangesAsync();
        return await ToProfileAsync(user);
    }

    public async Task ChangeMyPasswordAsync(ChangePasswordRequest request)
    {
        var user = await CurrentUserAsync();
        if (!BCrypt.Net.BCrypt.Verify(request.CurrentPassword, user.Password))
            throw new BusinessException(ErrorCode.INVALID_CURRENT_PASSWORD);
        user.Password = BCrypt.Net.BCrypt.HashPassword(request.NewPassword);
        await _db.SaveChangesAsync();
    }

    // -------------------------------------------------------- password reset
    /// <summary>Deliberately silent when the email is unknown, so attackers cannot probe for accounts.</summary>
    public async Task ForgotPasswordAsync(ForgotPasswordRequest request)
    {
        var email = request.Email.Trim();
        var users = await _db.Users.Where(u => u.Email == email).ToListAsync();
        // Legacy data may have several accounts on one email: one link per account, naming the username.
        foreach (var user in users) await SendResetLinkAsync(user, users.Count > 1);
    }

    private async Task SendResetLinkAsync(UserEntity user, bool sharedEmail)
    {
        // Only the newest link stays valid.
        var active = await _db.PasswordResetTokens.Where(t => t.UserId == user.Id && !t.Used).ToListAsync();
        active.ForEach(t => t.Used = true);

        var token = Guid.NewGuid().ToString();
        _db.PasswordResetTokens.Add(new PasswordResetTokenEntity
        {
            UserId = user.Id,
            Token = token,
            ExpiresAt = DateTime.Now.AddMinutes(ResetTokenValidMinutes),
            Used = false,
        });
        await _db.SaveChangesAsync();

        var frontend = (_config["App:FrontendUrl"] ?? "").TrimEnd('/');
        var link = frontend + "/app/reset-password?token=" + WebUtility.UrlEncode(token);
        var displayName = sharedEmail ? $"{user.FullName} (tài khoản: {user.Username})" : user.FullName;
        await _mail.SendPasswordResetEmailAsync(user.Email, displayName, link);
    }

    public async Task ResetPasswordByTokenAsync(ResetPasswordByTokenRequest request)
    {
        var resetToken = await _db.PasswordResetTokens.FirstOrDefaultAsync(t => t.Token == request.Token)
                         ?? throw new BusinessException(ErrorCode.INVALID_RESET_TOKEN);
        if (resetToken.Used || resetToken.ExpiresAt < DateTime.Now)
            throw new BusinessException(ErrorCode.INVALID_RESET_TOKEN);

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == resetToken.UserId)
                   ?? throw new BusinessException(ErrorCode.USER_NOT_FOUND);

        user.Password = BCrypt.Net.BCrypt.HashPassword(request.NewPassword);
        resetToken.Used = true;
        await _db.SaveChangesAsync();
    }

    // --------------------------------------------------------------- helpers
    /// <summary>Keeping the current email must never be rejected, even if legacy data has another account on it.</summary>
    private static bool IsEmailChanged(string current, string requested) =>
        !string.Equals((current ?? "").Trim(), (requested ?? "").Trim(), StringComparison.OrdinalIgnoreCase);

    private async Task<UserEntity> CurrentUserAsync()
    {
        var id = _currentUser.UserId;
        return await _db.Users.FirstOrDefaultAsync(u => u.Id == id) ?? throw new BusinessException(ErrorCode.DATA_NOT_EXITS);
    }

    private Task<List<string>> RoleNamesAsync(string userId) =>
        (from ur in _db.UserRoles
         join r in _db.Roles on ur.RoleId equals r.Id
         where ur.UserId == userId
         select r.RoleName).ToListAsync();

    private async Task<ProfileResponse> ToProfileAsync(UserEntity user) => new()
    {
        Id = user.Id,
        Username = user.Username,
        Email = user.Email,
        FullName = user.FullName,
        Roles = await RoleNamesAsync(user.Id),
    };
}
