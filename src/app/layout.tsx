import type { Metadata } from "next";
import { Manrope, Space_Grotesk } from "next/font/google";
import "./globals.css";

const bodyFont = Manrope({
  subsets: ["latin"],
  variable: "--font-body",
});

const headingFont = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-heading",
});

export const metadata: Metadata = {
  title: "Food Token & Payment Collection",
  description: "Employee meal selection, payment QR, and HR verification platform.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${bodyFont.variable} ${headingFont.variable}`}>
      <body className="flex min-h-screen flex-col bg-slate-50">
        <div className="flex-1">{children}</div>
        <footer className="py-8 text-center text-sm font-medium text-slate-500">
          Made with ❤️ by{" "}
          <a
            href="https://www.linkedin.com/in/anurag-padhi/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-900 underline decoration-slate-300 underline-offset-2 transition hover:text-amber-700 hover:decoration-amber-500"
          >
            Anurag Padhi
          </a>
        </footer>
      </body>
    </html>
  );
}
