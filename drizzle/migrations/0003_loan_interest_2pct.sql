CREATE OR REPLACE FUNCTION public.settle_market_order(_order_id uuid, _birds integer, _weight_kg numeric)
 RETURNS market_orders LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare o public.market_orders%rowtype; f public.financing_accounts%rowtype;
  gross numeric; owed numeric; due numeric; deduction numeric; result public.market_orders%rowtype;
begin
  select * into o from public.market_orders where id = _order_id for update;
  if o.id is null then raise exception 'Order not found'; end if;
  if not (o.buyer_id = auth.uid() or public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'field_officer')) then
    raise exception 'Not allowed';
  end if;
  if o.status = 'PAID' then return o; end if;
  gross := round(_weight_kg * o.agreed_price_per_kg_ugx);
  select * into f from public.financing_accounts where batch_id = o.batch_id for update;
  due := round(coalesce(f.total_disbursed_ugx, 0) * 1.02);
  owed := due - coalesce(f.total_repaid_ugx, 0);
  deduction := least(gross, greatest(owed, 0));
  if f.id is not null then
    update public.financing_accounts set total_repaid_ugx = total_repaid_ugx + deduction,
      status = case when total_repaid_ugx + deduction >= due then 'REPAID' else status end
    where id = f.id;
  end if;
  update public.market_orders set actual_birds_collected = _birds, total_weight_kg = _weight_kg,
    gross_payout_ugx = gross, loan_deduction_ugx = deduction, net_farmer_payout_ugx = gross - deduction,
    momo_transaction_ref = 'MOMO-' || upper(substr(md5(random()::text || now()::text),1,10)),
    status = 'PAID'
  where id = _order_id returning * into result;
  update public.batches set status = 'HARVESTED' where id = o.batch_id;
  return result;
end $function$;