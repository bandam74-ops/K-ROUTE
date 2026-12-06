import type { Metadata } from "next";
import AboutView from "@/views/AboutView";

export const metadata: Metadata = { title: "개발 현황" };

export default function Page() {
  return <AboutView />;
}
