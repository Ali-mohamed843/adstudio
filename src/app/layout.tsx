import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import { clerkAppearance } from "@/components/clerk-appearance";
import "./globals.css";

const schibsted = Schibsted_Grotesk({ variable: "--font-schibsted", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Ad Studio", template: "%s | Ad Studio" },
  description: "Turn one product photo into finished ads.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${schibsted.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <ClerkProvider appearance={clerkAppearance}>{children}</ClerkProvider>
      </body>
    </html>
  );
}
