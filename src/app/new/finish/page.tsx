import { Wordmark } from "@/components/ui";
import { currentUser } from "@/lib/supabase/server";
import FinishParty from "./FinishParty";

export const metadata = { title: "Saving your party · Can Someone Bring", robots: { index: false } };

/** Right after sign-in: moves the party from this browser into the host's account. */
export default async function FinishPage() {
  const user = await currentUser();
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-4 pb-10">
      <nav className="flex h-11 items-center">
        <Wordmark />
      </nav>
      <div className="flex flex-1 flex-col justify-center py-10">
        <FinishParty email={user?.email ?? ""} />
      </div>
    </main>
  );
}
