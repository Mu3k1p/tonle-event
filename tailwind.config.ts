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
        bronze: tokens.color.bronze
      },
      fontFamily: {
        latin: ["var(--font-manrope)", "system-ui", "sans-serif"],
        khmer: ["var(--font-siemreap)", "system-ui", "sans-serif"],
        accent: ["var(--font-cormorant)", "serif"]
      },
      borderRadius: {
        card: "1rem",
        pill: "9999px"
      },
      minHeight: {
        tap: "48px"
      },
      minWidth: {
        tap: "48px"
      }
    }
  },
  plugins: []
};

export default config;
