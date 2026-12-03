import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Save a job | GhostAI",
  robots: { index: false, follow: false },
};

export default function SaveJobLayout({ children }: { children: React.ReactNode }) {
  return children;
}
