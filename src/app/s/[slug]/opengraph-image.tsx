import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { askJoiner, lowerFirst, pickAsks } from "@/lib/asks";
import { shortDate, whenPhrase } from "@/lib/dates";
import { getSheetBySlug } from "@/lib/sheets";
import { categoryColor, type CategoryColor } from "@/lib/types";

// The picture iMessage, WhatsApp etc. show for a party link: the page's header sentence on the After dark page.
// Anyone with the link can see it, and chat apps keep a copy: never add guest names or the address.

export const alt = "The party, and what's still needed";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

// ImageResponse can't read CSS variables, so these mirror src/app/globals.css.
const BG = "#101012";
const INK = "#f5f6f8";
const MUTED = "#a2a4ab";
const FAINT = "#878a92";
const CAT: Record<CategoryColor, string> = {
  yellow: "#d7f25c",
  pink: "#ff8fb1",
  blue: "#9db6ff",
  mint: "#8de0b5",
  tomato: "#ff9a6b",
};

const PAD = 64;
const TEXT_W = size.width - PAD * 2;
const TEXT_H = 420;

const font = (file: string) => readFile(join(process.cwd(), "src/fonts", file));

type Word = { text: string; color: string; line?: string; after?: string };

const split = (text: string, color: string, line?: string): Word[] =>
  text.split(/\s+/).filter(Boolean).map((w) => ({ text: w, color, line }));

/** Shortens at a word, not mid-word. */
const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max).replace(/\s+\S*$/, "")}…` : s);

/** Biggest type that fits. The display face averages about 0.43em a character, and lines never fill completely. */
function fitSize(words: Word[]) {
  const length = words.reduce((n, w) => n + w.text.length + (w.after?.length ?? 0) + 1, 0);
  const longest = Math.max(...words.map((w) => w.text.length + (w.after?.length ?? 0)));
  return Math.floor(Math.min(112, Math.sqrt((TEXT_W * TEXT_H) / (length * 0.52)), TEXT_W / (longest * 0.5)));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const sheet = await getSheetBySlug(slug);
  if (!sheet) return new Response("Not found", { status: 404 });

  const asks = pickAsks(sheet.categories, sheet.claims);
  const words: Word[] = [
    ...split(`${sheet.hostName}'s hosting`, FAINT),
    ...split(sheet.title, INK),
    ...split(`${whenPhrase(sheet.startsAt, sheet.timeZone)}.`, FAINT),
  ];
  if (asks.length) {
    words.push(...split("Can someone bring", FAINT));
    asks.forEach((a, i) => {
      const item = split(clip(lowerFirst(a.slot.name), 40), INK, CAT[a.color]);
      // Punctuation hugs the word before it, outside the underline.
      const joiner = askJoiner(i + 1, asks.length);
      item[item.length - 1].after = i === asks.length - 1 ? "?" : joiner.trim() === "," ? "," : "";
      words.push(...item);
      if (joiner.trim() === "or" && i < asks.length - 1) words.push(...split("or", FAINT));
    });
  } else {
    words.push(...split("The table is set.", INK, CAT.yellow), ...split("Just bring yourself.", FAINT));
  }

  const fontSize = fitSize(words);
  const space = fontSize * 0.2;
  const bands = sheet.categories.length ? sheet.categories.map((c, i) => CAT[categoryColor(c, i)]) : Object.values(CAT);

  const [display, displayExt, text] = await Promise.all([
    font("SpecialGothicCondensedOne-latin.ttf"),
    font("SpecialGothicCondensedOne-latin-ext.ttf"),
    font("HedvigLettersSans-latin.ttf"),
  ]);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: BG }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: `${PAD - 12}px ${PAD}px 36px` }}>
          <div style={{ display: "flex", flexWrap: "wrap", fontFamily: "Display, DisplayExt", fontSize, lineHeight: 1.1 }}>
            {words.map((w, i) => {
              // An underline runs on through the space to the next word of the same item.
              const runsOn = w.line && !w.after && words[i + 1]?.line === w.line;
              return (
                <div key={i} style={{ display: "flex", marginRight: runsOn ? 0 : space }}>
                  <div style={{ display: "flex", position: "relative", color: w.color, paddingRight: runsOn ? space : 0 }}>
                    {w.line && (
                      <div style={{ position: "absolute", left: 0, right: 0, bottom: fontSize * 0.04, height: fontSize * 0.16, background: w.line }} />
                    )}
                    <span>{w.text}</span>
                  </div>
                  {w.after && <span style={{ color: FAINT }}>{w.after}</span>}
                </div>
              );
            })}
          </div>
          <div style={{ display: "flex", fontFamily: "Text", fontSize: 36, color: MUTED }}>{shortDate(sheet.startsAt, sheet.timeZone)}</div>
        </div>
        <div style={{ display: "flex", height: 28 }}>
          {bands.map((color, i) => (
            <div key={i} style={{ flex: 1, background: color }} />
          ))}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Display", data: display, weight: 400, style: "normal" },
        { name: "DisplayExt", data: displayExt, weight: 400, style: "normal" },
        { name: "Text", data: text, weight: 400, style: "normal" },
      ],
      // The default is a year. The list changes as people claim, so keep it fresh.
      headers: { "Cache-Control": "public, max-age=0, s-maxage=60" },
    },
  );
}
