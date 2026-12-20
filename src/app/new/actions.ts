"use server";

import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";
import { getTemplate, templateCategories } from "@/lib/templates";
import { randomSlug } from "@/lib/slug";
import { guessSticker } from "@/lib/stickers";
import type { DraftParty } from "@/lib/draft";
import { cleanCategory, cleanParty, MAX_CATEGORIES, type CleanCategory, type PartyFields } from "@/lib/party-input";

export type NewSheetState = { error?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FAILED = { error: "Couldn't create the party. Try again?" };

/**
 * Saves a new party as the signed-in host (RLS applies). Pass already-cleaned input.
 * The database saves all of it or none of it (create_party, migration 0008), so an id that's already
 * there is a whole party: `existed` says an earlier try made it, possibly from an older version of the list.
 */
async function saveParty(
  supabase: Awaited<ReturnType<typeof supabaseServer>>,
  user: User,
  party: PartyFields,
  list: CleanCategory[],
  id: string = crypto.randomUUID(),
): Promise<{ id: string; existed: boolean } | { error: string }> {
  const categories = list.map((c) => ({
    name: c.name,
    sticker: c.sticker,
    color: c.color ?? null,
    slots: c.slots.map((s) => ({
      name: s.name,
      quantity: s.quantity,
      note: s.note ?? null,
      sticker: s.sticker ?? guessSticker(s.name) ?? null,
    })),
  }));

  let saved = false;
  for (let attempt = 0; attempt < 3 && !saved; attempt++) {
    const { error } = await supabase.rpc("create_party", {
      p_id: id,
      p_slug: randomSlug(),
      p_title: party.title,
      p_host_name: party.hostName,
      p_starts_at: party.startsAt,
      p_time_zone: party.timeZone,
      p_location: party.location || null,
      p_host_note: party.hostNote || null,
      p_partiful_url: party.partifulUrl || null,
      p_categories: categories,
    });
    if (!error) saved = true;
    else if (error.code !== "23505") return FAILED;
    else {
      // Either this party is already saved (RLS only finds it if this host owns it), or the random
      // share code was taken, so go around again with a new one.
      const found = await supabase.from("sheets").select("id").eq("id", id).maybeSingle();
      if (found.error) return FAILED;
      if (found.data) return { id, existed: true };
    }
  }
  if (!saved) return FAILED;

  // Remember the host's name for next time.
  if (user.user_metadata?.name !== party.hostName) await supabase.auth.updateUser({ data: { name: party.hostName } });
  return { id, existed: false };
}

/** A signed-in host's form: saves straight away from a template. */
export async function createSheet(_: NewSheetState, form: FormData): Promise<NewSheetState> {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login?next=/new");

  const template = getTemplate(String(form.get("template") ?? ""));
  if (!template) return { error: "Pick a template to start from." };
  const get = (key: string) => String(form.get(key) ?? "");
  const checked = cleanParty({
    // Left blank on a template: use its suggested name (shown as the field's placeholder).
    title: get("title").trim() || template.title,
    hostName: get("hostName"),
    startsAt: get("startsAt"),
    timeZone: get("timeZone"),
    location: get("location"),
    hostNote: get("hostNote"),
    partifulUrl: get("partifulUrl"),
  });
  if ("error" in checked) return checked;

  const res = await saveParty(supabase, data.user, checked.party, templateCategories(template));
  if ("error" in res) return res;
  redirect(`/sheets/${res.id}?new=1`);
}

/** Saves a party planned before sign-in. It comes from the browser, so nothing in it is trusted. */
export async function saveDraftParty(draft: Pick<DraftParty, "id" | "fields" | "categories">): Promise<{ id: string; existed: boolean } | { error: string }> {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: "Sign in again to save your party." };

  if (!draft || typeof draft.id !== "string" || !UUID.test(draft.id) || !draft.fields || !Array.isArray(draft.categories)) return FAILED;
  const checked = cleanParty(draft.fields);
  if ("error" in checked) return checked;
  if (!draft.categories.length || draft.categories.length > MAX_CATEGORIES) return FAILED;
  const list: CleanCategory[] = [];
  for (const c of draft.categories) {
    const res = cleanCategory(c);
    if ("error" in res) return res;
    list.push(res.category);
  }
  return saveParty(supabase, data.user, checked.party, list, draft.id);
}

/** Whether this party exists and belongs to the signed-in host (RLS only shows hosts their own). */
export async function ownsParty(id: string): Promise<boolean> {
  if (typeof id !== "string" || !UUID.test(id)) return false;
  const supabase = await supabaseServer();
  const { data } = await supabase.from("sheets").select("id").eq("id", id).maybeSingle();
  return Boolean(data);
}
