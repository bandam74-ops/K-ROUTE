import type { Metadata } from "next";
import MyPickView from "@/views/MyPickView";

export const metadata: Metadata = { title: "MY PICK" };

export default function Page() {
  return <MyPickView />;
}
