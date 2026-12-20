"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ownsParty, saveDraftParty } from "../actions";
import { ui } from "@/components/ui";
import Sticker from "@/components/Sticker";
import { askedRecently, justSavedId, loadDraft, markAsked, markSaved, markSent, onlyVersionSent, storeDraft, type DraftParty } from "@/lib/draft";
import { uuid } from "@/lib/uuid";

type State =
  | { kind: "saving" }
  /** Opened without tapping save first, e.g. from a link someone sent. Ask before saving to this account. */
  | { kind: "confirm" }
  | { kind: "missing" }
  | { kind: "failed"; error: string }
  /** An earlier try did save, and more than one version was sent. */
  | { kind: "older"; draft: DraftParty };

const quietLink = "mt-2 flex h-11 w-full items-center justify-center text-[14px] text-muted underline underline-offset-2";

export default function FinishParty({ email }: { email: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "saving" });
  const started = useRef(false);

  const save = useCallback(async (tapped = false) => {
    const found = loadDraft();
    if (!found) {
      // Swiping back after a save lands here again: go to the party, not to an error.
      const saved = justSavedId();
      if (!saved) return setState({ kind: "missing" });
      // It may be gone, or saved by someone else who uses this device.
      const mine = await ownsParty(saved).catch(() => false);
      return router.replace(mine ? `/sheets/${saved}` : "/dashboard");
    }
    if (!tapped && !askedRecently(found)) return setState({ kind: "confirm" });
    setState({ kind: "saving" });
    const draft = markSent(found);
    const res = await saveDraftParty({ id: draft.id, fields: draft.fields, categories: draft.categories }).catch(() => ({ error: "Couldn't create the party. Try again?" }));
    if ("error" in res) return setState({ kind: "failed", error: res.error });
    // Check the record from before this try: without one, we can't tell which version was saved.
    if (res.existed && !onlyVersionSent(found)) return setState({ kind: "older", draft });
    // Only now is it safe to let go of this browser's copy.
    markSaved(draft);
    router.replace(`/sheets/${res.id}?new=saved`);
  }, [router]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    save();
  }, [save]);

  function saveNow() {
    markAsked();
    save(true);
  }

  function openSaved(draft: DraftParty) {
    markSaved(draft);
    router.replace(`/sheets/${draft.id}`);
  }

  function saveAsNew(draft: DraftParty) {
    // Store the new copy before letting go of the old one.
    if (!storeDraft({ ...draft, id: uuid(), sent: undefined })) return setState({ kind: "failed", error: "This browser couldn't keep your changes." });
    markSaved(draft);
    saveNow();
  }

  if (state.kind === "saving") {
    return (
      <div className="text-center" aria-live="polite">
        <Sticker name="party" size={72} className="mx-auto" />
        <h1 className="mt-4 font-display text-[38px] leading-tight">Saving your party…</h1>
      </div>
    );
  }
  if (state.kind === "confirm") {
    return (
      <div>
        <h1 className="font-display text-[46px] leading-[1.02]">Save your party</h1>
        <p className="mt-3 text-[17px] text-muted">
          You&apos;re signed in as
          <span className="block wrap-anywhere text-ink">{email}</span>
        </p>
        <button type="button" onClick={saveNow} className={`${ui.pill} mt-8 w-full`}>
          Save and get your link
        </button>
        <Link href="/new/list" className={quietLink}>
          Back to the list
        </Link>
      </div>
    );
  }
  if (state.kind === "missing") {
    return (
      <div>
        <h1 className="font-display text-[46px] leading-[1.02]">Your list didn&apos;t make it here</h1>
        <p className="mt-3 text-[17px] text-muted">Open the browser you started in and tap Save again. We&apos;ll send a fresh code.</p>
        <Link href="/dashboard" className={`${ui.pill} mt-8 w-full`}>
          Your parties
        </Link>
        <Link href="/new" className={quietLink}>
          Start a new one
        </Link>
      </div>
    );
  }
  if (state.kind === "older") {
    const { draft } = state;
    return (
      <div>
        <h1 className="font-display text-[46px] leading-[1.02]">This party&apos;s already saved</h1>
        <p className="mt-3 text-[17px] text-muted">It may be missing your latest changes.</p>
        <button type="button" onClick={() => openSaved(draft)} className={`${ui.pill} mt-8 w-full`}>
          Open it
        </button>
        <button type="button" onClick={() => saveAsNew(draft)} className={quietLink}>
          Save my changes as a new party
        </button>
      </div>
    );
  }
  return (
    <div>
      <h1 className="font-display text-[46px] leading-[1.02]">That didn&apos;t save</h1>
      <p className="mt-3 text-[17px] text-muted">{state.error} Your list is still here.</p>
      <button type="button" onClick={saveNow} className={`${ui.pill} mt-8 w-full`}>
        Try again
      </button>
      <Link href="/new/list" className={quietLink}>
        Back to the list
      </Link>
    </div>
  );
}
