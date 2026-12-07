<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->
# AGENTS
- AI calls go through src/lib/ai/gateway.server.ts (Lovable AI Gateway, Responses API) and are invoked only from createServerFn handlers in src/lib/ai.functions.ts or the authenticated scheduled briefing route — keeps the key server-side.
- Money/settlement, voucher redemption and anomaly flags live in Postgres functions/triggers; src/lib/poultry.ts mirrors them for UI estimates and tests.
- Roles live in public.user_roles; signup may only self-assign farmer or buyer, the first account becomes admin.
- Menu selection and dashboard landing share src/lib/account-menu.ts; this is presentation only, not authorization — keeps farmer/buyer menus consistent while database policies enforce access.
- Loan interest (flat 2% per cycle) is applied in settle_market_order; LOAN_INTEREST_RATE in src/lib/poultry.ts must match it.
- Case assignment: admins/field officers pick a vet via public.list_vets() (staff-only RPC) on the Vet triage page; vets keep the assigned vet when prescribing.
- Flock planner page (/planner) mirrors broiler_profit_calculator.xlsx via src/lib/planner.ts; scale feeding quantities with feedingGuide and reuse costCurve for table and chart expenses — keeps the math testable and synchronized.
