export const tokens = {
  color: {
    ivory: "#F5F1E8",
    obsidian: "#121212",
    british: "#1B4332",
    forest: "#0B2E22",
    stone: "#D9D4C7",
    bronze: "#A1703B"
  },
  radius: {
    card: "1rem",
    pill: "9999px"
  },
  space: {
    tap: "48px"
  }
} as const;

export type Tokens = typeof tokens;
