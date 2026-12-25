import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Anybody, Instrument_Sans } from "next/font/google";
import { clerkAppearance, clerkWords } from "@/components/clerk-appearance";
import "./globals.css";

const anybody = Anybody({ variable: "--font-anybody", subsets: ["latin"], axes: ["wdth"] });
const instrument = Instrument_Sans({ variable: "--font-instrument", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Ad Studio", template: "%s | Ad Studio" },
  description: "Shoot ads in a group chat. One product photo becomes finished ads.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${anybody.variable} ${instrument.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <ClerkProvider appearance={clerkAppearance} localization={clerkWords}>{children}</ClerkProvider>
      </body>
    </html>
  );
}
