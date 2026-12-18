import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "../components/layout/AppShell";
import { SandField } from "../components/layout/SandField";

export const metadata: Metadata = { title: "ContextBridge — Team memory, carried forward", description: "A living knowledge base for the people building what comes next." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><SandField/><AppShell>{children}</AppShell></body></html>;
}
