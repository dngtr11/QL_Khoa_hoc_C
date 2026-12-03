const vndFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

export function formatCurrencyVnd(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return vndFormatter.format(value);
}
