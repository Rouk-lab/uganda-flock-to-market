DROP POLICY "daily briefing state admin read" ON public.daily_briefing_state;
CREATE POLICY "daily briefing state admin read" ON public.daily_briefing_state FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
DROP POLICY "daily briefing state admin update" ON public.daily_briefing_state;
CREATE POLICY "daily briefing state admin update" ON public.daily_briefing_state FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
DROP POLICY "daily briefing runs admin read" ON public.daily_briefing_runs;
CREATE POLICY "daily briefing runs admin read" ON public.daily_briefing_runs FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));