create policy "admin manage roles insert" on public.user_roles for insert to authenticated with check (public.has_role(auth.uid(),'admin'));
create policy "admin manage roles delete" on public.user_roles for delete to authenticated using (public.has_role(auth.uid(),'admin'));
grant insert, delete on public.user_roles to authenticated;