import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/inter";
import "@fontsource-variable/fraunces";
import "./globals.css";
import Providers from "./providers";
import { WebVitalsReporter } from "@/components/monitoring/WebVitalsReporter";
import { ErrorMonitor } from "@/components/monitoring/ErrorMonitor";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#0f3d2e",
};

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
      className="h-full antialiased [text-rendering:optimizeLegibility]"
      style={
        {
          "--font-dm-sans": "'DM Sans Variable', 'DM Sans', 'Inter Variable', 'Inter', sans-serif",
          "--font-inter": "'DM Sans Variable', 'DM Sans', 'Inter Variable', 'Inter', sans-serif",
          "--font-fraunces": "'Fraunces Variable', 'Fraunces', Georgia, Cambria, serif",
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
