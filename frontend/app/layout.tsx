import type { Metadata } from "next";
import localFont from "next/font/local";
import { Geist_Mono } from "next/font/google";
import { Providers } from "@/components/Providers";
import "./globals.css";

const gitlabSans = localFont({
  src: [
    {
      path: "../node_modules/@gitlab/fonts/gitlab-sans/GitLabSans.woff2",
      weight: "100 900",
      style: "normal",
    },
    {
      path: "../node_modules/@gitlab/fonts/gitlab-sans/GitLabSans-Italic.woff2",
      weight: "100 900",
      style: "italic",
    },
  ],
  variable: "--font-gitlab-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "The Judgement",
  description: "Mạng xã hội TheJudgement",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${gitlabSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-background text-text-primary" suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
