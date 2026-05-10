import type { Metadata } from "next";
import { Inter, Outfit } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DemoFlow AI — Cinematic Demo Videos, Automatically",
  description: "Generate Screen Studio-quality demo videos from a URL and natural language flow description.",
  openGraph: {
    title: "DemoFlow AI — Cinematic Demo Videos, Automatically",
    description: "Generate Screen Studio-quality demo videos from a URL and natural language flow description.",
    type: "website",
    url: "https://demoflow.app",
    images: [
      {
        url: "https://demoflow.app/og-image.png",
        width: 1200,
        height: 630,
        alt: "DemoFlow AI",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "DemoFlow AI — Cinematic Demo Videos, Automatically",
    description: "Generate Screen Studio-quality demo videos from a URL and natural language flow description.",
    images: ["https://demoflow.app/og-image.png"],
  },
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${outfit.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
