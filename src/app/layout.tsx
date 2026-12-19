import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "AI TRADING ERP", description: "Trading Accounts ERP Dashboard" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
 return <html lang="en"><body>{children}</body></html>;
}