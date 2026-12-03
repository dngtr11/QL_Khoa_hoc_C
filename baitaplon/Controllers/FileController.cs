using System.Text.RegularExpressions;
using baitaplon.Common;
using baitaplon.Dtos;
using baitaplon.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace baitaplon.Controllers;

[ApiController]
[Route("api/files")]
public class FileController : ControllerBase
{
    private const string DefaultFolder = "misc";
    private const long MaxBytes = 215L * 1024 * 1024; // request ceiling; per-type limits below are stricter
    private const long ImageMax = 10L * 1024 * 1024;
    private const long DocumentMax = 50L * 1024 * 1024;
    private const long VideoMax = 200L * 1024 * 1024;

    private static readonly HashSet<string> Folders = new() { "courses", "lessons", "misc" };

    private static bool Starts(byte[] h, params byte[] sig) => h.Length >= sig.Length && h.AsSpan(0, sig.Length).SequenceEqual(sig);
    private static bool Zip(byte[] h) => Starts(h, 0x50, 0x4B, 0x03, 0x04);

    /// <summary>Allowed extensions -> size limit + a check of the file's real leading bytes (the client-sent
    /// Content-Type and extension are not trusted on their own). SVG/HTML are deliberately absent (script risk).</summary>
    private static readonly Dictionary<string, (long Max, Func<byte[], bool> Sig)> Allowed = new(StringComparer.OrdinalIgnoreCase)
    {
        [".jpg"] = (ImageMax, h => Starts(h, 0xFF, 0xD8, 0xFF)),
        [".jpeg"] = (ImageMax, h => Starts(h, 0xFF, 0xD8, 0xFF)),
        [".png"] = (ImageMax, h => Starts(h, 0x89, 0x50, 0x4E, 0x47)),
        [".gif"] = (ImageMax, h => Starts(h, 0x47, 0x49, 0x46, 0x38)),
        [".webp"] = (ImageMax, h => Starts(h, 0x52, 0x49, 0x46, 0x46) && h.Length >= 12 && h[8] == 0x57 && h[9] == 0x45 && h[10] == 0x42 && h[11] == 0x50),
        [".pdf"] = (DocumentMax, h => Starts(h, 0x25, 0x50, 0x44, 0x46)),
        [".docx"] = (DocumentMax, Zip),
        [".pptx"] = (DocumentMax, Zip),
        [".xlsx"] = (DocumentMax, Zip),
        [".zip"] = (DocumentMax, Zip),
        [".mp4"] = (VideoMax, h => h.Length >= 8 && h[4] == 0x66 && h[5] == 0x74 && h[6] == 0x79 && h[7] == 0x70), // "ftyp"
        [".webm"] = (VideoMax, h => Starts(h, 0x1A, 0x45, 0xDF, 0xA3)),
    };

    private readonly LocalDiskFileStorageService _storage;
    private readonly ILogger<FileController> _log;
    public FileController(LocalDiskFileStorageService storage, ILogger<FileController> log) { _storage = storage; _log = log; }

    [HttpPost("upload")]
    [Authorize(Roles = "INSTRUCTOR,ADMIN")]
    [RequestSizeLimit(MaxBytes)]
    [RequestFormLimits(MultipartBodyLengthLimit = MaxBytes)]
    public async Task<ResponseData<FileUploadResponse>> Upload(IFormFile file, [FromQuery] string folder = DefaultFolder)
    {
        if (file == null || file.Length == 0) throw new BusinessException(ErrorCode.FILE_NOT_FOUND);
        try { await ValidateAsync(file); }
        catch (BusinessException e)
        {
            _log.LogWarning("Upload rejected: {FileName} ({Length} bytes): {Reason}", file.FileName, file.Length, e.DetailMessage);
            throw;
        }
        if (!Folders.Contains(folder ?? "")) folder = DefaultFolder;
        var objectName = BuildObjectName(folder, file.FileName);

        string url;
        try { url = await _storage.UploadAsync(file, objectName); }
        catch (Exception e) { throw new BusinessException(ErrorCode.FILE_UPLOAD_FAILED, e.Message); }

        _log.LogInformation("File uploaded: {Url} ({Length} bytes)", url, file.Length);
        return ResponseData.Success(new FileUploadResponse { Url = url });
    }

    private static async Task ValidateAsync(IFormFile file)
    {
        var ext = Path.GetExtension(file.FileName ?? "");
        if (!Allowed.TryGetValue(ext, out var rule))
            throw new BusinessException(ErrorCode.INPUT_FILE_INVALID, $"File type '{ext}' is not allowed");
        if (file.Length > rule.Max)
            throw new BusinessException(ErrorCode.INPUT_FILE_INVALID, $"File is larger than {rule.Max / (1024 * 1024)} MB");

        var header = new byte[16];
        int read;
        await using (var stream = file.OpenReadStream())
            read = await stream.ReadAsync(header.AsMemory(0, header.Length));
        if (!rule.Sig(header[..read]))
            throw new BusinessException(ErrorCode.INPUT_FILE_INVALID, "File content does not match its extension");
    }

    private static string BuildObjectName(string folder, string originalFilename) =>
        Sanitize(folder, DefaultFolder) + "/" + Guid.NewGuid() + "-" + Sanitize(originalFilename, "file");

    /// <summary>Keeps only letters, digits, dot, dash, underscore so "../" and other unsafe sequences never reach the path.</summary>
    private static string Sanitize(string input, string fallback)
    {
        if (string.IsNullOrWhiteSpace(input)) return fallback;
        var sanitized = Regex.Replace(input.Trim(), "[^a-zA-Z0-9._-]", "_");
        return string.IsNullOrWhiteSpace(sanitized) ? fallback : sanitized;
    }
}
