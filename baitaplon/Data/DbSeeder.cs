using baitaplon.Entities;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Data;

/// <summary>Applies EF migrations and seeds the three roles the app expects. Dev also gets an admin account.</summary>
public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext db, IConfiguration config)
    {
        await db.Database.MigrateAsync(); // applies Migrations/; creates the DB on first run

        foreach (var name in new[] { "ADMIN", "INSTRUCTOR", "STUDENT" })
            if (!await db.Roles.AnyAsync(r => r.RoleName == name))
                db.Roles.Add(new RoleEntity { RoleName = name });
        await db.SaveChangesAsync();

        // First admin: only created when Seed:AdminEmail + Seed:AdminPassword are configured (user-secrets / env vars).
        var email = config["Seed:AdminEmail"]?.Trim().ToLowerInvariant();
        var password = config["Seed:AdminPassword"];
        if (!string.IsNullOrEmpty(email) && !string.IsNullOrEmpty(password) && !await db.Users.AnyAsync(u => u.Username == email))
        {
            var user = new UserEntity
            {
                Username = email,
                Email = email,
                FullName = config["Seed:AdminFullName"] ?? "Administrator",
                Password = BCrypt.Net.BCrypt.HashPassword(password),
            };
            db.Users.Add(user);
            var adminRole = await db.Roles.FirstAsync(r => r.RoleName == "ADMIN");
            db.UserRoles.Add(new UserRoleEntity { UserId = user.Id, RoleId = adminRole.Id });
            await db.SaveChangesAsync();
        }
    }
}
