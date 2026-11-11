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

- Keep BreakBite data access in TanStack Start server functions backed by the self-contained SQLite database under `src/server/` (sessions in httpOnly cookies), with every role check and ordering rule enforced on the server, because the source's PIN login and client roles must not become client-controlled authorization.
- The `supabase/` and `drizzle/` directories are the original Lovable Cloud schema history and are no longer used at runtime. Do not wire new code to them; the live schema lives in `src/server/db.ts`.
- Keep offline caching in the generated `/sw.js` from `vite-plugin-pwa`, with registration isolated to `src/lib/pwa-registration.ts` and disabled on dev and preview hosts so cached builds cannot interfere with editing.
