CREATE TABLE public.supply_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code text NOT NULL UNIQUE DEFAULT ('SO-' || upper(substr(md5(random()::text), 1, 6))),
  requester_id uuid NOT NULL,
  item_type text NOT NULL CHECK (item_type IN ('DAY_OLD_CHICKS', 'STARTER_FEED', 'GROWER_FEED', 'FINISHER_FEED', 'VACCINE_MEDS', 'BEDDING', 'BROODING_GEAR', 'OTHER')),
  item_description text NOT NULL,
  quantity numeric NOT NULL CHECK (quantity > 0),
  unit text NOT NULL,
  preferred_date date,
  delivery_location text NOT NULL,
  notes text,
  status text NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED', 'CONFIRMED', 'READY', 'COMPLETED', 'CANCELLED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.supply_orders TO authenticated;
GRANT UPDATE (status, updated_at) ON public.supply_orders TO authenticated;
GRANT ALL ON public.supply_orders TO service_role;

ALTER TABLE public.supply_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "supply orders requester insert"
ON public.supply_orders FOR INSERT TO authenticated
WITH CHECK (
  requester_id = auth.uid()
  AND (public.has_role(auth.uid(), 'farmer') OR public.has_role(auth.uid(), 'buyer'))
);

CREATE POLICY "supply orders requester or staff read"
ON public.supply_orders FOR SELECT TO authenticated
USING (
  (requester_id = auth.uid() AND (public.has_role(auth.uid(), 'farmer') OR public.has_role(auth.uid(), 'buyer')))
  OR public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'field_officer')
);

CREATE POLICY "supply orders staff update status"
ON public.supply_orders FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'field_officer'))
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'field_officer'));

COMMENT ON COLUMN public.supply_orders.status IS 'Order progress: SUBMITTED, CONFIRMED, READY, COMPLETED or CANCELLED. Staff only.';