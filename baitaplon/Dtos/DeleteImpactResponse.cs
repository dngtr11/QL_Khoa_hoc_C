namespace baitaplon.Dtos;

/// <summary>Preview of what a (soft) delete will take down with it. Only non-zero counts are listed.</summary>
public class DeleteImpactResponse
{
    public bool HasRelatedData { get; set; }
    public long TotalRelated { get; set; }
    public List<Item> Items { get; set; } = new();

    public class Item
    {
        public string Key { get; set; }
        public string Label { get; set; }
        public long Count { get; set; }
    }
}
