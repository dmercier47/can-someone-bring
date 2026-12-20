import { fromLocalInput, isValidTimeZone } from "./dates";
import { guessSticker, isSticker, type StickerKey } from "./stickers";
import { CATEGORY_COLORS, type CategoryColor } from "./types";

// The rules for a new party and its list. Shared by the browser (a party that isn't saved yet) and the
// server, which always checks again, so a list that looks fine before sign-in also saves after it.

export const MAX_CATEGORIES = 20;
const MAX_ITEMS = 60;

export type DraftSlot = { id: string; name: string; quantity: number; note?: string; sticker?: StickerKey };
export type DraftCategory = { id: string; name: string; sticker: string; color?: CategoryColor; slots: DraftSlot[] };
export type CleanCategory = DraftCategory & { sticker: StickerKey };

export type PartyFields = {
  title: string;
  hostName: string;
  startsAt: string; // datetime-local, in timeZone
  timeZone: string;
  location: string;
  hostNote: string;
  partifulUrl: string;
};

export const cleanText = (s: unknown, max: number) =>
  typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max).trim() : "";

/** Trims and limits one category. Unnamed items are dropped. */
export function cleanCategory(cat: DraftCategory): { error: string } | { category: CleanCategory } {
  const name = cleanText(cat?.name, 40);
  if (!name) return { error: "Give this category a name." };
  const slots = (Array.isArray(cat.slots) ? cat.slots : [])
    .filter((s) => cleanText(s?.name, 80))
    .map((s) => ({
      id: s.id,
      name: cleanText(s.name, 80),
      quantity: Math.min(50, Math.max(1, Math.round(Number(s.quantity) || 1))),
      note: cleanText(s.note, 140) || undefined,
      sticker: isSticker(s.sticker) ? s.sticker : undefined,
    }));
  // Never trim the extras off: on a saved party that would delete them, along with their claims.
  if (slots.length > MAX_ITEMS) return { error: `That's the most a category can have: ${MAX_ITEMS} items.` };
  return {
    category: {
      id: cat.id,
      name,
      sticker: isSticker(cat.sticker) ? cat.sticker : (guessSticker(name) ?? "plate"),
      color: cat.color && CATEGORY_COLORS.includes(cat.color) ? cat.color : undefined,
      slots,
    },
  };
}

/** Checks a new party's details. `startsAt` comes back as an ISO timestamp. */
export function cleanParty(f: PartyFields): { error: string } | { party: PartyFields } {
  const timeZone = typeof f.timeZone === "string" && isValidTimeZone(f.timeZone) ? f.timeZone : "America/New_York";
  const party = {
    title: cleanText(f.title, 80),
    hostName: cleanText(f.hostName, 60),
    startsAt: fromLocalInput(String(f.startsAt ?? ""), timeZone) ?? "",
    timeZone,
    location: cleanText(f.location, 120),
    hostNote: cleanText(f.hostNote, 500),
    partifulUrl: cleanText(f.partifulUrl, 300),
  };
  if (!party.title) return { error: "Give your party a name." };
  if (!party.hostName) return { error: "Add your name so guests know who's hosting." };
  if (!party.startsAt) return { error: "When's the party?" };
  if (party.partifulUrl && !/^https:\/\/\S+$/.test(party.partifulUrl)) return { error: "The invite link should start with https://" };
  return { party };
}
