"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import HostBoard from "@/app/sheets/[id]/HostBoard";
import ScrollToTop from "@/app/sheets/[id]/ScrollToTop";
import { ArrowLeftIcon } from "@/components/icons";
import { ui } from "@/components/ui";
import { fromLocalInput, shortDateTime } from "@/lib/dates";
import { isSaved, loadDraft, markAsked, storeDraft, type DraftParty } from "@/lib/draft";
import { cleanCategory, MAX_CATEGORIES, type DraftCategory } from "@/lib/party-input";
import type { Claim } from "@/lib/types";

const NO_CLAIMS: Claim[] = [];

export default function DraftList() {
  const router = useRouter();
  const [draft, setDraft] = useState<DraftParty | null>(null);
  // While a category is open, its changes aren't in the draft yet, so hide the way forward.
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const saved = loadDraft();
    if (saved) setDraft(saved);
    else router.replace("/new");
  }, [router]);

  if (!draft) return null;

  function update(categories: DraftParty["categories"]) {
    const next = { ...draft!, categories, edited: true };
    if (isSaved(next.id)) return { error: "This party's already saved. Open it from Your parties." };
    if (!storeDraft(next)) return { error: "Couldn't save. Try again?" };
    setDraft(next);
    return {};
  }

  async function save(cat: DraftCategory) {
    const res = cleanCategory(cat);
    if ("error" in res) return res;
    const list = draft!.categories;
    // Keep an item's sticker unless it was renamed.
    const before = new Map(list.flatMap((c) => c.slots).map((s) => [s.id, s]));
    const category = {
      ...res.category,
      slots: res.category.slots.map((s) => ({ ...s, sticker: before.get(s.id)?.name === s.name ? before.get(s.id)?.sticker : undefined })),
    };
    if (list.some((c) => c.id === cat.id)) return update(list.map((c) => (c.id === cat.id ? category : c)));
    if (list.length >= MAX_CATEGORIES) return { error: `That's the most a party can have: ${MAX_CATEGORIES} categories.` };
    return update([...list, category]);
  }

  async function remove(id: string) {
    if (draft!.categories.length <= 1) return { error: "A party needs at least one category." };
    return update(draft!.categories.filter((c) => c.id !== id));
  }

  async function reorder(ids: string[]) {
    return update([...draft!.categories].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)));
  }

  const { title, startsAt, timeZone, location } = draft.fields;
  const iso = fromLocalInput(startsAt, timeZone);

  return (
    <>
      <ScrollToTop />
      <Link href="/new" className="mt-4 inline-flex h-11 items-center gap-1.5 text-[14px] text-muted">
        <ArrowLeftIcon size={16} />
        Details
      </Link>
      <h1 className={`mt-1 ${ui.h1}`}>{title}</h1>
      <p className="mt-2 text-[14px] text-muted">
        {iso && shortDateTime(iso, timeZone)}
        {location && <> · {location}</>}
      </p>
      <p className="mt-6 mb-5 text-[15px]">Tap the pencil to change any category.</p>

      <HostBoard unsaved categories={draft.categories} claims={NO_CLAIMS} save={save} remove={remove} reorder={reorder} onEditing={setEditing} />

      {!editing && (
        <div className="animate-pop-in bottom-safe fixed left-1/2 z-20 w-[calc(100%-2rem)] max-w-[34rem] -translate-x-1/2">
          <div className="flex min-h-14 items-center gap-3 rounded-2xl bg-ink py-2 pr-2 pl-5 text-pill-ink shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
            <p className="min-w-0 flex-1 truncate text-[15px]">Not saved yet</p>
            {/* Signed out, this goes through sign-in first (see middleware). */}
            <Link
              href="/new/finish"
              prefetch={false}
              onClick={markAsked}
              className="flex h-11 shrink-0 items-center rounded-full bg-accent px-5 text-[14px] text-accent-ink transition-transform active:scale-95"
            >
              Save and get your link
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
