namespace baitaplon.Services;

/// <summary>Stores uploads on local disk under App:Upload:Dir; Program.cs serves them at /uploads.
/// ponytail: MinIO/S3 provider skipped; add an alternative implementation when a shared object store is needed.</summary>
public class LocalDiskFileStorageService
{
    private readonly string _uploadDir;
    private readonly string _publicUrl;

    public LocalDiskFileStorageService(IConfiguration config)
    {
        _uploadDir = Path.GetFullPath(config["App:Upload:Dir"] ?? "uploads");
        _publicUrl = (config["App:Upload:PublicUrl"] ?? "/uploads").TrimEnd('/');
    }

    public async Task<string> UploadAsync(IFormFile file, string objectName)
    {
        var root = Path.GetFullPath(_uploadDir);
        var target = Path.GetFullPath(Path.Combine(root, objectName));
        if (!target.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.Ordinal))
            throw new IOException("Invalid object name");

        Directory.CreateDirectory(Path.GetDirectoryName(target)!);
        await using var stream = new FileStream(target, FileMode.Create);
        await file.CopyToAsync(stream);

        return _publicUrl + "/" + objectName;
    }
}
