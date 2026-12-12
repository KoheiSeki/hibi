import type { Metadata } from "next";
import "./globals.css";
import { Noto_Sans_JP, Shippori_Mincho } from "next/font/google";
import { APP_NAME } from "@/lib/app-name";
import { cn } from "@/lib/utils";

const display = Shippori_Mincho({
  subsets: ["latin"],
  weight: "500",
  variable: "--font-display",
});

const body = Noto_Sans_JP({
  subsets: ["latin"],
  variable: "--font-body",
});

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Your everyday copilot",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="ja"
      className={cn("font-sans", display.variable, body.variable)}
    >
      <body>
        <main className="mx-auto max-w-2xl px-6 py-16">{children}</main>
      </body>
    </html>
  );
}
