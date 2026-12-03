using baitaplon.Data;
using baitaplon.Entities;
using baitaplon.Infrastructure;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using System.Security.Claims;
using System.Reflection;
using baitaplon.Services;
using Serilog;

var builder = WebApplication.CreateBuilder(args);

// Logging: console + daily rolling file (logs/app-YYYYMMDD.log, 14 days). Levels come from the "Serilog" config section.
builder.Host.UseSerilog((ctx, services, cfg) => cfg
    .ReadFrom.Configuration(ctx.Configuration)
    .Enrich.FromLogContext());

builder.Services.AddControllersWithViews(o => o.Filters.Add<ValidationFilter>())
    .ConfigureApiBehaviorOptions(o => o.SuppressModelStateInvalidFilter = true); // ValidationFilter formats the 400 body

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new Microsoft.OpenApi.OpenApiInfo { Title = "Course Management API", Version = "v1" });
    // "Authorize" button: paste the token returned by POST /api/auth/login.
    c.AddSecurityDefinition("Bearer", new Microsoft.OpenApi.OpenApiSecurityScheme
    {
        Type = Microsoft.OpenApi.SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        Description = "JWT from /api/auth/login",
    });
    c.AddSecurityRequirement(doc => new Microsoft.OpenApi.OpenApiSecurityRequirement
    {
        [new Microsoft.OpenApi.OpenApiSecuritySchemeReference("Bearer", doc)] = new List<string>(),
    });
});

builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUser, CurrentUser>();
builder.Services.AddDbContext<AppDbContext>(o =>
    o.UseSqlServer(builder.Configuration.GetConnectionString("Default"))
     // Soft-delete query filters sit on both ends of every relationship by design; the warning is expected.
     .ConfigureWarnings(w => w.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.CoreEventId.PossibleIncorrectRequiredNavigationWithQueryFilterInteractionWarning)));

// ---- JWT -------------------------------------------------------------------
builder.Services.Configure<JwtOptions>(builder.Configuration.GetSection("Jwt"));
builder.Services.AddSingleton<JwtService>();
var jwt = builder.Configuration.GetSection("Jwt").Get<JwtOptions>();
// No secret is stored in the repo: set it with `dotnet user-secrets set Jwt:Secret <32+ chars>` or the Jwt__Secret env var.
if (string.IsNullOrWhiteSpace(jwt?.Secret) || jwt.Secret.Length < 32)
    throw new InvalidOperationException("Jwt:Secret is missing or shorter than 32 characters. See README (Configuration).");
// /api/** authenticates with the JWT bearer token (React app, Swagger, tests); every other URL (MVC pages) with the
// auth cookie. Because the API never reads the cookie, browser-sent cookies cannot be abused for CSRF against it.
builder.Services.AddAuthentication("Smart")
    .AddPolicyScheme("Smart", "JWT for /api, cookie elsewhere", o =>
        o.ForwardDefaultSelector = ctx => ctx.Request.Path.StartsWithSegments("/api")
            ? JwtBearerDefaults.AuthenticationScheme
            : AuthCookie.Scheme)
    .AddJwtBearer(o =>
    {
        o.MapInboundClaims = false;
        o.TokenValidationParameters = new TokenValidationParameters
        {
            IssuerSigningKey = jwt.Key,
            ValidateIssuer = false,
            ValidateAudience = false,
            NameClaimType = "username",
            RoleClaimType = ClaimTypes.Role,
            ClockSkew = TimeSpan.Zero,
        };
        o.Events = new JwtBearerEvents
        {
            // Roles are read from the DB on every request (deleted user => unauthenticated, role change => immediate).
            OnTokenValidated = async ctx =>
            {
                var db = ctx.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
                var userId = ctx.Principal.FindFirstValue("sub");
                var roles = await (from ur in db.UserRoles
                                   join r in db.Roles on ur.RoleId equals r.Id
                                   where ur.UserId == userId
                                   select r.RoleName).ToListAsync();
                if (!await db.Users.AnyAsync(u => u.Id == userId)) { ctx.Fail("User not found"); return; }
                ((ClaimsIdentity)ctx.Principal.Identity).AddClaims(roles.Select(r => new Claim(ClaimTypes.Role, r)));
            },
        };
    })
    .AddCookie(AuthCookie.Scheme, o =>
    {
        o.LoginPath = "/Account/Login";
        o.AccessDeniedPath = "/Account/AccessDenied";
        o.Cookie.Name = "cm.auth";
        o.Cookie.HttpOnly = true;
        o.Cookie.SameSite = SameSiteMode.Lax;
        o.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest; // set Always behind HTTPS in production
        o.ExpireTimeSpan = TimeSpan.FromHours(8);
        o.SlidingExpiration = true;
        o.Events.OnValidatePrincipal = AuthCookie.ValidateAsync;
    });
// Everything needs a login unless the action says [AllowAnonymous] (Java SecurityConfig PUBLIC_ENDPOINTS).
builder.Services.AddAuthorizationBuilder()
    .SetFallbackPolicy(new Microsoft.AspNetCore.Authorization.AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());

// ---- application services: every class in baitaplon.Services is registered as scoped -------------
foreach (var type in Assembly.GetExecutingAssembly().GetTypes()
             .Where(t => t.IsClass && !t.IsAbstract && !t.IsNested && t.IsPublic && t.Namespace == typeof(CourseOwnershipChecker).Namespace))
    builder.Services.AddScoped(type);

var app = builder.Build();

app.UseSerilogRequestLogging(); // one line per HTTP request (method, path, status, ms)
// MVC pages: unhandled errors -> friendly error page (Development keeps the developer exception page).
// /api/** errors are turned into the JSON envelope by ExceptionMiddleware, which sits inside this handler.
if (!app.Environment.IsDevelopment()) app.UseExceptionHandler("/Home/Error");
app.UseMiddleware<ExceptionMiddleware>();
// 404/403 pages for MVC URLs only; API and upload responses keep their own status and body.
app.UseWhen(
    ctx => !ctx.Request.Path.StartsWithSegments("/api") && !ctx.Request.Path.StartsWithSegments("/uploads")
           && !ctx.Request.Path.StartsWithSegments("/swagger") && !ctx.Request.Path.StartsWithSegments("/app"),
    branch => branch.UseStatusCodePagesWithReExecute("/Home/StatusCode", "?code={0}"));

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(c => c.SwaggerEndpoint("/swagger/v1/swagger.json", "Course Management API v1"));
}

// Local-disk uploads (Java: /uploads/** resource handler).
var uploadDir = Path.GetFullPath(builder.Configuration["App:Upload:Dir"] ?? "uploads");
Directory.CreateDirectory(uploadDir);
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new Microsoft.Extensions.FileProviders.PhysicalFileProvider(uploadDir),
    RequestPath = "/uploads",
    OnPrepareResponse = ctx => ctx.Context.Response.Headers["X-Content-Type-Options"] = "nosniff",
});
app.UseStaticFiles(); // wwwroot: Bootstrap/site assets for the MVC pages + the React build in wwwroot/app

// Explicit, so static files run BEFORE routing: otherwise the SPA fallback endpoint matches every URL
// first and StaticFileMiddleware skips requests that already have an endpoint.
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllerRoute(name: "areas", pattern: "{area:exists}/{controller=Home}/{action=Index}/{id?}");
app.MapControllers();   // attribute-routed REST API (/api/**)
app.MapControllerRoute(name: "default", pattern: "{controller=Home}/{action=Index}/{id?}");
// The React app (learning portal, instructor tools, cart/checkout) lives under /app; this serves its index.html
// for client-side routes such as /app/courses/5.
app.MapFallbackToFile("/app", "app/index.html").AllowAnonymous();
app.MapFallbackToFile("/app/{*path}", "app/index.html").AllowAnonymous();

using (var scope = app.Services.CreateScope())
    await DbSeeder.SeedAsync(scope.ServiceProvider.GetRequiredService<AppDbContext>(), app.Configuration);

app.Run();

// Lets the integration tests (WebApplicationFactory<Program>) reach the top-level Program class.
public partial class Program { }
