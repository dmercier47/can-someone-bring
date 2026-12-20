"use client";

import { useActionState, useEffect, useState } from "react";
import { createSheet, type NewSheetState } from "./actions";
import { useRouter } from "next/navigation";
import { getTemplate, templateCategories, TEMPLATES } from "@/lib/templates";
import { discardDraft, loadDraft, storeDraft, type DraftParty } from "@/lib/draft";
import { cleanParty } from "@/lib/party-input";
import { uuid } from "@/lib/uuid";
import { ui } from "@/components/ui";
import Sticker from "@/components/Sticker";
import { PlusIcon } from "@/components/icons";

/** Next Saturday at 7pm, in the browser's local time, formatted for datetime-local. */
function defaultStart() {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T19:00`;
}

/** "2026-11-28T19:30" → "Saturday at 7:30pm", matching what guests will see. */
function previewWhen(local: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) return "";
  const [, y, mo, d, h, mi] = m.map(Number);
  const day = new Date(y, mo - 1, d).toLocaleDateString("en-US", { weekday: "long" });
  const hour = h % 12 || 12;
  return `${day} at ${hour}${mi ? `:${String(mi).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`;
}

export default function NewSheetForm({ defaultName, signedIn }: { defaultName: string; signedIn: boolean }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<NewSheetState, FormData>(createSheet, {});
  const [templateKey, setTemplateKey] = useState("dinner");
  // The template's name is only a placeholder, so typing never appends to it ("Dinner partySam's…").
  const [title, setTitle] = useState("");
  const [hostName, setHostName] = useState(defaultName);
  const [timeZone, setTimeZone] = useState("");
  const [start, setStart] = useState("");
  const [partifulUrl, setPartifulUrl] = useState("");
  const [location, setLocation] = useState("");
  const [hostNote, setHostNote] = useState("");
  const [more, setMore] = useState(false);
  // A party planned in this browser but not saved yet. Coming back here picks it up again.
  const [draft, setDraft] = useState<DraftParty | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  // Both of these throw away a list they made, so each needs a second tap.
  const [armed, setArmed] = useState<"replace" | "restart" | null>(null);

  useEffect(() => {
    const saved = loadDraft();
    setTimeZone(saved?.fields.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone);
    setStart(saved?.fields.startsAt || defaultStart());
    if (!saved) return;
    const f = saved.fields;
    setDraft(saved);
    if (getTemplate(saved.template)) setTemplateKey(saved.template);
    setTitle(f.title === getTemplate(saved.template)?.title ? "" : f.title);
    setHostName(f.hostName);
    setPartifulUrl(f.partifulUrl);
    setLocation(f.location);
    setHostNote(f.hostNote);
    setMore(Boolean(f.location || f.hostNote));
  }, []);

  function pick(key: string) {
    setTemplateKey(key);
    setArmed(null);
  }

  function startOver() {
    if (armed !== "restart") return setArmed("restart");
    discardDraft();
    setDraft(null);
    setArmed(null);
    setDraftError(null);
    setTemplateKey("dinner");
    setTitle("");
    setHostName(defaultName);
    setStart(defaultStart());
    setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    setPartifulUrl("");
    setLocation("");
    setHostNote("");
    setMore(false);
  }

  const suggestedTitle = TEMPLATES.find((t) => t.key === templateKey)?.title ?? "";
  const shownTitle = title.trim() || suggestedTitle;

  // Signed-in hosts save straight away. Everyone else keeps the party in this browser until they sign in.
  const planFirst = !signedIn || draft !== null;
  const error = draftError ?? state.error;

  function plan(e: React.FormEvent) {
    e.preventDefault();
    const template = getTemplate(templateKey);
    if (!template) return;
    const fields = { title: shownTitle, hostName, startsAt: start, timeZone, location, hostNote, partifulUrl };
    const checked = cleanParty(fields);
    if ("error" in checked) return setDraftError(checked.error);
    // Read it again: another tab may have changed the list since this page opened.
    const current = loadDraft();
    // Changing only the details keeps the list they've already edited.
    const keep = current?.template === templateKey;
    if (current?.edited && !keep && armed !== "replace") return setArmed("replace");
    const kept = storeDraft({
      id: current?.id ?? uuid(),
      template: templateKey,
      fields,
      categories: keep ? current.categories : templateCategories(template),
      edited: keep && current.edited,
    });
    // This browser won't keep it (some private windows), so sign in first instead.
    router.push(kept ? "/new/list" : "/login?next=/new");
  }

  return (
    <form action={planFirst ? undefined : action} onSubmit={planFirst ? plan : undefined} className="space-y-7">
      {draft && (
        <p className="text-[14px] text-muted" aria-live="polite">
          Picking up where you left off.
          <button type="button" onClick={startOver} className="-my-3 h-11 px-2 text-ink underline underline-offset-2">
            {armed === "restart" ? "Tap again to clear it" : "Start over"}
          </button>
        </p>
      )}
      <fieldset>
        <legend className="mb-3 font-display text-[31px] leading-tight">What kind of party?</legend>
        <div className="grid grid-cols-2 gap-2">
          {TEMPLATES.map((t, i) => {
            const active = t.key === templateKey;
            // "Start from scratch" spans the row; so does a lone last card in the 2-column grid.
            const wide = t.key === "blank" || (i === TEMPLATES.length - 1 && (TEMPLATES.length - 1) % 2 === 1);
            return (
              <button
                type="button"
                key={t.key}
                onClick={() => pick(t.key)}
                aria-pressed={active}
                className={`flex rounded-[20px] border p-4 text-left transition ${
                  active ? "border-cat-ink bg-cat-yellow text-cat-ink" : "border-hair bg-surface"
                } ${wide ? "col-span-2 flex-row items-center gap-3" : "min-h-[116px] flex-col items-start"}`}
              >
                <Sticker name={t.sticker} size={wide ? 32 : 40} />
                <span className={wide ? "" : "mt-auto"}>
                  <span className="block font-display text-[22px] leading-tight">{t.name}</span>
                  <span className="block text-[13px] leading-snug opacity-65">{t.blurb}</span>
                </span>
              </button>
            );
          })}
        </div>
        <input type="hidden" name="template" value={templateKey} />
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-3 font-display text-[31px] leading-tight">The details</legend>
        <label className="block">
          <span className={ui.label}>Party name</span>
          <input
            name="title"
            className={ui.input}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={suggestedTitle || "e.g. Sam's birthday dinner"}
            maxLength={80}
            required={!suggestedTitle}
          />
        </label>
        <label className="block">
          <span className={ui.label}>Your name</span>
          <input
            name="hostName"
            className={ui.input}
            value={hostName}
            onChange={(e) => setHostName(e.target.value)}
            autoComplete="given-name"
            placeholder="First name is fine"
            maxLength={60}
            required
          />
          <span className="mt-1.5 block text-[13px] text-muted">
            Guests see: &ldquo;{hostName.trim() || "You"}&apos;s hosting <b>{shownTitle || "…"}</b>
            {start && <> {previewWhen(start)}</>}.&rdquo;
          </span>
        </label>
        <label className="block">
          <span className={ui.label}>When</span>
          <input name="startsAt" type="datetime-local" className={ui.input} value={start} onChange={(e) => setStart(e.target.value)} required />
          <input type="hidden" name="timeZone" value={timeZone} />
        </label>
        <label className="block">
          <span className={ui.label}>
            Invite link <span className="font-normal text-muted">(optional)</span>
          </span>
          <input
            name="partifulUrl"
            type="url"
            inputMode="url"
            className={ui.input}
            value={partifulUrl}
            onChange={(e) => setPartifulUrl(e.target.value)}
            placeholder="https://…"
          />
          <span className="mt-1.5 block text-[13px] text-muted">Adds an &ldquo;Invite&rdquo; button so guests can hop back. You can add it later.</span>
        </label>

        {more ? (
          <>
            <label className="block">
              <span className={ui.label}>
                Where <span className="font-normal text-muted">(optional)</span>
              </span>
              <input
                name="location"
                className={ui.input}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Sam's place · Brooklyn"
                maxLength={120}
              />
            </label>
            <label className="block">
              <span className={ui.label}>
                Note to guests <span className="font-normal text-muted">(optional)</span>
              </span>
              <textarea
                name="hostNote"
                rows={3}
                className={`${ui.input} resize-none`}
                value={hostNote}
                onChange={(e) => setHostNote(e.target.value)}
                placeholder="I'm making a big pot of pasta. Grab anything below."
                maxLength={500}
              />
            </label>
          </>
        ) : (
          <button type="button" onClick={() => setMore(true)} className="flex h-11 items-center gap-1.5 text-[14px] text-accent">
            <PlusIcon size={16} />
            Add a location or note
          </button>
        )}
      </fieldset>

      {error && <p className="border-l-2 border-accent pl-3 text-[14px]">{error}</p>}

      {armed === "replace" && (
        <p className="border-l-2 border-accent pl-3 text-[14px]" aria-live="polite">
          A new party type replaces the list you changed.
        </p>
      )}

      <button className={`${ui.pill} w-full`} disabled={pending || !timeZone}>
        {pending ? "Creating…" : armed === "replace" ? "Replace my list" : "Next: the list"}
      </button>
    </form>
  );
}
