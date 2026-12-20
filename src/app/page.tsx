import Link from "next/link";
import { currentUser } from "@/lib/supabase/server";
import { ui, Wordmark } from "@/components/ui";
import Sticker from "@/components/Sticker";
import { PlusIcon } from "@/components/icons";
import type { CategoryColor } from "@/lib/types";

type Ask = { text: string; color: CategoryColor };

/** Hero examples, one set picked per visit. Only things a host would really ask for. */
const HEROES: [Ask, Ask, Ask][] = [
  [
    { text: "dirty martini olives", color: "mint" },
    { text: "a bouquet", color: "pink" },
    { text: "more ice", color: "blue" },
  ],
  [
    { text: "something sparkling", color: "yellow" },
    { text: "the good cheese", color: "tomato" },
    { text: "candles", color: "pink" },
  ],
  [
    { text: "natural wine", color: "pink" },
    { text: "a disco ball", color: "blue" },
    { text: "a baguette", color: "yellow" },
  ],
  [
    { text: "tinned fish", color: "blue" },
    { text: "flowers for the table", color: "mint" },
    { text: "a cake", color: "yellow" },
  ],
];

function Highlight({ ask }: { ask: Ask }) {
  // Short asks stay on one line so the underline isn't cut in two; longer ones may wrap on small phones.
  const oneLine = ask.text.length <= 12 ? "whitespace-nowrap" : "";
  return (
    <span className={`marker ${oneLine}`} style={{ "--hl": `var(--cat-${ask.color})` } as React.CSSProperties}>
      {ask.text}
    </span>
  );
}

/** A slice of a real list, so the page shows the product. The whole thing opens the demo. */
function SampleList() {
  const row = "flex min-h-14 items-center justify-between gap-3 border-t border-cat-hair py-2.5";
  return (
    <Link href="/s/demo" aria-label="See a demo list" className="-mx-4 mt-12 block text-cat-ink sm:mx-0 sm:overflow-hidden sm:rounded-[20px]">
      <div className="bg-cat-pink px-5 pt-5 pb-2">
        <p className="flex items-center gap-2.5 pb-2 font-display text-[31px] leading-tight">
          <Sticker name="wine" size={36} className="-ml-0.5" />
          Drinks
        </p>
        <p className={row}>
          <span className="text-[16px]">Natural wine</span>
          <span className="text-[13px] text-cat-muted">Ana</span>
        </p>
        <p className={row}>
          <span className="text-[16px]">Martini kit</span>
          <span className="text-[13px] text-cat-muted">Rae</span>
        </p>
      </div>
      <div className="bg-cat-mint px-5 pt-5 pb-2">
        <p className="flex items-center gap-2.5 pb-2 font-display text-[31px] leading-tight">
          <Sticker name="bouquet" size={36} className="-ml-0.5" />
          For the table
        </p>
        <p className={row}>
          <span className="text-[16px]">Candles</span>
          <span className="flex h-9 items-center gap-1 rounded-full bg-cat-ink pr-3.5 pl-2.5 text-[13px] text-white">
            <PlusIcon size={15} strokeWidth={2.2} />
            I&apos;ll bring it
          </span>
        </p>
      </div>
    </Link>
  );
}

export default async function Home() {
  const user = await currentUser();
  const [a, b, c] = HEROES[Math.floor(Math.random() * HEROES.length)];

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-4 pt-4 pb-12">
      <nav className="flex h-11 items-center justify-between">
        <Wordmark />
        <Link href={user ? "/dashboard" : "/login"} className="h-11 px-2 text-[14px] leading-[44px] text-muted">
          {user ? "Your parties" : "Sign in"}
        </Link>
      </nav>

      <div className="flex flex-1 flex-col justify-center py-12">
        <p className="font-display text-[46px] leading-[1.05] text-faint">
          You&apos;re hosting. Can someone bring <Highlight ask={a} />, <Highlight ask={b} /> and <Highlight ask={c} />?
        </p>
        <p className="mt-5 text-lg text-muted">
          Make a list, drop the link in your Partiful, and let your people claim it. Guests don&apos;t need an account.
        </p>
        <div className="mt-8 grid gap-2 sm:flex">
          <Link href="/new" className={ui.pill}>
            Plan a party
          </Link>
          <Link href="/s/demo" className={ui.pillOutline}>
            See a demo
          </Link>
        </div>
        <SampleList />
      </div>
    </main>
  );
}
