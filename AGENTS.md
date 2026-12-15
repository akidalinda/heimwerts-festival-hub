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
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Sign-in is Lovable Auth (hosted pages, `lovable.auth`); never `supabase.auth`. Why: the Cloud client only carries Lovable Auth tokens.
- Access is role based (`admin`, `member`, `artist` in `public.user_roles`, checked by `has_role` / `is_team` in RLS). New accounts have no role until an admin grants one on `/verwaltung/personen`; no code path may let a user grant a role to themselves. Why: registration is open, approval is manual.
- Signed-in data goes through `createServerFn` + `requireSupabaseAuth` in `src/lib/*.functions.ts` and relies on RLS; public reads use `publicClient()` from `src/lib/public-client.server.ts`. Query options live in `src/lib/queries.ts`; writes use `useAction` (`src/hooks/use-action.ts`), which invalidates by top-level query key. Why: one pattern for loading, saving and refreshing.
- Signed-in pages live under `src/routes/_authenticated/` and repeat their role check in `beforeLoad` (`isTeam`, `isArtist`, `isAdmin` from `src/lib/access.ts`). Why: the layout only checks the session.
- Uploaded pictures are stored as paths in the private `media` bucket (`site/…` for admins, `artists/<user id>/…` for artists) and rendered with `mediaUrl()`; `/api/media/$` decides who may see them. Why: public buckets are blocked in this workspace and unpublished artist pictures must stay private.
- Editable page texts are rows in `site_content` (key, group, label, type `text` | `longtext` (Markdown) | `image`); the admin editor renders them generically, so a new editable text is a new row plus a `c["key"]` read, not a new form. Why: the owner edits all content herself.
- Dates and times are formatted with the helpers in `src/lib/dates.ts` (Europe/Berlin). Why: server and browser must render the same text.
- UI language is German.
