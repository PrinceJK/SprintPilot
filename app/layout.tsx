import type { Metadata } from "next";
import "./globals.css";
const revision = process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA;

export const metadata: Metadata = {
  other: revision ? { "sprintpilot-revision": revision } : {},
  title: "SprintPilot",
  description:
    "Turn requirements into reviewable stories, plan your sprint and draft release notes.",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
