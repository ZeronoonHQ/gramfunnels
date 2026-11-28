import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { colors } from "../styles/colors";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "GramFunnels Blog",
  description: "LinkedIn intent-based outreach insights, strategies, and updates from GramFunnels",
  metadataBase: new URL('https://gramfunnels.com/blog'),
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${inter.variable} antialiased font-inter`}
        style={{ backgroundColor: colors.backgroundDark, color: colors.primaryText }}
      >
        {children}

      </body>
    </html>
  );
}
