"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { categoryColor, takenCount, type Category, type CategoryColor, type Claim, type Sheet, type Slot } from "@/lib/types";
import { guessSticker, type StickerKey } from "@/lib/stickers";
import { addGuestItem, claimSlot, dropClaim as dropClaimAction, sendClaimEmail } from "@/app/s/[slug]/actions";
import Sticker from "./Sticker";
import { CheckIcon, CloseIcon, LinkIcon, MinusIcon, PlusIcon } from "./icons";
import { ui } from "./ui";
import { useVisualViewport } from "@/lib/useVisualViewport";
import { NAME_KEY, addTokens, loadEmail, loadTokens, removeToken, saveEmail, takeFlash, type MyTokens } from "@/lib/guest-storage";
import { copyText } from "@/lib/clipboard";
import { editLinkUrl } from "@/lib/edit-link";
import { normalizeEmail, suggestEmail } from "@/lib/email";

import { CARD_BG } from "@/lib/colors";
const AVATAR_BG = [CARD_BG.pink, CARD_BG.yellow, CARD_BG.blue, CARD_BG.mint, CARD_BG.tomato];

type EmailState = "none" | "sending" | "sent" | "linked";
type Panel =
  | { kind: "claim"; slot: Slot; category: Category }
  | { kind: "custom" }
  | { kind: "guests" }
  | { kind: "done"; claimId: string; title: string; sticker: StickerKey; email: EmailState; cheer: string }
  | null;

// Confirmation heading after a claim; one is picked per claim.
const CHEERS = ["Perfect.", "Love that.", "Gorgeous.", "You're a dream.", "Divine."];

type GuestData = { guestName: string; dietaryNote?: string; guestEmail?: string };

function initial(name: string) {
  return name.trim().charAt(0).toUpperCase() || "?";
}

/** Stable color per guest name, so the same person keeps the same avatar color. */
function avatarBg(name: string) {
  let h = 0;
  for (const ch of name.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_BG[h % AVATAR_BG.length];
}

const STOP = new Set(["the", "and", "some", "with", "for", "bag", "bags", "of", "a", "an", "or"]);
function words(s: string) {
  return s
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((w) => w.replace(/s$/, ""))
    .filter((w) => w.length > 2 && !STOP.has(w));
}

// Mid-sentence item names: "Bring cheese or charcuterie", but keep acronyms like "IPA" or "QA olives" as typed.
function lowerFirst(s: string) {
  const firstWord = s.split(/\s/, 1)[0];
  return /[A-Z]/.test(firstWord.slice(1)) ? s : s.charAt(0).toLowerCase() + s.slice(1);
}

// A guest's "what exactly?" is their own words (often a brand, like "Fishwife"), so it stays as typed;
// only the host's item name is lowercased to sit mid-sentence.
function itemLabel(detail: string | null | undefined, slotName: string) {
  return detail || lowerFirst(slotName);
}

type Props = {
  sheet: Sheet;
  when: string;
  dateLabel: string;
  /** The public demo: claims stay in this tab, and the only extra action is planning a party. */
  demo?: boolean;
};

export default function SignupBoard({ sheet, when, dateLabel, demo = false }: Props) {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>(sheet.categories);
  const [claims, setClaims] = useState<Claim[]>(sheet.claims);
  const [tokens, setTokens] = useState<MyTokens>({});
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [panel, setPanel] = useState<Panel>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The server is the source of truth: adopt fresh data whenever the page re-renders with it.
  useEffect(() => {
    setCategories(sheet.categories);
    setClaims(sheet.claims);
  }, [sheet]);

  useEffect(() => {
    if (demo) return;
    try {
      setName(localStorage.getItem(NAME_KEY) ?? "");
    } catch {}
    setEmail(loadEmail());
    setTokens(loadTokens(sheet.slug));

    // Arrived through a private link: say so, or say the link was dead.
    const restored = takeFlash(sheet.slug);
    if (restored) {
      const slots = sheet.categories.flatMap((c) => c.slots);
      const labels = sheet.claims
        .filter((c) => restored.includes(c.id))
        .map((c) => itemLabel(c.detail, slots.find((sl) => sl.id === c.slotId)?.name || "something"));
      setToast(labels.length ? `Welcome back. You're on ${labels.join(", ")}.` : "That one's already off the list.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet.slug]);

  // Pick up other guests' claims when someone comes back to the tab.
  useEffect(() => {
    if (demo) return; // a refresh would wipe the visitor's demo claims
    const onVisible = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [router, demo]);

  const mine = useMemo(() => Object.keys(tokens), [tokens]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const claimsBySlot = useMemo(() => {
    const m = new Map<string, Claim[]>();
    for (const c of claims) m.set(c.slotId, [...(m.get(c.slotId) ?? []), c]);
    return m;
  }, [claims]);

  const openCount = (s: Slot) => Math.max(0, s.quantity - takenCount(claimsBySlot.get(s.id) ?? []));
  const allSlots = categories.flatMap((c) => c.slots);
  const stillNeeded = allSlots.reduce((n, s) => n + openCount(s), 0);
  const myClaims = claims.filter((c) => mine.includes(c.id));
  const guests = [...new Set(claims.map((c) => c.guestName))];

  // Up to three open items for the header sentence, taken round-robin across categories for variety.
  const asks = useMemo(() => {
    const queues = categories.map((c, idx) =>
      c.slots
        .filter((s) => s.quantity - takenCount(claimsBySlot.get(s.id) ?? []) > 0)
        .map((s) => ({ slot: s, color: categoryColor(c, idx) })),
    );
    const out: { slot: Slot; color: CategoryColor }[] = [];
    for (let i = 0; out.length < 3 && queues.some((q) => q.length > i); i++) {
      for (const q of queues) {
        if (q[i] && out.length < 3) out.push({ slot: q[i].slot, color: q[i].color });
      }
    }
    return out;
  }, [categories, claimsBySlot]);

  function rememberName(n: string) {
    setName(n);
    try {
      localStorage.setItem(NAME_KEY, n);
    } catch {}
  }

  function rememberEmail(e: string) {
    setEmail(e);
    saveEmail(e);
  }

  /** Show the confirmation now; the email goes out on the side and only updates the line under the button. */
  function finishClaim(claimId: string, editToken: string, emailed: boolean, title: string, stickerKey: StickerKey) {
    setPanel({ kind: "done", claimId, title, sticker: stickerKey, email: emailed ? "sending" : "none", cheer: CHEERS[Math.floor(Math.random() * CHEERS.length)] });
    if (!emailed) return;
    const setEmailState = (email: EmailState) =>
      setPanel((p) => (p?.kind === "done" && p.claimId === claimId ? { ...p, email } : p));
    void sendClaimEmail(sheet.slug, claimId, editToken)
      .then((r) => setEmailState(r.ok ? r.data.status : "none"))
      .catch(() => setEmailState("none"));
  }

  async function addClaim(
    slotId: string,
    data: GuestData & { detail?: string; quantity: number },
    label: string,
    stickerKey: StickerKey,
  ) {
    const title = `${label}${data.quantity > 1 ? ` (${data.quantity})` : ""}`;
    if (demo) {
      const id = `demo-${Date.now()}`; // randomUUID needs https, and phones test over http
      setClaims((cs) => [...cs, { id, slotId, guestName: data.guestName, quantity: data.quantity }]);
      setTokens((t) => ({ ...t, [id]: "demo" }));
      setName(data.guestName);
      finishClaim(id, "", false, title, stickerKey);
      return;
    }
    setBusy(true);
    const res = await claimSlot(sheet.slug, slotId, data);
    setBusy(false);
    if (!res.ok) {
      setToast(res.error);
      setPanel(null);
      router.refresh();
      return;
    }
    const { guestEmail, ...shown } = data;
    const claim: Claim = { id: res.data.claimId, slotId, ...shown };
    setClaims((cs) => [...cs, claim]);
    setTokens(addTokens(sheet.slug, { [claim.id]: res.data.editToken }));
    rememberName(data.guestName);
    rememberEmail(guestEmail ?? "");
    finishClaim(claim.id, res.data.editToken, res.data.emailed, title, stickerKey);
    router.refresh();
  }

  async function dropClaim(id: string) {
    const token = tokens[id];
    if (!token) return;
    const prev = claims;
    setClaims((cs) => cs.filter((c) => c.id !== id)); // optimistic
    if (demo) {
      setToast("All good. It's back up for grabs.");
      return;
    }
    const res = await dropClaimAction(sheet.slug, id, token);
    if (!res.ok) {
      setClaims(prev);
      setToast(res.error);
      return;
    }
    setTokens(removeToken(sheet.slug, id));
    setToast("All good. It's back up for grabs.");
    router.refresh();
  }

  async function addCustom(categoryId: string, itemName: string, data: GuestData) {
    setBusy(true);
    const res = await addGuestItem(sheet.slug, categoryId, itemName, data);
    setBusy(false);
    if (!res.ok) {
      setToast(res.error);
      return;
    }
    const slot: Slot = { id: res.data.slotId, name: itemName, quantity: 1, createdByGuest: true };
    setCategories((cats) => cats.map((c) => (c.id === categoryId ? { ...c, slots: [...c.slots, slot] } : c)));
    const { guestEmail, ...shown } = data;
    setClaims((cs) => [...cs, { id: res.data.claimId, slotId: slot.id, quantity: 1, ...shown }]);
    setTokens(addTokens(sheet.slug, { [res.data.claimId]: res.data.editToken }));
    rememberName(data.guestName);
    rememberEmail(guestEmail ?? "");
    finishClaim(res.data.claimId, res.data.editToken, res.data.emailed, itemName, guessSticker(itemName) ?? categories.find((c) => c.id === categoryId)?.sticker ?? "plate");
    router.refresh();
  }

  function findSimilar(text: string): string | null {
    const target = new Set(words(text));
    if (!target.size) return null;
    const shared = (s: string) => new Set(words(s).filter((w) => target.has(w))).size;
    // Closest match wins ("natural wine" → the Natural wine item, not Ana's orange wine);
    // on a tie, point at the item on the list rather than a guest's note.
    let best: { score: number; text: string } | null = null;
    const consider = (score: number, text: string) => {
      if (score > 0 && (!best || score > best.score)) best = { score, text };
    };
    for (const slot of allSlots) {
      consider(shared(slot.name), `${slot.name} is already on the list.`);
      for (const c of claimsBySlot.get(slot.id) ?? []) {
        if (c.detail) consider(shared(c.detail), `${c.guestName} is already bringing ${c.detail}.`);
      }
    }
    return (best as { text: string } | null)?.text ?? null;
  }

  function claimLabel(c: Claim) {
    return c.detail || allSlots.find((s) => s.id === c.slotId)?.name || "something";
  }

  return (
    <>
      {demo && <p className="mt-5 -mb-2 border-l-2 border-accent pl-3 text-[14px] text-muted">Just a demo. Claim something.</p>}

      {/* Header sentence: the product's name, in action. Open items get a marker highlight in their category color. */}
      <h1 className="mt-7 font-display text-[38px] leading-[1.1] text-faint">
        {sheet.hostName}&apos;s hosting <span className="text-ink">{sheet.title}</span> {when}.{" "}
        {asks.length > 0 ? (
          <>
            Can someone bring{" "}
            {asks.map((a, i) => (
              <Fragment key={a.slot.id}>
                {i > 0 && (i === asks.length - 1 ? " or " : ", ")}
                <span className="marker" style={{ "--hl": `var(--cat-${a.color})` } as React.CSSProperties}>
                  {lowerFirst(a.slot.name)}
                </span>
              </Fragment>
            ))}
            ?
          </>
        ) : (
          <>
            <span className="marker">The table is set.</span> Just bring yourself.
          </>
        )}
      </h1>

      <p className="mt-3 text-[14px] text-muted">
        {dateLabel}
        {sheet.location && <> · {sheet.location}</>}
      </p>

      <div className="mt-7 mb-6 flex items-end justify-between gap-4">
        <p className="flex items-baseline gap-2.5">
          {/* Big number in the sans, as a light contrast to the heavy headline. */}
          <span className="text-[60px] leading-[0.75] tracking-[-0.04em] tabular-nums">{stillNeeded}</span>
          <span className="text-[14px] text-muted">still needed</span>
        </p>
        {guests.length > 0 && (
          <button
            type="button"
            onClick={() => setPanel({ kind: "guests" })}
            className="-mr-2 flex min-h-11 items-center gap-2 rounded-xl px-2 text-[13px] text-muted active:bg-surface"
          >
            <div className="flex">
              {guests.slice(0, 4).map((g) => (
                <span
                  key={g}
                  className={`-ml-2 grid size-7 place-items-center rounded-full border-2 border-bg text-[11px] text-cat-ink first:ml-0 ${avatarBg(g)}`}
                >
                  {initial(g)}
                </span>
              ))}
            </div>
            {/* Who's bringing something, not who's attending: RSVPs live in Partiful. */}
            {guests.length} bringing
          </button>
        )}
      </div>

      {sheet.hostNote && (
        <p className="mb-7 border-l-2 border-ink pl-4 text-[15px] leading-relaxed text-ink/80">
          <span className="text-muted">{sheet.hostName} · </span>
          {sheet.hostNote}
        </p>
      )}

      {/* Category bands: full width on phones, every band open, one continuous scroll */}
      <div className="-mx-4 sm:mx-0 sm:grid sm:gap-3">
        {categories.map((cat, idx) => {
          const open = cat.slots.reduce((n, s) => n + openCount(s), 0);
          return (
            <section
              key={cat.id}
              aria-labelledby={`h-${cat.id}`}
              className={`px-5 pt-5 pb-2 text-cat-ink sm:rounded-[20px] ${CARD_BG[categoryColor(cat, idx)]}`}
            >
              <div className="flex items-center gap-2.5 pb-2">
                <Sticker name={cat.sticker} size={36} className="-ml-0.5" />
                <h2 id={`h-${cat.id}`} className="flex-1 font-display text-[31px] leading-tight">
                  {cat.name}
                </h2>
                <span className={`${ui.eyebrow} text-cat-muted`}>{open > 0 ? `${open} open` : "All set"}</span>
              </div>
              <ul>
                {cat.slots.map((slot) => (
                  <SlotRow
                    key={slot.id}
                    slot={slot}
                    claims={claimsBySlot.get(slot.id) ?? []}
                    mine={mine}
                    onClaim={() => setPanel({ kind: "claim", slot, category: cat })}
                    onDrop={dropClaim}
                  />
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      {/* Floating action: "something else", and what you're bringing once you've claimed */}
      {demo ? (
        <div className="animate-pop-in bottom-safe fixed left-1/2 z-20 w-[calc(100%-2rem)] max-w-[34rem] -translate-x-1/2">
          <div className="flex min-h-14 items-center gap-3 rounded-2xl bg-ink py-2 pr-2 pl-5 text-pill-ink shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
            <p className="min-w-0 flex-1 truncate text-[15px]">Having people over?</p>
            <Link
              href="/new"
              className="flex h-11 shrink-0 items-center rounded-full bg-accent px-5 text-[14px] text-accent-ink transition-transform active:scale-95"
            >
              Plan a party
            </Link>
          </div>
        </div>
      ) : (sheet.allowGuestItems || myClaims.length > 0) && (
        <div className="animate-pop-in bottom-safe fixed left-1/2 z-20 w-[calc(100%-2rem)] max-w-[34rem] -translate-x-1/2">
          <div className="flex min-h-14 items-center gap-3 rounded-2xl bg-ink py-2 pr-2 pl-5 text-pill-ink shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
            {myClaims.length > 0 ? (
              <p className="min-w-0 flex-1 leading-tight">
                <span className="block text-[12px] text-pill-ink/60">You&apos;re bringing</span>
                <span className="block truncate text-[15px]">{myClaims.map(claimLabel).join(", ")}</span>
              </p>
            ) : sheet.allowGuestItems ? (
              // The whole bar opens the add form, not just the plus.
              <button type="button" onClick={() => setPanel({ kind: "custom" })} className="h-11 flex-1 text-left text-[15px]">
                Bring something else
              </button>
            ) : null}
            {myClaims.length > 0 && (
              <CopyMyLinkButton
                compact
                getUrl={() => editLinkUrl(location.origin, sheet.slug, myClaims.map((c) => tokens[c.id]))}
              />
            )}
            {sheet.allowGuestItems && (
              <button
                onClick={() => setPanel({ kind: "custom" })}
                className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-accent-ink active:scale-95"
                aria-label="Bring something else"
              >
                <PlusIcon size={20} strokeWidth={2.2} />
              </button>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="animate-fade-in fixed inset-x-0 top-4 z-50 mx-auto w-fit max-w-[90vw] rounded-xl bg-ink px-4 py-3 text-[14px] text-pill-ink shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
        >
          {toast}
        </div>
      )}

      {panel && (
        <BottomSheet
          onClose={() => setPanel(null)}
          title={
            panel.kind === "claim"
              ? `Bring ${lowerFirst(panel.slot.name)}`
              : panel.kind === "done"
                ? panel.cheer
                : panel.kind === "guests"
                  ? "Who's bringing what"
                  : "Bring something else"
          }
          sticker={panel.kind === "claim" ? (panel.slot.sticker ?? panel.category.sticker) : panel.kind === "done" ? panel.sticker : panel.kind === "guests" ? "glasses" : "plate"}
        >
          {panel.kind === "guests" ? (
            <ul className="pb-2">
              {guests.map((g) => {
                const theirs = claims.filter((c) => c.guestName === g);
                const isMe = theirs.some((c) => mine.includes(c.id));
                return (
                  <li key={g} className="flex items-start gap-3 border-t border-hair py-3 first:border-t-0">
                    <span className={`grid size-8 shrink-0 place-items-center rounded-full text-[12px] text-cat-ink ${avatarBg(g)}`}>{initial(g)}</span>
                    <p className="min-w-0 flex-1 leading-snug">
                      <span className="block text-[16px]">{isMe ? `${g} (you)` : g}</span>
                      <span className="block text-[14px] text-muted">
                        {theirs.map((c) => `${claimLabel(c)}${c.quantity > 1 ? ` ×${c.quantity}` : ""}`).join(", ")}
                      </span>
                    </p>
                  </li>
                );
              })}
            </ul>
          ) : panel.kind === "done" && demo ? (
            <>
              <p className="text-[17px] leading-snug">You&apos;re on {panel.title}.</p>
              {/* A new voice: above is what a guest sees, this band is us talking to the future host.
                  It covers the sheet's own side and bottom padding, so it reads as a separate layer. */}
              <div className="bleed-safe -mx-5 mt-7 bg-cat-yellow px-5 pt-6 text-cat-ink">
                <p className="font-display text-[31px] leading-tight text-balance">That&apos;s it for guests. Your turn to host.</p>
                <Link
                  href="/new"
                  className="mt-5 flex h-14 w-full items-center justify-center rounded-full bg-cat-ink px-7 text-[16px] text-white transition-transform active:scale-[0.98]"
                >
                  Plan a party
                </Link>
              </div>
            </>
          ) : panel.kind === "done" ? (
            <div className="pb-2">
              <p className="text-[17px] leading-snug">You&apos;re on {panel.title}.</p>
              <p role="status" className="mt-1 text-[15px] text-muted empty:hidden">
                {panel.email === "sending"
                  ? "Emailing you a link to change it."
                  : panel.email === "sent"
                    ? "We emailed you a link to change it."
                    : panel.email === "linked"
                      ? "The link in your inbox covers this too."
                      : "Save your link to change or drop this later."}
              </p>
              {panel.email === "none" ? (
                <>
                  <CopyMyLinkButton
                    label="Copy your link"
                    getUrl={() => editLinkUrl(location.origin, sheet.slug, myClaims.map((c) => tokens[c.id]))}
                  />
                  <button type="button" onClick={() => setPanel(null)} className="mt-1 h-12 w-full text-[16px] text-muted">
                    Back to the list
                  </button>
                </>
              ) : (
                <button type="button" autoFocus onClick={() => setPanel(null)} className={`${ui.pill} mt-5 w-full`}>
                  Done
                </button>
              )}
            </div>
          ) : panel.kind === "claim" ? (
            <ClaimForm
              busy={busy}
              key={panel.slot.id}
              nameOnly={demo}
              slot={panel.slot}
              open={openCount(panel.slot)}
              defaultName={name}
              defaultEmail={email}
              onSubmit={(d) => addClaim(panel.slot.id, d, itemLabel(d.detail, panel.slot.name), panel.slot.sticker ?? panel.category.sticker)}
            />
          ) : (
            <CustomForm
              busy={busy}
              categories={categories}
              defaultName={name}
              defaultEmail={email}
              findSimilar={findSimilar}
              onSubmit={(catId, item, d) => addCustom(catId, item, d)}
            />
          )}
        </BottomSheet>
      )}
    </>
  );
}

function SlotRow({
  slot,
  claims,
  mine,
  onClaim,
  onDrop,
}: {
  slot: Slot;
  claims: Claim[];
  mine: string[];
  onClaim: () => void;
  onDrop: (id: string) => void;
}) {
  const open = slot.quantity - takenCount(claims);
  const full = open <= 0;
  const myClaim = claims.find((c) => mine.includes(c.id));

  // Second line: who's on it (and what), how many are left, or the host's note.
  const who = claims.map((c) => {
    const person = `${mine.includes(c.id) ? "You" : c.guestName}${c.quantity > 1 ? ` ×${c.quantity}` : ""}`;
    return c.detail ? `${person}: ${c.detail}` : person;
  });
  const sub = [
    ...(slot.quantity > 1 && !full ? [`${open} of ${slot.quantity} left`] : []),
    ...(claims.length && !full ? who : []),
    ...(full && claims.length ? claims.filter((c) => c.detail).map((c) => c.detail as string) : []),
    ...(!claims.length && slot.note ? [slot.note] : []),
  ].join(" · ");

  return (
    <li className="flex min-h-16 items-center gap-3 border-t border-cat-hair py-2.5">
      <div className="min-w-0 flex-1">
        <p className={`text-[16px] leading-snug ${full && !myClaim ? "text-cat-muted" : ""}`}>{slot.name}</p>
        {sub && <p className="text-[13px] leading-snug text-cat-muted">{sub}</p>}
      </div>

      {myClaim ? (
        <span className="flex shrink-0 items-center gap-2">
          <span className="text-[13px] text-cat-muted">{myClaim.quantity > 1 ? `You ×${myClaim.quantity}` : "You"}</span>
          <button onClick={() => onDrop(myClaim.id)} className="h-11 rounded-full border border-cat-hair px-3.5 text-[13px]">
            Undo
          </button>
        </span>
      ) : full ? (
        <span className="flex shrink-0 items-center gap-2 text-[13px] text-cat-muted" aria-label={`Covered by ${claims.map((c) => c.guestName).join(" and ")}`}>
          <span className="flex">
            {claims.slice(0, 3).map((c) => (
              <span key={c.id} className="-ml-1.5 grid size-6 place-items-center rounded-full border-2 border-white/70 bg-white text-[11px] text-cat-ink first:ml-0">
                {initial(c.guestName)}
              </span>
            ))}
          </span>
          {claims.length === 1 ? claims[0].guestName : `${claims.length} people`}
        </span>
      ) : (
        <button
          onClick={onClaim}
          className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-cat-ink pr-3.5 pl-2.5 text-[13px] text-white transition-transform active:scale-95"
          aria-label={`I'll bring ${slot.name}`}
        >
          <PlusIcon size={15} strokeWidth={2.2} />
          {slot.quantity > 1 ? "I'll bring one" : "I'll bring it"}
        </button>
      )}
    </li>
  );
}

/**
 * Scrolls only the sheet so `el` (plus its helper text below) is in view. scrollIntoView would also
 * scroll the page behind the sheet on iOS, which then shows through the see-through AutoFill bar.
 */
function revealInSheet(el: HTMLElement, sheet: HTMLElement) {
  const margin = 56;
  const box = el.getBoundingClientRect();
  const view = sheet.getBoundingClientRect();
  if (box.bottom + margin > view.bottom) sheet.scrollTop += box.bottom + margin - view.bottom;
  else if (box.top - 16 < view.top) sheet.scrollTop -= view.top - (box.top - 16);
}

function BottomSheet({
  title,
  sticker,
  onClose,
  children,
}: {
  title: string;
  sticker: StickerKey;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  const visible = useVisualViewport();

  useEffect(() => {
    // Pin the page in place (overflow alone doesn't stop iOS scrolling it toward a focused field).
    const body = document.body.style;
    const prev = { overflow: body.overflow, position: body.position, top: body.top, width: body.width };
    const y = window.scrollY;
    Object.assign(body, { overflow: "hidden", position: "fixed", top: `-${y}px`, width: "100%" });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    ref.current?.querySelector<HTMLElement>("input")?.focus({ preventScroll: true });
    return () => {
      Object.assign(body, prev);
      window.scrollTo(0, y);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  // When a field gets focus (or the keyboard finishes opening), keep it visible inside the sheet.
  useEffect(() => {
    const el = document.activeElement;
    if (visible?.keyboardOpen && el instanceof HTMLElement && ref.current) revealInSheet(el, ref.current);
  }, [visible?.height, visible?.keyboardOpen]);

  return (
    // Sized to the *visible* screen area, so on iPhone the sheet rides on top of the keyboard.
    <div
      className="fixed inset-x-0 top-0 z-40 flex h-dvh items-end justify-center sm:items-center"
      style={visible ? { top: visible.top, height: visible.height } : undefined}
    >
      <div className="animate-fade-in absolute inset-0 bg-black/60" onClick={onClose} aria-hidden />
      {/* iOS draws the AutoFill bar and Safari's address pill see-through below the visible area.
          Fill that strip with the sheet color so the page doesn't show through between sheet and keyboard. */}
      <div className="absolute inset-x-0 top-full h-[100lvh] bg-bg" aria-hidden />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onFocus={(e) => {
          const target = e.target;
          // Wait for the keyboard to start opening before scrolling.
          setTimeout(() => ref.current && revealInSheet(target, ref.current), 300);
        }}
        className={`animate-sheet-up relative w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-[24px] bg-bg px-5 pt-3 shadow-2xl sm:rounded-[24px] sm:pb-6 ${
          visible?.keyboardOpen ? "pb-4" : "pb-safe"
        }`}
        style={{ maxHeight: visible ? visible.height - 12 : "90dvh" }}
      >
        {!visible?.keyboardOpen && <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line sm:hidden" aria-hidden />}
        {/* Compact header while typing, so more of the form fits above the keyboard. */}
        <div className={`flex items-center gap-3 ${visible?.keyboardOpen ? "mb-3" : "mb-5"}`}>
          <Sticker name={sticker} size={visible?.keyboardOpen ? 32 : 48} />
          <h3
            className={`flex-1 font-display leading-tight ${visible?.keyboardOpen ? "text-[25px]" : "text-[32px]"}`}
          >
            {title}
          </h3>
          <button
            onClick={onClose}
            className={`-mr-1 ${ui.iconBtn} text-muted`}
            aria-label="Close"
          >
            <CloseIcon />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const inputCls = ui.input;

/** Copies this browser's private link for the sheet. Built synchronously in the tap so iOS allows the copy. */
function CopyMyLinkButton({ getUrl, compact, label = "Copy my link" }: { getUrl: () => string; compact?: boolean; label?: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(t);
  }, [copied]);

  return (
    <button
      type="button"
      onClick={() => {
        void copyText(getUrl());
        setCopied(true);
      }}
      aria-live="polite"
      autoFocus={!compact}
      className={
        compact
          ? "h-11 min-w-[7.5rem] shrink-0 rounded-full border border-pill-ink/25 px-4 text-[14px] text-pill-ink active:scale-95"
          : `${ui.pill} mt-5 w-full`
      }
    >
      {!compact && (copied ? <CheckIcon size={18} /> : <LinkIcon size={18} />)}
      {copied ? "Copied" : label}
    </button>
  );
}

function EmailField({ value, onChange, attempted }: { value: string; onChange: (s: string) => void; attempted: boolean }) {
  const [touched, setTouched] = useState(false);
  const blank = !value.trim();
  const bad = !blank && !normalizeEmail(value);
  const hint = !bad && !blank ? suggestEmail(value) : null;
  return (
    <div>
      <label className="block">
        <span className={ui.label}>Email (optional)</span>
        <input
          className={inputCls}
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="done"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => setTouched(true)}
          placeholder="you@email.com"
        />
      </label>
      <p className="mt-1.5 text-[13px] text-faint">We&apos;ll send you a link in case you need to make changes later. No account needed.</p>
      <p className="text-[13px] text-accent" aria-live="polite">
        {bad && (touched || attempted) ? "That email looks off." : ""}
      </p>
      {hint && (
        <button type="button" onClick={() => onChange(hint)} className="flex h-11 items-center text-[14px] text-accent">
          Did you mean {hint}?
        </button>
      )}
    </div>
  );
}

const emailBad = (v: string) => Boolean(v.trim()) && !normalizeEmail(v);

function NameAndDiet({
  name,
  setName,
  diet,
  setDiet,
  nameOnly = false,
}: {
  nameOnly?: boolean;
  name: string;
  setName: (s: string) => void;
  diet: string;
  setDiet: (s: string) => void;
}) {
  const [showDiet, setShowDiet] = useState(Boolean(diet));
  return (
    <>
      <label className="block">
        <span className={ui.label}>Your name</span>
        <input
          className={inputCls}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="First name is fine"
          autoComplete="given-name"
          required
          enterKeyHint="done"
        />
      </label>
      {nameOnly ? null : showDiet ? (
        <label className="block">
          <span className={ui.label}>Dietary notes</span>
          <input
            className={inputCls}
            value={diet}
            onChange={(e) => setDiet(e.target.value)}
            placeholder="e.g. vegetarian, contains nuts"
          />
        </label>
      ) : (
        <button type="button" onClick={() => setShowDiet(true)} className="flex h-11 items-center gap-1.5 text-[14px] text-accent">
          <PlusIcon size={16} />
          Add a dietary note
        </button>
      )}
    </>
  );
}

function SubmitButton({ children, disabled, busy }: { children: React.ReactNode; disabled?: boolean; busy?: boolean }) {
  return (
    <button
      type="submit"
      disabled={disabled || busy}
      aria-busy={busy}
      className={`${ui.pill} mt-1 w-full aria-busy:opacity-60`}
    >
      {busy ? "Saving…" : children}
    </button>
  );
}

function ClaimForm({
  nameOnly,
  slot,
  open,
  defaultName,
  defaultEmail,
  busy,
  onSubmit,
}: {
  /** The demo skips the optional fields. */
  nameOnly: boolean;
  slot: Slot;
  /** Spots still open on this item; guests can take more than one. */
  open: number;
  defaultName: string;
  defaultEmail: string;
  busy: boolean;
  onSubmit: (d: GuestData & { detail?: string; quantity: number }) => void;
}) {
  const [count, setCount] = useState(1);
  const [name, setName] = useState(defaultName);
  const [detail, setDetail] = useState("");
  const [diet, setDiet] = useState("");
  const [email, setEmail] = useState(defaultEmail);
  const [attempted, setAttempted] = useState(false);

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        if (emailBad(email)) return setAttempted(true);
        onSubmit({
          guestName: name.trim(),
          detail: detail.trim() || undefined,
          dietaryNote: diet.trim() || undefined,
          guestEmail: email.trim() || undefined,
          quantity: count,
        });
      }}
    >
      {open > 1 && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-[15px]">
            How many?<span className="text-muted"> {open} still needed</span>
          </span>
          <div className="flex h-11 shrink-0 items-center rounded-xl border border-hair bg-surface" role="group" aria-label="How many">
            <button
              type="button"
              onClick={() => setCount((n) => Math.max(1, n - 1))}
              disabled={count <= 1}
              className="grid h-11 w-11 place-items-center disabled:opacity-25"
              aria-label="Fewer"
            >
              <MinusIcon size={16} />
            </button>
            <span className="w-6 text-center text-[16px] tabular-nums" aria-live="polite">
              {count}
            </span>
            <button
              type="button"
              onClick={() => setCount((n) => Math.min(open, n + 1))}
              disabled={count >= open}
              className="grid h-11 w-11 place-items-center disabled:opacity-25"
              aria-label="More"
            >
              <PlusIcon size={16} />
            </button>
          </div>
        </div>
      )}
      {!nameOnly && (
        <label className="block">
          <span className={ui.label}>
            What exactly? (optional)
          </span>
          <input
            className={inputCls}
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            placeholder={slot.note ?? "Brand, flavor, anything specific"}
          />
        </label>
      )}
      <NameAndDiet name={name} setName={setName} diet={diet} setDiet={setDiet} nameOnly={nameOnly} />
      {!nameOnly && <EmailField value={email} onChange={setEmail} attempted={attempted} />}
      <SubmitButton busy={busy} disabled={!name.trim() || emailBad(email)}>
        {count > 1 ? `I'm bringing ${count}` : slot.quantity > 1 ? "I'm bringing one" : "I'm bringing it"}
      </SubmitButton>
    </form>
  );
}

function CustomForm({
  categories,
  defaultName,
  defaultEmail,
  busy,
  findSimilar,
  onSubmit,
}: {
  categories: Category[];
  defaultName: string;
  defaultEmail: string;
  busy: boolean;
  findSimilar: (s: string) => string | null;
  onSubmit: (categoryId: string, item: string, d: GuestData) => void;
}) {
  const [item, setItem] = useState("");
  const [catId, setCatId] = useState(categories[0]?.id ?? "");
  const [name, setName] = useState(defaultName);
  const [diet, setDiet] = useState("");
  const [email, setEmail] = useState(defaultEmail);
  const [attempted, setAttempted] = useState(false);
  const similar = item.trim().length > 2 ? findSimilar(item) : null;

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!item.trim() || !name.trim()) return;
        if (emailBad(email)) return setAttempted(true);
        onSubmit(catId, item.trim(), { guestName: name.trim(), dietaryNote: diet.trim() || undefined, guestEmail: email.trim() || undefined });
      }}
    >
      <label className="block">
        <span className={ui.label}>What are you bringing?</span>
        <input className={inputCls} value={item} onChange={(e) => setItem(e.target.value)} placeholder="e.g. a bottle of orange wine" required />
      </label>
      {similar && (
        <p className="border-l-2 border-accent pl-3 text-[14px] leading-snug text-ink/80">
          {similar} Still want to bring yours too?
        </p>
      )}
      <fieldset>
        <legend className={ui.label}>Which category?</legend>
        <div className="flex flex-wrap gap-2">
          {categories.map((c, i) => {
            const active = catId === c.id;
            return (
              <button
                type="button"
                key={c.id}
                onClick={() => setCatId(c.id)}
                aria-pressed={active}
                className={`flex h-11 items-center gap-1.5 rounded-xl border pr-3.5 pl-2 text-[14px] transition ${
                  active ? `${CARD_BG[categoryColor(c, i)]} border-cat-ink text-cat-ink` : "border-hair bg-surface text-ink"
                }`}
              >
                <Sticker name={c.sticker} size={26} />
                {c.name}
              </button>
            );
          })}
        </div>
      </fieldset>
      <NameAndDiet name={name} setName={setName} diet={diet} setDiet={setDiet} />
      <EmailField value={email} onChange={setEmail} attempted={attempted} />
      <SubmitButton busy={busy} disabled={!item.trim() || !name.trim() || emailBad(email)}>Add it</SubmitButton>
    </form>
  );
}
