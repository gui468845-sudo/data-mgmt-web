import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Mann Kanthar — Real Estate",
  description: "Web data management for Mann Kanthar Real Estate",
  // Browser-tab / URL logo: `src/app/icon.png` + `src/app/apple-icon.png`
  // (resized from `public/brand/logo.png`, same logo as the Flutter app).
  // Next.js emits the <link rel="icon"> tags from those files — do not
  // re-add the default Next.js `src/app/favicon.ico`.
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="my"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
