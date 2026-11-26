import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { veyora: { ink: "#12383B", teal: "#176A6D", gold: "#C7A45B", mist: "#F2F7F6" } } } },
  plugins: [],
};
export default config;
