ALTER TABLE public.supply_orders
  ADD CONSTRAINT supply_orders_item_description_length CHECK (char_length(btrim(item_description)) BETWEEN 1 AND 200),
  ADD CONSTRAINT supply_orders_delivery_location_length CHECK (char_length(btrim(delivery_location)) BETWEEN 1 AND 200),
  ADD CONSTRAINT supply_orders_notes_length CHECK (notes IS NULL OR char_length(notes) <= 1000),
  ADD CONSTRAINT supply_orders_unit_allowed CHECK (unit IN ('birds', 'kg', 'bags', 'doses', 'bales', 'items'));