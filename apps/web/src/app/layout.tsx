import type { Metadata } from "next";
import "./globals.css";
import { Geist } from "next/font/google";
import { APP_NAME } from "@/lib/app-name";
import { cn } from "@/lib/utils";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Your everyday copilot",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja" className={cn("font-sans", geist.variable)}>
      <body>
        <main className="mx-auto max-w-2xl px-6 py-16">{children}</main>
      </body>
    </html>
  );
}
