import type { Metadata } from "next";
import { getCurrentUser } from "@/server/auth";
import { listFolders } from "@/server/picks";
import MyPickView from "@/views/MyPickView";

export const metadata: Metadata = { title: "MY PICK" };

export default async function Page() {
  const user = await getCurrentUser();
  const folders = user ? await listFolders(user.id) : null;
  return <MyPickView initialFolders={folders} />;
}
