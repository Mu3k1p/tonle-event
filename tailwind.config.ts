import type { Config } from "tailwindcss";
import { tokens } from "./lib/theme/tokens";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        ivory: tokens.color.ivory,
        obsidian: tokens.color.obsidian,
        british: tokens.color.british,
        forest: tokens.color.forest,
        stone: tokens.color.stone,
        bronze: tokens.color.bronze,
        danger: tokens.color.danger,
        "danger-soft": tokens.color.dangerSoft,
        success: tokens.color.success,
        "success-soft": tokens.color.successSoft,
        warning: tokens.color.warning,
        "warning-soft": tokens.color.warningSoft,
        info: tokens.color.info,
        "info-soft": tokens.color.infoSoft
      },
      fontFamily: {
        latin: ["var(--font-manrope)", "system-ui", "sans-serif"],
        khmer: ["var(--font-siemreap)", "system-ui", "sans-serif"],
        accent: ["var(--font-cormorant)", "serif"]
      },
      borderRadius: {
        sm: tokens.radius.sm,
        md: tokens.radius.md,
        card: tokens.radius.card,
        pill: tokens.radius.pill
      },
      boxShadow: {
        e1: tokens.shadow.e1,
        e2: tokens.shadow.e2,
        e3: tokens.shadow.e3
      },
      minHeight: {
        tap: "48px"
      },
      minWidth: {
        tap: "48px"
      },
      transitionDuration: {
        fast: "150ms",
        base: "250ms"
      }
    }
  },
  plugins: []
};

export default config;
