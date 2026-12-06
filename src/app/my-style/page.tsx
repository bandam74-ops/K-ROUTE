import type { Metadata } from "next";
import MyStyleView from "@/views/MyStyleView";

export const metadata: Metadata = { title: "MY STYLE" };

export default function Page() {
  return <MyStyleView />;
}
