using System.Net;
using System.Net.Mail;
using System.Text;

namespace baitaplon.Services;

public class MailService
{
    private readonly IConfiguration _config;
    private readonly ILogger<MailService> _log;

    public MailService(IConfiguration config, ILogger<MailService> log)
    {
        _config = config;
        _log = log;
    }

    /// <summary>Never throws: an SMTP failure must not break the forgot-password flow
    /// (the endpoint must not reveal whether the email exists), it is only logged.</summary>
    public async Task SendPasswordResetEmailAsync(string toEmail, string fullName, string resetLink)
    {
        var mail = _config.GetSection("Mail");
        var username = mail["Username"];
        if (string.IsNullOrWhiteSpace(username))
        {
            _log.LogWarning("Mail:Username not configured - password reset link for {Email}: {Link}", toEmail, resetLink);
            return;
        }

        try
        {
            var from = string.IsNullOrWhiteSpace(mail["From"]) ? username : mail["From"];
            using var message = new MailMessage
            {
                From = new MailAddress(from, "EduHub", Encoding.UTF8),
                Subject = "Đặt lại mật khẩu EduHub",
                SubjectEncoding = Encoding.UTF8,
                Body = BuildHtml(fullName, resetLink),
                BodyEncoding = Encoding.UTF8,
                IsBodyHtml = true,
            };
            message.To.Add(toEmail);

            using var client = new SmtpClient(mail["Host"], int.TryParse(mail["Port"], out var port) ? port : 587)
            {
                EnableSsl = true, // STARTTLS on 587
                Credentials = new NetworkCredential(username, mail["Password"]),
            };
            await client.SendMailAsync(message);
        }
        catch (Exception e)
        {
            _log.LogError(e, "Failed to send password reset email to {Email}", toEmail);
        }
    }

    private static string BuildHtml(string fullName, string resetLink)
    {
        var safeName = WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(fullName) ? "bạn" : fullName);
        var safeLink = WebUtility.HtmlEncode(resetLink);
        return "<div style=\"font-family:Arial,sans-serif;max-width:480px;margin:0 auto\">"
               + "<h2 style=\"color:#4F46E5\">EduHub</h2>"
               + "<p>Xin chào " + safeName + ",</p>"
               + "<p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. "
               + "Bấm vào nút bên dưới để đặt mật khẩu mới:</p>"
               + "<p style=\"text-align:center;margin:32px 0\">"
               + "<a href=\"" + safeLink + "\" "
               + "style=\"background:#4F46E5;color:#fff;padding:12px 28px;border-radius:8px;"
               + "text-decoration:none;font-weight:600\">Đặt lại mật khẩu</a></p>"
               + "<p style=\"color:#667085;font-size:13px\">Liên kết có hiệu lực trong 30 phút. "
               + "Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này.</p>"
               + "<p style=\"color:#98A2B3;font-size:12px\">Nếu nút không hoạt động, dán liên kết sau "
               + "vào trình duyệt: " + safeLink + "</p>"
               + "</div>";
    }
}
