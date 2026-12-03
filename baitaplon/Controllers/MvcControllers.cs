using System.Diagnostics;
using baitaplon.Common;
using baitaplon.Dtos;
using baitaplon.Infrastructure;
using baitaplon.Models;
using baitaplon.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace baitaplon.Controllers;

/// <summary>Public landing page, error pages.</summary>
[AllowAnonymous]
public class HomeController : Controller
{
    private readonly CourseService _courses;
    private readonly CategoryService _categories;
    public HomeController(CourseService courses, CategoryService categories) { _courses = courses; _categories = categories; }

    public async Task<IActionResult> Index()
    {
        var page = await _courses.SearchAsync(null, null, null, null, null, 1, 6);
        ViewBag.Categories = await _categories.FindAllAsync();
        return View(page.Content);
    }

    public IActionResult Privacy() => View();

    [Route("Home/StatusCode")]
    public IActionResult StatusCode(int code = 500)
    {
        Response.StatusCode = code;
        var (title, message) = code switch
        {
            404 => ("Page not found", "The page you are looking for does not exist or has been moved."),
            403 => ("Access denied", "You do not have permission to open this page."),
            401 => ("Sign in required", "Please sign in to continue."),
            _ => ("Something went wrong", "An unexpected error occurred."),
        };
        return View("Error", new ErrorViewModel { Code = code, Title = title, Message = message, RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier });
    }

    [Route("Home/Error")]
    [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
    public IActionResult Error()
    {
        Response.StatusCode = 500;
        return View(new ErrorViewModel
        {
            Code = 500,
            Title = "Something went wrong",
            Message = "An unexpected error occurred. The problem has been logged.",
            RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier,
        });
    }
}

/// <summary>Cookie sign-in / registration for the MVC site. Reuses the same UserService (BCrypt, validation, roles) as the API.</summary>
public class AccountController : Controller
{
    private readonly UserService _users;
    private readonly ILogger<AccountController> _log;
    public AccountController(UserService users, ILogger<AccountController> log) { _users = users; _log = log; }

    [HttpGet, AllowAnonymous]
    public IActionResult Login(string returnUrl = null) =>
        User.Identity?.IsAuthenticated == true ? RedirectToAction("Index", "Home") : View(new LoginViewModel { ReturnUrl = returnUrl });

    [HttpPost, AllowAnonymous, ValidateAntiForgeryToken]
    public async Task<IActionResult> Login(LoginViewModel model)
    {
        if (!ModelState.IsValid) return View(model);
        try
        {
            var result = await _users.LoginAsync(new AuthRequest { Email = model.Email, Password = model.Password });
            await SignInAsync(result, model.RememberMe);
            return LocalRedirect(SafeReturnUrl(model.ReturnUrl, result));
        }
        catch (HttpStatusException)
        {
            // Same message for "unknown account" and "wrong password": do not reveal which emails exist.
            ModelState.AddModelError(string.Empty, "Invalid email or password.");
            return View(model);
        }
    }

    [HttpGet, AllowAnonymous]
    public IActionResult Register() =>
        User.Identity?.IsAuthenticated == true ? RedirectToAction("Index", "Home") : View(new RegisterViewModel());

    [HttpPost, AllowAnonymous, ValidateAntiForgeryToken]
    public async Task<IActionResult> Register(RegisterViewModel model)
    {
        if (!ModelState.IsValid) return View(model);
        // The role is chosen by the server from a fixed list - never from a free-form client value (no ADMIN here).
        var role = model.AccountType == "INSTRUCTOR" ? "INSTRUCTOR" : "STUDENT";
        try
        {
            var result = await _users.RegisterAsync(new RegisterRequest { Email = model.Email, Password = model.Password, FullName = model.FullName }, role);
            await SignInAsync(result, false);
            TempData["Success"] = "Welcome! Your account has been created.";
            return RedirectToAction("Index", "Home");
        }
        catch (BusinessException e)
        {
            ModelState.AddModelError(string.Empty, e.ErrorCode == ErrorCode.EMAIL_ALREADY_EXISTS || e.ErrorCode == ErrorCode.USERNAME_ALREADY_EXITS
                ? "This email is already registered." : "Registration failed. Please try again.");
            return View(model);
        }
    }

    [HttpPost, ValidateAntiForgeryToken]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(AuthCookie.Scheme);
        return RedirectToAction("Index", "Home");
    }

    [HttpGet, AllowAnonymous]
    public IActionResult AccessDenied() => View();

    private async Task SignInAsync(JwtResponse r, bool persistent)
    {
        var principal = AuthCookie.BuildPrincipal(r.Id, r.Username, r.FullName, r.Roles.Select(x => x.Authority));
        await HttpContext.SignInAsync(AuthCookie.Scheme, principal, new AuthenticationProperties { IsPersistent = persistent });
        _log.LogInformation("MVC sign-in: {Username}", r.Username);
    }

    /// <summary>Open-redirect guard: only local URLs are followed; admins land on their dashboard by default.</summary>
    private string SafeReturnUrl(string returnUrl, JwtResponse r)
    {
        if (!string.IsNullOrEmpty(returnUrl) && Url.IsLocalUrl(returnUrl)) return returnUrl;
        return r.Roles.Any(x => x.Authority == "ADMIN") ? "/Admin" : "/";
    }
}

/// <summary>Public course catalogue: search, filters, paging, detail page.</summary>
[AllowAnonymous]
public class CoursesController : Controller
{
    private readonly CourseService _courses;
    private readonly CategoryService _categories;
    private readonly SectionService _sections;
    private readonly ReviewService _reviews;

    public CoursesController(CourseService courses, CategoryService categories, SectionService sections, ReviewService reviews)
    {
        _courses = courses; _categories = categories; _sections = sections; _reviews = reviews;
    }

    public async Task<IActionResult> Index(string keyword, long? categoryId, string level, decimal? minPrice, decimal? maxPrice, int page = 1)
    {
        const int pageSize = 9;
        page = Math.Max(page, 1);
        var result = await _courses.SearchAsync(keyword, categoryId, minPrice, maxPrice, level, page, pageSize);
        return View(new CourseListViewModel
        {
            Courses = result.Content,
            Categories = await _categories.FindAllAsync(),
            Keyword = keyword, CategoryId = categoryId, Level = level, MinPrice = minPrice, MaxPrice = maxPrice,
            PageNumber = page, PageSize = pageSize, TotalElements = result.TotalElements,
        });
    }

    [Route("Courses/Details/{id:long}")]
    public async Task<IActionResult> Details(long id)
    {
        CourseResponse course;
        try { course = await _courses.FindByIdAsync(id); }
        catch (BusinessException) { return NotFound(); }

        return View(new CourseDetailViewModel
        {
            Course = course,
            Sections = await _sections.FindByCourseIdAsync(id),
            Reviews = (await _reviews.FindByCourseIdAsync(id, 1, 20)).Content,
        });
    }
}
