import { categoryColor, takenCount, type Category, type CategoryColor, type Claim, type Slot } from "./types";

// The header sentence ("Can someone bring tinned fish, natural wine or dessert?"), shared by the
// party page and its link preview so both always ask for the same things.

export type Ask = { slot: Slot; color: CategoryColor };

/** Up to three open items, taken round-robin across categories for variety. */
export function pickAsks(categories: Category[], claims: Claim[]): Ask[] {
  const queues = categories.map((c, idx) =>
    c.slots
      .filter((s) => s.quantity - takenCount(claims.filter((cl) => cl.slotId === s.id)) > 0)
      .map((s) => ({ slot: s, color: categoryColor(c, idx) })),
  );
  const out: Ask[] = [];
  for (let i = 0; out.length < 3 && queues.some((q) => q.length > i); i++) {
    for (const q of queues) {
      if (q[i] && out.length < 3) out.push(q[i]);
    }
  }
  return out;
}

/** Mid-sentence item names: "Bring cheese or charcuterie", but keep acronyms like "IPA" or "QA olives" as typed. */
export function lowerFirst(s: string) {
  const firstWord = s.split(/\s/, 1)[0];
  return /[A-Z]/.test(firstWord.slice(1)) ? s : s.charAt(0).toLowerCase() + s.slice(1);
}

/** What goes before item `i` of `count`: "a, b or c". */
export function askJoiner(i: number, count: number) {
  return i === 0 ? "" : i === count - 1 ? " or " : ", ";
}

/** The second half of the header sentence as plain text. */
export function askSentence(asks: Ask[]) {
  if (!asks.length) return "The table is set. Just bring yourself.";
  return `Can someone bring ${asks.map((a, i) => askJoiner(i, asks.length) + lowerFirst(a.slot.name)).join("")}?`;
}
