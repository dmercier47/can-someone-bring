-- Saves a new party with its categories and items in one step: all of it, or none of it.
-- Before this, three separate requests could leave a party with an empty list if one was lost,
-- and a retry couldn't tell that apart from a finished save.
--
-- The caller picks p_id, so saving the same party twice raises unique_violation (23505) instead of
-- making a second one. A simultaneous save waits for the first to finish, so seeing that error for
-- an id that exists always means the whole party is there.
--
-- security invoker: runs as the signed-in host, so Row Level Security still decides what they can write.
create function public.create_party(
  p_id uuid, p_slug text, p_title text, p_host_name text, p_starts_at timestamptz, p_time_zone text,
  p_location text, p_host_note text, p_partiful_url text,
  p_categories jsonb  -- [{ name, sticker, color, slots: [{ name, quantity, note, sticker }] }], in order
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_category record;
  v_category_id uuid;
begin
  insert into public.sheets (id, host_id, slug, title, host_name, starts_at, time_zone, location, host_note, partiful_url)
  values (p_id, auth.uid(), p_slug, p_title, p_host_name, p_starts_at, p_time_zone, p_location, p_host_note, p_partiful_url);

  if coalesce(jsonb_array_length(p_categories), 0) = 0 then
    raise exception 'no_categories' using errcode = 'P0001';
  end if;

  for v_category in select c.value, c.ordinality from jsonb_array_elements(p_categories) with ordinality as c loop
    v_category_id := gen_random_uuid();

    insert into public.categories (id, sheet_id, name, sticker, color, position)
    values (
      v_category_id, p_id, v_category.value ->> 'name', v_category.value ->> 'sticker',
      v_category.value ->> 'color', v_category.ordinality
    );

    insert into public.slots (category_id, name, quantity, note, sticker, position)
    select v_category_id, s.value ->> 'name', (s.value ->> 'quantity')::int, s.value ->> 'note', s.value ->> 'sticker', s.ordinality
    from jsonb_array_elements(coalesce(v_category.value -> 'slots', '[]'::jsonb)) with ordinality as s;
  end loop;
end $$;

-- Signed-in hosts only.
revoke execute on function public.create_party(uuid, text, text, text, timestamptz, text, text, text, text, jsonb) from public, anon;
grant execute on function public.create_party(uuid, text, text, text, timestamptz, text, text, text, text, jsonb) to authenticated;
