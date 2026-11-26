import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Create your account | Veyora Travels",
  description: "Join Veyora Travels to explore international travel, education and opportunity information.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
