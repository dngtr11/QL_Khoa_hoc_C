using System.ComponentModel.DataAnnotations;

namespace baitaplon.Dtos;

public class AuthRequest
{
    [Required(ErrorMessage = "email is mandatory")]
    [EmailAddress(ErrorMessage = "email is invalid")]
    public string Email { get; set; }

    [Required(ErrorMessage = "password is mandatory")]
    public string Password { get; set; }
}

public class RegisterRequest
{
    [Required(ErrorMessage = "password is mandatory")]
    public string Password { get; set; }

    [Required(ErrorMessage = "fullName is mandatory")]
    public string FullName { get; set; }

    [Required(ErrorMessage = "email is mandatory")]
    [EmailAddress(ErrorMessage = "email is invalid")]
    public string Email { get; set; }
}

public class ForgotPasswordRequest
{
    [Required(ErrorMessage = "email is mandatory")]
    [EmailAddress(ErrorMessage = "email is invalid")]
    public string Email { get; set; }
}

public class ResetPasswordByTokenRequest
{
    [Required(ErrorMessage = "token is mandatory")]
    public string Token { get; set; }

    [Required(ErrorMessage = "newPassword is mandatory")]
    [MinLength(6, ErrorMessage = "newPassword must contain at least 6 characters")]
    public string NewPassword { get; set; }
}

public class GrantedAuthorityDto
{
    public string Authority { get; set; }
}

/// <summary>Login/register response. FE reads roles.map(r =&gt; r.authority).</summary>
public class JwtResponse
{
    public string Id { get; set; }
    public string Token { get; set; }
    public string Type { get; set; } = "Bearer";
    public string Username { get; set; }
    public string FullName { get; set; }
    public List<GrantedAuthorityDto> Roles { get; set; } = new();
}
