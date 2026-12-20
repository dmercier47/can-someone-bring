// Browser-only: a party someone is planning before they've signed in. It lives on this device until
// it's saved to their account. Every storage call is wrapped (private browsing can block storage).
import { cleanCategory, type CleanCategory, type PartyFields } from "./party-input";
import { uuid } from "./uuid";

const KEY = "csb:draft";
const SAVED_KEY = "csb:draft-saved";
const HOUR = 60 * 60 * 1000;
const MAX_AGE = 7 * 24 * HOUR;

export type DraftParty = {
  /** Becomes the saved party's id, so saving the same draft twice can't make two parties. */
  id: string;
  template: string;
  fields: PartyFields;
  categories: CleanCategory[];
  /** The list was changed by hand, so don't replace it without asking. */
  edited: boolean;
  /** Last change. */
  savedAt: number;
  /** When the host last tapped "Save and get your link". Saving without asking again needs a recent tap. */
  askedAt?: number;
  /** What was sent to be saved, and whether a different version was sent after it. */
  sent?: { content: string; more: boolean };
};

const FIELDS = ["title", "hostName", "startsAt", "timeZone", "location", "hostNote", "partifulUrl"] as const;

/** The stored draft, or null. Anything malformed is thrown away, so old or broken data can't crash a page. */
export function loadDraft(): DraftParty | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const draft = check(JSON.parse(raw));
    if (draft) return draft;
    localStorage.removeItem(KEY);
  } catch {
    discardDraft();
  }
  return null;
}

function check(d: DraftParty | null): DraftParty | null {
  if (typeof d?.id !== "string" || typeof d.template !== "string" || !(Date.now() - d.savedAt < MAX_AGE)) return null;
  if (!FIELDS.every((k) => typeof d.fields?.[k] === "string")) return null;
  if (!Array.isArray(d.categories) || !d.categories.length || isSaved(d.id)) return null;
  const categories: CleanCategory[] = [];
  for (const c of d.categories) {
    const res = cleanCategory(c);
    if ("error" in res || typeof c.id !== "string") return null;
    categories.push(res.category);
  }
  const fields = Object.fromEntries(FIELDS.map((k) => [k, d.fields[k]])) as PartyFields;
  return { ...d, fields, categories };
}

function write(draft: DraftParty): boolean {
  // A tab left open from before it was saved must not bring it back.
  if (isSaved(draft.id)) return false;
  try {
    localStorage.setItem(KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

/** Keeps a change. False if this browser won't store it, or the party is already saved. */
export function storeDraft(draft: Omit<DraftParty, "savedAt">): boolean {
  // This tab's copy may be older than a save attempt made in another one, so carry that record over.
  const stored = loadDraft();
  const sent = stored?.id === draft.id ? stored.sent : draft.sent;
  return write({ ...draft, sent, savedAt: Date.now() });
}

const content = (d: DraftParty) => JSON.stringify([d.fields, d.categories]);

/** The host tapped save. */
export function markAsked() {
  const draft = loadDraft();
  if (draft) write({ ...draft, askedAt: Date.now() });
}

export const askedRecently = (d: DraftParty) => Math.abs(Date.now() - (d.askedAt ?? 0)) < HOUR;

/** Records what's about to be sent. Pass a draft straight from `loadDraft`. */
export function markSent(draft: DraftParty): DraftParty {
  const now = content(draft);
  const next = { ...draft, sent: draft.sent ? { ...draft.sent, more: draft.sent.more || draft.sent.content !== now } : { content: now, more: false } };
  write(next);
  return next;
}

/** True if only this version was ever sent, so a party that "already exists" must be this one. */
export const onlyVersionSent = (d: DraftParty) => d.sent?.more === false && d.sent.content === content(d);

export function discardDraft() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

/** The party is safely in the host's account: let go of this copy and remember where it went. */
export function markSaved(saved: DraftParty) {
  const current = loadDraft();
  try {
    // Another tab may have started a different party since. Leave that one alone.
    if (current?.id === saved.id) {
      // Changed in another tab while this was saving: keep those changes as a separate unsaved party.
      if (content(current) !== content(saved)) write({ ...current, id: uuid(), sent: undefined, askedAt: undefined });
      else localStorage.removeItem(KEY);
    }
    localStorage.setItem(SAVED_KEY, JSON.stringify({ id: saved.id, at: Date.now() }));
  } catch {}
}

function lastSaved(): { id: string; at: number } | null {
  try {
    const s = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "null");
    return typeof s?.id === "string" && typeof s.at === "number" ? s : null;
  } catch {
    return null;
  }
}

export const isSaved = (id: string) => lastSaved()?.id === id;

/** The party saved from this browser in the last hour, for someone who swipes back to the saving step. */
export function justSavedId(): string | null {
  const s = lastSaved();
  return s && Date.now() - s.at < HOUR ? s.id : null;
}
