import type { Metadata } from "next";
import { Bricolage_Grotesque, Geist, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  display: "swap",
  weight: ["500", "600", "700", "800"],
});

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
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
      className={`${bricolage.variable} ${geist.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
