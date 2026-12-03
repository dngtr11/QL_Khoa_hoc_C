using baitaplon.Common;
using baitaplon.Dtos;
using baitaplon.Models;
using baitaplon.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace baitaplon.Areas.Admin.Controllers;

/// <summary>Back-office (ADMIN only, enforced by the [Authorize] on the base class - never by hiding links).</summary>
[Area("Admin")]
[Authorize(Roles = "ADMIN")]
public abstract class AdminControllerBase : Controller
{
    protected const int PageSize = 10;

    /// <summary>Shows a service error as a flash message instead of an error page.</summary>
    protected IActionResult Fail(BusinessException e, IActionResult back)
    {
        TempData["Error"] = e.Message + (string.IsNullOrEmpty(e.DetailMessage) ? "" : " " + e.DetailMessage);
        return back;
    }
}

public class HomeController : AdminControllerBase
{
    private readonly DashboardService _dashboard;
    public HomeController(DashboardService dashboard) { _dashboard = dashboard; }

    /// <summary>Same default window as the React dashboard: from the 1st of the month 5 months ago until today, grouped by month.</summary>
    public async Task<IActionResult> Index()
    {
        var today = DateOnly.FromDateTime(DateTime.Today);
        var from = new DateOnly(today.Year, today.Month, 1).AddMonths(-5);
        return View(await _dashboard.GetAdminDashboardAsync(from, today, RevenueGroupBy.MONTH));
    }
}

public class CategoriesController : AdminControllerBase
{
    private readonly CategoryService _categories;
    public CategoriesController(CategoryService categories) { _categories = categories; }

    public async Task<IActionResult> Index() => View(await _categories.FindAllAsync());

    [HttpGet]
    public IActionResult Create() => View("Form", new CategoryRequest());

    [HttpPost, ValidateAntiForgeryToken]
    public async Task<IActionResult> Create(CategoryRequest model)
    {
        if (!ModelState.IsValid) return View("Form", model);
        try { await _categories.CreateAsync(model); }
        catch (BusinessException e) { ModelState.AddModelError(string.Empty, e.Message); return View("Form", model); }
        TempData["Success"] = "Category created.";
        return RedirectToAction(nameof(Index));
    }

    [HttpGet]
    public async Task<IActionResult> Edit(long id)
    {
        try
        {
            var c = await _categories.FindByIdAsync(id);
            ViewBag.Id = id;
            return View("Form", new CategoryRequest { Name = c.Name, Slug = c.Slug, Description = c.Description, ParentId = c.ParentId });
        }
        catch (BusinessException) { return NotFound(); }
    }

    [HttpPost, ValidateAntiForgeryToken]
    public async Task<IActionResult> Edit(long id, CategoryRequest model)
    {
        ViewBag.Id = id;
        if (!ModelState.IsValid) return View("Form", model);
        try { await _categories.UpdateAsync(id, model); }
        catch (BusinessException e) { ModelState.AddModelError(string.Empty, e.Message); return View("Form", model); }
        TempData["Success"] = "Category updated.";
        return RedirectToAction(nameof(Index));
    }

    /// <summary>GET shows what the delete would take with it; POST (confirm=true) performs the soft delete.</summary>
    [HttpGet]
    public async Task<IActionResult> Delete(long id)
    {
        try
        {
            ViewBag.Category = await _categories.FindByIdAsync(id);
            return View(await _categories.GetDeleteImpactAsync(id));
        }
        catch (BusinessException) { return NotFound(); }
    }

    [HttpPost, ActionName("Delete"), ValidateAntiForgeryToken]
    public async Task<IActionResult> DeleteConfirmed(long id)
    {
        try { await _categories.DeleteAsync(id, confirmed: true); TempData["Success"] = "Category deleted."; }
        catch (BusinessException e) { return Fail(e, RedirectToAction(nameof(Index))); }
        return RedirectToAction(nameof(Index));
    }
}

public class UsersController : AdminControllerBase
{
    private readonly UserAdminService _users;
    public UsersController(UserAdminService users) { _users = users; }

    public async Task<IActionResult> Index(string keyword, string role, int page = 1)
    {
        page = Math.Max(page, 1);
        var result = await _users.SearchAsync(keyword, role, page, PageSize);
        return View(new PagedViewModel<AdminUserResponse>
        {
            Items = result.Content, Keyword = keyword, Filter = role,
            PageNumber = page, PageSize = PageSize, TotalElements = result.TotalElements,
        });
    }

    [HttpGet]
    public IActionResult Create() => View(new CreateUserRequest { Role = "STUDENT" });

    [HttpPost, ValidateAntiForgeryToken]
    public async Task<IActionResult> Create(CreateUserRequest model)
    {
        if (!ModelState.IsValid) return View(model);
        try { await _users.CreateAsync(model); }
        catch (BusinessException e) { ModelState.AddModelError(string.Empty, e.Message); return View(model); }
        TempData["Success"] = "User created.";
        return RedirectToAction(nameof(Index));
    }

    [HttpGet]
    public async Task<IActionResult> Edit(string id)
    {
        try
        {
            var u = await _users.FindByIdAsync(id);
            ViewBag.User = u;
            return View(new UpdateUserRequest { FullName = u.FullName, Email = u.Email, Role = u.Roles.FirstOrDefault() ?? "STUDENT" });
        }
        catch (BusinessException) { return NotFound(); }
    }

    [HttpPost, ValidateAntiForgeryToken]
    public async Task<IActionResult> Edit(string id, UpdateUserRequest model)
    {
        if (!ModelState.IsValid) { ViewBag.User = await _users.FindByIdAsync(id); return View(model); }
        try { await _users.UpdateAsync(id, model); }
        catch (BusinessException e)
        {
            ModelState.AddModelError(string.Empty, e.Message);
            ViewBag.User = await _users.FindByIdAsync(id);
            return View(model);
        }
        TempData["Success"] = "User updated.";
        return RedirectToAction(nameof(Index));
    }

    [HttpGet]
    public async Task<IActionResult> Delete(string id)
    {
        try
        {
            ViewBag.User = await _users.FindByIdAsync(id);
            return View(await _users.GetDeleteImpactAsync(id));
        }
        catch (BusinessException) { return NotFound(); }
    }

    [HttpPost, ActionName("Delete"), ValidateAntiForgeryToken]
    public async Task<IActionResult> DeleteConfirmed(string id)
    {
        try { await _users.DeleteAsync(id, confirmed: true); TempData["Success"] = "User deleted."; }
        catch (BusinessException e) { return Fail(e, RedirectToAction(nameof(Index))); }
        return RedirectToAction(nameof(Index));
    }

    [HttpPost, ValidateAntiForgeryToken]
    public async Task<IActionResult> ResetPassword(string id, string newPassword)
    {
        if (string.IsNullOrWhiteSpace(newPassword) || newPassword.Length < 8)
        {
            TempData["Error"] = "The new password must be at least 8 characters.";
            return RedirectToAction(nameof(Edit), new { id });
        }
        try { await _users.ResetPasswordAsync(id, new ResetPasswordRequest { NewPassword = newPassword }); TempData["Success"] = "Password reset."; }
        catch (BusinessException e) { return Fail(e, RedirectToAction(nameof(Edit), new { id })); }
        return RedirectToAction(nameof(Edit), new { id });
    }
}

public class CoursesController : AdminControllerBase
{
    private readonly CourseService _courses;
    public CoursesController(CourseService courses) { _courses = courses; }

    public async Task<IActionResult> Index(string keyword, string status, int page = 1)
    {
        page = Math.Max(page, 1);
        var result = await _courses.FindAllForAdminAsync(keyword, status, page, PageSize);
        return View(new PagedViewModel<CourseResponse>
        {
            Items = result.Content, Keyword = keyword, Filter = status,
            PageNumber = page, PageSize = PageSize, TotalElements = result.TotalElements,
        });
    }

    [HttpPost, ValidateAntiForgeryToken]
    public async Task<IActionResult> SetStatus(long id, string status, string reason)
    {
        try { await _courses.UpdateStatusAsync(id, status, reason); TempData["Success"] = $"Course moved to {status}."; }
        catch (BusinessException e) { TempData["Error"] = e.Message; }
        return RedirectToAction(nameof(Index));
    }
}
