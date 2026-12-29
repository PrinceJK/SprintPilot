import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}"],
  prefix: "tw-",
  corePlugins: { preflight: false },
  theme: { extend: { colors: { accent: "#6244e7", muted: "#697289" } } },
} satisfies Config;
