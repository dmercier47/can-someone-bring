import { HostNav } from "@/components/ui";
import Track from "@/components/Track";
import DraftList from "./DraftList";

export const metadata = { title: "Your list · Can Someone Bring" };

/** The list for a party that isn't saved yet. It's all in this browser (see lib/draft.ts). */
export default function DraftListPage() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-xl px-4 pt-4 pb-36">
      <Track step="/new/list" />
      <HostNav href="/" />
      <DraftList />
    </main>
  );
}
