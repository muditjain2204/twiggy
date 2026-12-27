import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource-variable/bricolage-grotesque/index.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Twiggy • Chat with Genie",
  description:
    "Order food conversationally in English or Hinglish with built-in dietary guardrails, live cart sync, and explicit approval before checkout.",
  icons: {
    icon: "/logo.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#fffaf5",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      style={
        {
          "--font-dm-sans": '"DM Sans Variable", "DM Sans"',
          "--font-bricolage": '"Bricolage Grotesque Variable", "Bricolage Grotesque"',
        } as React.CSSProperties
      }
    >
      <body className="min-h-dvh bg-[#faf8f5] text-[#272421] antialiased">
        {children}
      </body>
    </html>
  );
}
