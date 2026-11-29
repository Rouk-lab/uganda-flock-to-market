create or replace function public.list_vets()
returns table(id uuid, full_name text, district text)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.district from public.profiles p
  join public.user_roles r on r.user_id = p.id and r.role = 'vet'
  where public.is_staff(auth.uid())
  order by p.full_name
$$;
revoke execute on function public.list_vets() from public, anon;
grant execute on function public.list_vets() to authenticated, service_role;