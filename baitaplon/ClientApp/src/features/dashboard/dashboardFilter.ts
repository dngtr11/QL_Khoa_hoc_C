import type { TimeRangePickerProps } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import type { DashboardFilterParams, RevenueGroupBy } from "./types";

// Must match DashboardServiceImpl.MAX_DAY_BUCKETS on the backend.
export const MAX_DAY_RANGE = 366;

export type DateRange = [Dayjs, Dayjs] | null;

export interface DashboardFilter {
  groupBy: RevenueGroupBy;
  range: DateRange; // null = toàn thời gian
}

export const GROUP_BY_OPTIONS: { label: string; value: RevenueGroupBy }[] = [
  { label: "Ngày", value: "DAY" },
  { label: "Tháng", value: "MONTH" },
  { label: "Năm", value: "YEAR" },
];

export const PICKER_BY_GROUP: Record<RevenueGroupBy, "date" | "month" | "year"> = {
  DAY: "date",
  MONTH: "month",
  YEAR: "year",
};

const UNIT_BY_GROUP: Record<RevenueGroupBy, "day" | "month" | "year"> = {
  DAY: "day",
  MONTH: "month",
  YEAR: "year",
};

export const GROUP_BY_LABELS: Record<RevenueGroupBy, string> = {
  DAY: "ngày",
  MONTH: "tháng",
  YEAR: "năm",
};

export function presetsFor(groupBy: RevenueGroupBy): TimeRangePickerProps["presets"] {
  const today = dayjs();
  switch (groupBy) {
    case "DAY":
      return [
        { label: "7 ngày qua", value: [today.subtract(6, "day"), today] },
        { label: "30 ngày qua", value: [today.subtract(29, "day"), today] },
        { label: "Tháng này", value: [today.startOf("month"), today] },
        { label: "Tháng trước", value: [today.subtract(1, "month").startOf("month"), today.subtract(1, "month").endOf("month")] },
      ];
    case "MONTH":
      return [
        { label: "6 tháng qua", value: [today.subtract(5, "month"), today] },
        { label: "12 tháng qua", value: [today.subtract(11, "month"), today] },
        { label: "Năm nay", value: [today.startOf("year"), today] },
      ];
    case "YEAR":
      return [
        { label: "3 năm qua", value: [today.subtract(2, "year"), today] },
        { label: "5 năm qua", value: [today.subtract(4, "year"), today] },
      ];
  }
}

export function defaultRangeFor(groupBy: RevenueGroupBy): [Dayjs, Dayjs] {
  const today = dayjs();
  switch (groupBy) {
    case "DAY":
      return [today.subtract(29, "day"), today];
    case "MONTH":
      return [today.subtract(5, "month"), today];
    case "YEAR":
      return [today.subtract(4, "year"), today];
  }
}

export const DEFAULT_DASHBOARD_FILTER: DashboardFilter = {
  groupBy: "MONTH",
  range: defaultRangeFor("MONTH"),
};

/** Expands the picked range to whole days/months/years and converts it to API params. */
export function toFilterParams(filter: DashboardFilter): DashboardFilterParams {
  if (!filter.range) {
    return { groupBy: filter.groupBy };
  }
  const unit = UNIT_BY_GROUP[filter.groupBy];
  return {
    groupBy: filter.groupBy,
    from: filter.range[0].startOf(unit).format("YYYY-MM-DD"),
    to: filter.range[1].endOf(unit).format("YYYY-MM-DD"),
  };
}

export function formatPeriodLabel(period: string, groupBy: RevenueGroupBy): string {
  switch (groupBy) {
    case "DAY":
      return dayjs(period).format("DD/MM");
    case "MONTH":
      return dayjs(`${period}-01`).format("MM/YYYY");
    case "YEAR":
      return period;
  }
}

export function formatRangeLabel(fromDate: string, toDate: string): string {
  return `${dayjs(fromDate).format("DD/MM/YYYY")} – ${dayjs(toDate).format("DD/MM/YYYY")}`;
}
