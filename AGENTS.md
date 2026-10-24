<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Performance rules (shared by every workspace)
- Route options that stay in the entry bundle (`beforeLoad`, `loader`, `head`) must `await import()` heavy modules such as `@/integrations/supabase/client`; a static import there ships the auth library to every public form visitor.
- Public data fetchers (`getPublicQuiz`, `getBookingPage`, `submitQuiz`) fetch in as few sequential round trips as possible: nested PostgREST embeds for parent/child rows, `Promise.all` for independent lookups, every lookup scoped by the form's own `organization_id`.
- Fonts are self-hosted via `@fontsource-variable/*` and imported in `src/styles.css`; no third-party render-blocking stylesheets in `__root.tsx`.
- The Meta Pixel script (`fbevents.js`) is injected after window load/idle by `src/lib/tracking.ts`; events queue in the `fbq` stub, so call sites keep calling `trackPixel` unchanged.
- Public form HTML is not edge-cached, so edits to a form show up on the next visit.
