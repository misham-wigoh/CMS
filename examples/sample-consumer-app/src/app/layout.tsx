import type { Metadata } from "next";
import { Navbar } from "@/components/navbar";
import "./globals.css";

/**
 * Metadata configuration for the consumer sample app.
 */
export const metadata: Metadata = {
  title: "Ledger Consumer Sample Blog",
  description: "Next.js consumer application reading content from Ledger CMS Delivery API",
};

/**
 * Root layout component wrapping all pages with consistent typography,
 * navigation header, and standard footer.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#f8f9fb] text-[#0f1419]">
        <Navbar />
        <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8">
          {children}
        </main>
        <footer className="border-t border-gray-200 bg-white py-6 mt-12 text-center text-xs text-gray-500">
          <div className="max-w-5xl mx-auto px-4">
            Powered by Ledger Headless CMS &bull; Delivery API Consumer
          </div>
        </footer>
      </body>
    </html>
  );
}
