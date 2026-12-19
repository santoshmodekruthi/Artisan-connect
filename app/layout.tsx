import type { Metadata } from "next";
import "./globals.css";
import { CoopProvider } from "@/context/CoopContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { AuthProvider } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import VoiceActionAgent from "@/components/cooperative/VoiceActionAgent";

export const metadata: Metadata = {
  title: "Artisan Connect",
  description:
    "Artisan Connect — Connect with verified local electricians, plumbers, carpenters, caregivers, and skilled professionals near you.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Noto+Sans+Telugu:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="bg-[#F8F7F2] font-body text-[#1F2937] antialiased">
        <LanguageProvider>
          <AuthProvider>
            <CartProvider>
              <CoopProvider>
                {children}
                <VoiceActionAgent />
              </CoopProvider>
            </CartProvider>
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
