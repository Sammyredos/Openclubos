import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "@fontsource-variable/tiktok-sans";
import "./globals.css";
import Providers from "./providers";
import { WebVitalsReporter } from "@/components/monitoring/WebVitalsReporter";
import { ErrorMonitor } from "@/components/monitoring/ErrorMonitor";
import { EmailCaseGuard } from "@/components/monitoring/EmailCaseGuard";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#0f3d2e",
};

export const metadata: Metadata = {
  title: {
    template: "%s | Openclub Golf",
    default: "Openclub Golf",
  },
  description: "Openclub Golf Tournament Administration",
  icons: {
    icon: "/icon.png",
    shortcut: "/icon.png",
    apple: "/apple-icon.png",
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
      className="h-full antialiased [text-rendering:optimizeLegibility]"
      style={
        {
          "--font-dm-sans": "'TikTok Sans Variable', 'TikTok Sans', -apple-system, BlinkMacSystemFont, sans-serif",
          "--font-tiktok-sans": "'TikTok Sans Variable', 'TikTok Sans', -apple-system, BlinkMacSystemFont, sans-serif",
          WebkitFontSmoothing: "antialiased",
          MozOsxFontSmoothing: "grayscale",
          textRendering: "optimizeLegibility",
        } as React.CSSProperties
      }
      suppressHydrationWarning
    >
      <body
        className="min-h-full flex flex-col font-sans antialiased [text-rendering:optimizeLegibility]"
        style={{
          WebkitFontSmoothing: "antialiased",
          MozOsxFontSmoothing: "grayscale",
          textRendering: "optimizeLegibility",
        }}
        suppressHydrationWarning
      >
        <WebVitalsReporter />
        <ErrorMonitor />
        <EmailCaseGuard />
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
