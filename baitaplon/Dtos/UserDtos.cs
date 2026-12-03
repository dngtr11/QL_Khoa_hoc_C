using System.ComponentModel.DataAnnotations;

namespace baitaplon.Dtos;

public class ChangePasswordRequest
{
    [Required(ErrorMessage = "currentPassword is mandatory")]
    public string CurrentPassword { get; set; }

    [Required(ErrorMessage = "newPassword is mandatory")]
    public string NewPassword { get; set; }
}

public class UpdateProfileRequest
{
    [Required(ErrorMessage = "email is mandatory")]
    public string Email { get; set; }

    [Required(ErrorMessage = "fullName is mandatory")]
    public string FullName { get; set; }
}

public class CreateUserRequest
{
    [Required(ErrorMessage = "username is mandatory")]
    public string Username { get; set; }

    [Required(ErrorMessage = "password is mandatory")]
    public string Password { get; set; }

    [Required(ErrorMessage = "fullName is mandatory")]
    public string FullName { get; set; }

    [Required(ErrorMessage = "email is mandatory")]
    public string Email { get; set; }

    [Required(ErrorMessage = "role is mandatory")]
    public string Role { get; set; }
}

public class UpdateUserRequest
{
    [Required(ErrorMessage = "fullName is mandatory")]
    public string FullName { get; set; }

    [Required(ErrorMessage = "email is mandatory")]
    public string Email { get; set; }

    [Required(ErrorMessage = "role is mandatory")]
    public string Role { get; set; }
}

public class ResetPasswordRequest
{
    [Required(ErrorMessage = "newPassword is mandatory")]
    public string NewPassword { get; set; }
}

public class ProfileResponse
{
    public string Id { get; set; }
    public string Username { get; set; }
    public string Email { get; set; }
    public string FullName { get; set; }
    public List<string> Roles { get; set; } = new();
}

public class AdminUserResponse
{
    public string Id { get; set; }
    public string Username { get; set; }
    public string Email { get; set; }
    public string FullName { get; set; }
    public List<string> Roles { get; set; } = new();
}
