using System.Security.Claims;
using baitaplon.Data;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Infrastructure;

/// <summary>Cookie authentication used by the MVC pages (the REST API keeps using JWT bearer).</summary>
public static class AuthCookie
{
    public const string Scheme = CookieAuthenticationDefaults.AuthenticationScheme;

    /// <summary>Same claim names as the JWT principal, so ICurrentUser works for both.</summary>
    public static ClaimsPrincipal BuildPrincipal(string id, string username, string fullName, IEnumerable<string> roles)
    {
        var claims = new List<Claim>
        {
            new("sub", id),
            new("username", username ?? ""),
            new("fullName", fullName ?? ""),
        };
        claims.AddRange(roles.Select(r => new Claim(ClaimTypes.Role, r)));
        return new ClaimsPrincipal(new ClaimsIdentity(claims, Scheme, "username", ClaimTypes.Role));
    }

    /// <summary>Runs on every request: the cookie is only an identity hint, roles always come from the database
    /// (a deleted user is signed out, a role change applies immediately) - same rule as the JWT pipeline.</summary>
    public static async Task ValidateAsync(CookieValidatePrincipalContext ctx)
    {
        var userId = ctx.Principal?.FindFirstValue("sub");
        var db = ctx.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
        var user = userId == null ? null
            : await db.Users.Where(u => u.Id == userId).Select(u => new { u.Id, u.Username, u.FullName }).FirstOrDefaultAsync();
        if (user == null)
        {
            ctx.RejectPrincipal();
            await ctx.HttpContext.SignOutAsync(Scheme);
            return;
        }

        var roles = await (from ur in db.UserRoles
                           join r in db.Roles on ur.RoleId equals r.Id
                           where ur.UserId == user.Id
                           select r.RoleName).ToListAsync();
        ctx.ReplacePrincipal(BuildPrincipal(user.Id, user.Username, user.FullName, roles));
    }
}
