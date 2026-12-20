import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSheetBySlug } from "@/lib/sheets";
import SignupBoard from "@/components/SignupBoard";
import Track from "@/components/Track";
import { askSentence, pickAsks } from "@/lib/asks";
import { shortDate, whenPhrase } from "@/lib/dates";
import { DEMO_SLUG } from "@/lib/demo";
import { ui, Wordmark } from "@/components/ui";
import { ArrowUpRightIcon } from "@/components/icons";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const sheet = await getSheetBySlug(slug);
  if (!sheet) return { title: "Can Someone Bring" };
  const when = whenPhrase(sheet.startsAt, sheet.timeZone);
  const ask = askSentence(pickAsks(sheet.categories, sheet.claims));
  const party = `${sheet.hostName}'s hosting ${sheet.title}`;
  // The preview image (opengraph-image.tsx) carries the full sentence; apps that skip it still get the words.
  return {
    title: `${sheet.title} · Can Someone Bring`,
    description: `${party} ${when}. ${ask}`,
    openGraph: { title: `${party} ${when}`, description: ask, siteName: "Can Someone Bring", type: "website" },
    twitter: { card: "summary_large_image" },
  };
}

export default async function GuestSheetPage({ params }: Props) {
  const { slug } = await params;
  const sheet = await getSheetBySlug(slug);
  if (!sheet) notFound();

  const demo = slug === DEMO_SLUG;
  const dateLabel = shortDate(sheet.startsAt, sheet.timeZone);

  return (
    <main className="mx-auto min-h-dvh w-full max-w-xl px-4 pt-4 pb-36">
      {/* The demo only. Real party pages are private links and are never tracked. */}
      {demo && <Track step="/s/demo" />}
      <nav className="flex h-11 items-center justify-between">
        {demo ? (
          <Wordmark />
        ) : (
          <span className="font-display text-[22px]">
            can someone bring<span className="text-accent">?</span>
          </span>
        )}
        {!demo && sheet.partifulUrl && (
          <a href={sheet.partifulUrl} className={ui.ghost}>
            Invite
            <ArrowUpRightIcon size={16} />
          </a>
        )}
      </nav>

      <SignupBoard
        sheet={sheet}
        demo={demo}
        when={whenPhrase(sheet.startsAt, sheet.timeZone)}
        dateLabel={dateLabel}
      />

      <footer className="mt-4 text-center text-[12px] text-faint">
        <Link href="/" className="inline-flex h-11 items-center gap-1 px-2">
          Made with <span className="font-display text-[15px] text-muted">can someone bring?</span>
        </Link>
      </footer>
    </main>
  );
}
