import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./globals.css";
import Providers from "./providers";
import localFont from "next/font/local";

const uncutSans = localFont({
  src: [
    {
      path: "./fonts/UncutSans-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/UncutSans-Medium.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "./fonts/UncutSans-Semibold.woff2",
      weight: "600",
      style: "normal",
    },
  ],
  variable: "--font-uncut-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    template: "%s | Openclub Admin",
    default: "Openclub Admin",
  },
  description: "Openclub Golf Tournament Administration",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`h-full antialiased [text-rendering:optimizeLegibility] ${uncutSans.variable}`}
      style={{
        WebkitFontSmoothing: "antialiased",
        MozOsxFontSmoothing: "grayscale",
        textRendering: "optimizeLegibility",
      }}
      suppressHydrationWarning
    >
      <body
        className={`min-h-full flex flex-col font-sans antialiased [text-rendering:optimizeLegibility] ${uncutSans.variable}`}
        style={{
          WebkitFontSmoothing: "antialiased",
          MozOsxFontSmoothing: "grayscale",
          textRendering: "optimizeLegibility",
        }}
        suppressHydrationWarning
      >
        <Providers>{children}</Providers>
        <Toaster
          theme="light"
          richColors
          position="top-right"
          closeButton
          toastOptions={{
            className: `font-sans text-[15px] font-normal leading-snug shadow-lg rounded-2xl border border-gray-100 bg-white text-gray-900`,
            duration: 4000,
          }}
        />
      </body>
    </html>
  );
}
