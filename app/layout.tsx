import type { Metadata } from "next";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "Cora — Your personal AI command layer",
  description:
    "Voice-first personal AI that helps you complete real workflows. Siri can't do this. Cora can.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="cora-gradient-bg antialiased">{children}</body>
    </html>
  );
}
