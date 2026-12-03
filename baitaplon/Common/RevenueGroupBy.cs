using System.Text.Json.Serialization;

namespace baitaplon.Common;

/// <summary>Bucket size for the dashboard revenue chart (serialised as "DAY" | "MONTH" | "YEAR").</summary>
[JsonConverter(typeof(JsonStringEnumConverter))]
public enum RevenueGroupBy
{
    DAY,
    MONTH,
    YEAR
}
