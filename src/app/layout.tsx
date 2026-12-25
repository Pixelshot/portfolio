import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "The Cyber Economist",
  description: "Software engineer trained in economics and computer science. Scroll from launch pad to Moon to see my work.",
  openGraph: {
    images: [
      {
        url: "/journey/share.jpg",
        width: 1200,
        height: 630,
        alt: "An astronaut waving beside a rocket on the Moon, with the Earth above and the Malaysian flag",
      },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#05070d",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} font-mono antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
