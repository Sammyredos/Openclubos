import type { Metadata } from "next";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import Providers from "./providers";

const espera = localFont({
  src: [
    {
      path: "../public/fonts/espera/Espera-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../public/fonts/espera/Espera-Italic.ttf",
      weight: "400",
      style: "italic",
    },
    {
      path: "../public/fonts/espera/Espera-Regular.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "../public/fonts/espera/Espera-Bold.ttf",
      weight: "600",
      style: "normal",
    },
    {
      path: "../public/fonts/espera/Espera-BoldItalic.ttf",
      weight: "600",
      style: "italic",
    },
    {
      path: "../public/fonts/espera/Espera-Bold.ttf",
      weight: "700",
      style: "normal",
    },
    {
      path: "../public/fonts/espera/Espera-BoldItalic.ttf",
      weight: "700",
      style: "italic",
    },
  ],
  variable: "--font-espera",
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
      className={`${espera.variable} h-full antialiased [text-rendering:optimizeLegibility]`}
      style={
        {
          "--font-dm-sans": "'DM Sans Variable', 'DM Sans', sans-serif",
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
