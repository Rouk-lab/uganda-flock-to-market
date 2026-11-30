ALTER TABLE public.market_orders ADD COLUMN settled_at timestamptz;
UPDATE public.market_orders SET settled_at = created_at WHERE status = 'PAID' AND settled_at IS NULL;

CREATE OR REPLACE FUNCTION public.settle_market_order(_order_id uuid, _birds integer, _weight_kg numeric)
RETURNS market_orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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
    status = 'PAID', settled_at = now()
  where id = _order_id returning * into result;
  update public.batches set status = 'HARVESTED' where id = o.batch_id;
  return result;
end $function$;

CREATE TABLE public.daily_briefing_state (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  recipient_email text NOT NULL,
  paused_reason text,
  pause_kind text CHECK (pause_kind IN ('owner', 'provider', 'rate_limit')),
  paused_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.daily_briefing_state TO authenticated;
GRANT ALL ON public.daily_briefing_state TO service_role;
ALTER TABLE public.daily_briefing_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "daily briefing state admin read" ON public.daily_briefing_state FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "daily briefing state admin update" ON public.daily_briefing_state FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
INSERT INTO public.daily_briefing_state (recipient_email) VALUES ('omunenefarouk69@gmail.com');

CREATE TABLE public.daily_briefing_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  briefing_date date NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'RUNNING' CHECK (status IN ('RUNNING', 'GENERATED', 'SENT', 'FAILED')),
  lease_expires_at timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  summary text,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
GRANT SELECT ON public.daily_briefing_runs TO authenticated;
GRANT ALL ON public.daily_briefing_runs TO service_role;
ALTER TABLE public.daily_briefing_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "daily briefing runs admin read" ON public.daily_briefing_runs FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.acquire_daily_briefing(_briefing_date date)
RETURNS TABLE(run_id uuid, acquired boolean, run_status text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
declare _run_id uuid; _status text; _lease timestamptz;
begin
  insert into public.daily_briefing_runs (briefing_date, status, lease_expires_at, attempts)
  values (_briefing_date, 'RUNNING', now() + interval '5 minutes', 1)
  on conflict (briefing_date) do nothing
  returning id into _run_id;
  if _run_id is not null then
    return query select _run_id, true, 'RUNNING'::text;
    return;
  end if;
  select id, status, lease_expires_at into _run_id, _status, _lease
  from public.daily_briefing_runs where briefing_date = _briefing_date for update;
  if _status = 'SENT' or (_status = 'RUNNING' and _lease > now()) then
    return query select _run_id, false, _status;
    return;
  end if;
  update public.daily_briefing_runs
  set status = 'RUNNING', lease_expires_at = now() + interval '5 minutes', attempts = attempts + 1,
      error_message = null, updated_at = now()
  where id = _run_id;
  return query select _run_id, true, 'RUNNING'::text;
end $function$;
REVOKE EXECUTE ON FUNCTION public.acquire_daily_briefing(date) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acquire_daily_briefing(date) TO service_role;

CREATE OR REPLACE FUNCTION public.daily_briefing_metrics(_start timestamptz, _end timestamptz)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  select jsonb_build_object(
    'sales', (select jsonb_build_object(
      'orders', count(*),
      'gross_ugx', coalesce(sum(gross_payout_ugx), 0),
      'loan_deductions_ugx', coalesce(sum(loan_deduction_ugx), 0),
      'net_farmer_payouts_ugx', coalesce(sum(net_farmer_payout_ugx), 0)
    ) from public.market_orders where status = 'PAID' and settled_at >= _start and settled_at < _end),
    'bookings', (select jsonb_build_object(
      'orders', count(*),
      'scheduled', count(*) filter (where status = 'SCHEDULED')
    ) from public.market_orders where created_at >= _start and created_at < _end),
    'open_cases', jsonb_build_object(
      'count', (select count(*) from public.problem_tickets where status <> 'RESOLVED'),
      'critical_or_high', (select count(*) from public.problem_tickets where status <> 'RESOLVED' and severity in ('CRITICAL', 'HIGH')),
      'urgent', coalesce((select jsonb_agg(jsonb_build_object('severity', q.severity, 'symptoms', q.symptoms, 'created_at', q.created_at))
        from (select severity, symptoms, created_at from public.problem_tickets where status <> 'RESOLVED'
          order by case severity when 'CRITICAL' then 0 when 'HIGH' then 1 when 'MEDIUM' then 2 else 3 end, created_at limit 10) q), '[]'::jsonb)
    ),
    'pending_vouchers', (select jsonb_build_object(
      'count', count(*), 'total_cost_ugx', coalesce(sum(total_cost_ugx), 0)
    ) from public.input_transactions where farmer_otp_verified = false),
    'at_risk_batches', (select count(*) from public.batches where status = 'AT_RISK')
  )
$function$;
REVOKE EXECUTE ON FUNCTION public.daily_briefing_metrics(timestamptz, timestamptz) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.daily_briefing_metrics(timestamptz, timestamptz) TO service_role;