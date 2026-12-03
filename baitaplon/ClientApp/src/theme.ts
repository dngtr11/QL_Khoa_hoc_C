import type { ThemeConfig } from "antd";

// Brand palette — deep indigo (professional/edtech feel), used consistently
// across the whole app via AntD's design-token system so every page inherits
// it automatically without per-page overrides.
export const BRAND = {
  primary: "#4F46E5", // indigo-600
  primaryDark: "#3730A3", // indigo-800
  siderBg: "#1E1B4B", // indigo-950
  siderBgActive: "#4F46E5",
  bodyBg: "#F5F6FB",
};

export const appTheme: ThemeConfig = {
  token: {
    colorPrimary: BRAND.primary,
    colorInfo: BRAND.primary,
    colorLink: BRAND.primary,
    colorLinkHover: BRAND.primaryDark,
    colorSuccess: "#16A34A",
    colorWarning: "#D97706",
    colorError: "#DC2626",
    borderRadius: 10,
    fontFamily:
      "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    fontSize: 14,
    colorBgLayout: BRAND.bodyBg,
  },
  components: {
    Layout: {
      siderBg: BRAND.siderBg,
      headerBg: "#ffffff",
      bodyBg: BRAND.bodyBg,
    },
    Menu: {
      darkItemBg: BRAND.siderBg,
      darkItemSelectedBg: BRAND.siderBgActive,
      darkItemHoverBg: "rgba(255,255,255,0.06)",
      darkSubMenuItemBg: BRAND.siderBg,
      itemBorderRadius: 8,
      itemMarginInline: 8,
    },
    Card: {
      borderRadiusLG: 14,
      boxShadowTertiary: "0 1px 2px rgba(16,24,40,0.06), 0 1px 3px rgba(16,24,40,0.08)",
    },
    Button: {
      controlHeight: 38,
      fontWeight: 500,
      borderRadius: 8,
    },
    Table: {
      borderRadiusLG: 12,
      headerBg: "#F5F6FB",
    },
    Tag: {
      borderRadiusSM: 6,
    },
  },
};
