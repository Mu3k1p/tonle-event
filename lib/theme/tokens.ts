// Design tokens. Values here are the single source of truth; the Tailwind
// config and components read from this file. Keep names stable — renames
// ripple across every page.

export const tokens = {
  color: {
    // Brand
    ivory: "#F5F1E8",
    obsidian: "#121212",
    british: "#1B4332",
    forest: "#0B2E22",
    stone: "#D9D4C7",
    bronze: "#A1703B",
    // Semantic
    danger: "#B00020",
    dangerSoft: "#FDECEA",
    success: "#1B6B3A",
    successSoft: "#E8F3EC",
    warning: "#8A5A00",
    warningSoft: "#FBF1DE",
    info: "#1B4F72",
    infoSoft: "#E6F0F7"
  },
  radius: {
    sm: "0.375rem",
    md: "0.75rem",
    card: "1rem",
    pill: "9999px"
  },
  space: {
    tap: "48px"
  },
  shadow: {
    // Soft elevation, biased for the ivory background.
    e1: "0 1px 2px 0 rgba(18,18,18,0.06)",
    e2: "0 2px 8px -2px rgba(18,18,18,0.10)",
    e3: "0 8px 24px -8px rgba(18,18,18,0.18)"
  },
  motion: {
    fast: "150ms",
    base: "250ms",
    ease: "cubic-bezier(0.2, 0.8, 0.2, 1)"
  }
} as const;

export type Tokens = typeof tokens;
