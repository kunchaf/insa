import "./globals.css";
import type { Metadata } from "next";
import { SessionProvider } from "./components/SessionProvider";
import ChatWidget from "./components/ChatWidget";

export const metadata: Metadata = {
  title: "CSRARS - Cyber Security Risk Analysis & Reporting System",
  description: "cybersecurity risk analysis and reporting",
  icons: {
    icon: "/logo2.png",
    shortcut: "/logo2.png",
    apple: "/logo2.png",
  },
};

import { Toaster } from "sonner";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <SessionProvider>
          {children}
          <ChatWidget />
          <Toaster position="top-right" richColors closeButton />
        </SessionProvider>
      </body>
    </html>
  );
}


