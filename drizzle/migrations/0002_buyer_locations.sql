CREATE OR REPLACE FUNCTION public.list_buyer_locations()
RETURNS TABLE(id uuid, full_name text, district text, gps_lat numeric, gps_lng numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.full_name, p.district, p.gps_lat, p.gps_lng
  FROM public.profiles p JOIN public.user_roles r ON r.user_id = p.id AND r.role = 'buyer'
$$;
REVOKE EXECUTE ON FUNCTION public.list_buyer_locations() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.list_buyer_locations() TO authenticated, service_role;