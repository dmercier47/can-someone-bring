import Link from "next/link";
import Sticker from "@/components/Sticker";
import { Wordmark, ui } from "@/components/ui";

export const metadata = { title: "Not found · Can Someone Bring" };

// Mostly reached from an old link to a party the host deleted.
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-4 pb-10">
      <nav className="flex h-11 items-center">
        <Wordmark />
      </nav>
      <div className="flex flex-1 flex-col justify-center py-10">
        <Sticker name="glasses" size={64} />
        <h1 className="mt-3 font-display tracking-[-0.015em] text-[36px] leading-[1.05]">This party&apos;s over.</h1>
        <p className="mt-3 text-[17px] text-muted">The link is old or the host took the list down. Check the invite for a new one.</p>
        <Link href="/" className={`${ui.pill} mt-8 w-full`}>
          Host your own
        </Link>
      </div>
    </main>
  );
}
