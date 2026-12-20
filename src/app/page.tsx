import Image from "next/image";
import Link from "next/link";
import { currentUser } from "@/lib/supabase/server";
import { ui, Wordmark } from "@/components/ui";
import Track from "@/components/Track";
import type { CategoryColor } from "@/lib/types";
import arrival from "@/images/arrival.jpg";

type Ask = { text: string; color: CategoryColor };

/** The photo below answers the first two, so keep them in step with it. */
const ASKS: [Ask, Ask, Ask] = [
  { text: "natural wine", color: "tomato" },
  { text: "flowers", color: "pink" },
  { text: "a cake", color: "yellow" },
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

export default async function Home() {
  const user = await currentUser();
  const [a, b, c] = ASKS;

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-4 pt-4 pb-12 lg:max-w-5xl">
      <Track step="/" />
      <nav className="relative z-10 flex h-11 items-center justify-between">
        <Wordmark />
        <Link href={user ? "/dashboard" : "/login"} className="h-11 px-2 text-[14px] leading-[44px] text-ink">
          {user ? "Your parties" : "Sign in"}
        </Link>
      </nav>

      <div className="lg:grid lg:flex-1 lg:grid-cols-2 lg:items-center lg:gap-8">
        {/* Phones: starts behind the nav and fades out under the headline. Wide screens: sits on the right. */}
        <div className="-mx-4 -mt-[60px] lg:order-2 lg:mx-0 lg:mt-0">
          <Image
            src={arrival}
            alt="A guest at the door, holding out a bottle of natural wine and a bouquet of pink flowers"
            sizes="(min-width: 1024px) 480px, (min-width: 640px) 576px, 100vw"
            priority
            className="photo-fade h-auto w-full"
          />
        </div>

        <div className="relative -mt-20 lg:mt-0">
          <h1 className="font-display text-[46px] leading-[1.05] text-faint">
            You&apos;re hosting. Can someone bring <Highlight ask={a} />, <Highlight ask={b} /> and <Highlight ask={c} />?
          </h1>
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
        </div>
      </div>
    </main>
  );
}
