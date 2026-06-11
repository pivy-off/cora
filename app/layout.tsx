import type { Metadata, Viewport } from "next";
import { CoraErrorInstrumentation } from "@/components/CoraErrorInstrumentation";
import "@/styles/globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  ),
  title: "Cora — Voice-first AI for real work",
  description:
    "A better Siri for completing workflows. Draft emails, follow up with context, and review before you send.",
  applicationName: "Cora",
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
  openGraph: {
    title: "Cora — Voice-first AI for real work",
    description:
      "Tap the orb. Say what you need. Cora drafts it — you review and send.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#9ec5e8",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="cora-gradient-bg antialiased">
        <CoraErrorInstrumentation />
        {children}
      </body>
    </html>
  );
}
