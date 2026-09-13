import type { Metadata } from "next";
import "./globals.css";
import { APP_NAME } from "@/types/chat";

export const metadata: Metadata = {
  title: APP_NAME,
  description: "A modern multimodal AI chatbot for chat, image generation, and image analysis.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
