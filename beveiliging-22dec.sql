-- Slot op spatial_ref_sys (hulptabel van PostGIS, eigendom van Supabase).
-- RLS aanzetten of rechten intrekken kan niet als postgres; daarom een trigger
-- die wijzigen door bezoekers (anon/authenticated) weigert. Lezen blijft kunnen.
-- Terugdraaien: drop trigger yg_slot_spatial_ref_sys on public.spatial_ref_sys;
create or replace function public.yg_slot_alleen_lezen() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if current_user in ('anon','authenticated') then
    raise exception 'alleen lezen' using errcode = '42501';
  end if;
  return null;
end $$;
revoke all on function public.yg_slot_alleen_lezen() from public, anon, authenticated;
drop trigger if exists yg_slot_spatial_ref_sys on public.spatial_ref_sys;
create trigger yg_slot_spatial_ref_sys before insert or update or delete or truncate
  on public.spatial_ref_sys for each statement execute function public.yg_slot_alleen_lezen();

-- profiles_public draait met rechten van de eigenaar en was daardoor ook
-- schrijfbaar langs RLS heen. De site en app lezen hem alleen.
revoke insert, update, delete, truncate, references, trigger on public.profiles_public from public, anon, authenticated;
