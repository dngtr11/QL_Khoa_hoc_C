import { DatePicker, Segmented, Space } from "antd";
import type { TimeRangePickerProps } from "antd";
import {
  GROUP_BY_OPTIONS,
  MAX_DAY_RANGE,
  PICKER_BY_GROUP,
  defaultRangeFor,
  presetsFor,
  type DashboardFilter,
} from "./dashboardFilter";
import type { RevenueGroupBy } from "./types";

const { RangePicker } = DatePicker;

export default function DashboardFilterBar({
  value,
  onChange,
}: {
  value: DashboardFilter;
  onChange: (next: DashboardFilter) => void;
}) {
  const disabledDate: TimeRangePickerProps["disabledDate"] = (current, info) => {
    if (value.groupBy !== "DAY" || !info.from) return false;
    return Math.abs(current.diff(info.from, "day")) >= MAX_DAY_RANGE;
  };

  return (
    <Space wrap>
      <Segmented<RevenueGroupBy>
        options={GROUP_BY_OPTIONS}
        value={value.groupBy}
        onChange={(groupBy) => onChange({ groupBy, range: defaultRangeFor(groupBy) })}
      />
      <RangePicker
        picker={PICKER_BY_GROUP[value.groupBy]}
        value={value.range}
        presets={presetsFor(value.groupBy)}
        disabledDate={disabledDate}
        allowClear={value.groupBy !== "DAY"}
        placeholder={["Toàn thời gian", "Hôm nay"]}
        format={value.groupBy === "DAY" ? "DD/MM/YYYY" : value.groupBy === "MONTH" ? "MM/YYYY" : "YYYY"}
        onChange={(range) =>
          onChange({ ...value, range: range && range[0] && range[1] ? [range[0], range[1]] : null })
        }
      />
    </Space>
  );
}
