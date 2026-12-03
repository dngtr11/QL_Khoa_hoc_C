using System.ComponentModel.DataAnnotations;

namespace baitaplon.Dtos;

public class CategoryRequest
{
    [Required(ErrorMessage = "name is mandatory")]
    public string Name { get; set; }

    [Required(ErrorMessage = "slug is mandatory")]
    public string Slug { get; set; }

    public string Description { get; set; }
    public long? ParentId { get; set; }
}

public class CategoryResponse
{
    public long Id { get; set; }
    public string Name { get; set; }
    public string Slug { get; set; }
    public string Description { get; set; }
    public long? ParentId { get; set; }
    public DateTime? CreateDate { get; set; }
    public DateTime? ModifiedDate { get; set; }
}

public class FileUploadResponse
{
    public string Url { get; set; }
}
