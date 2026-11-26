import type { Config } from 'tailwindcss';
const config: Config = { content: ['./app/**/*.{js,ts,jsx,tsx,mdx}','./components/**/*.{js,ts,jsx,tsx,mdx}'], theme: { extend: { colors: { ink:'#102D2B', teal:'#0E625B', gold:'#C99A43', cream:'#F7F5EF' } } }, plugins: [] };
export default config;
