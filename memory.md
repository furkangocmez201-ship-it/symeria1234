# Project memory

## Product intent & audience

- Affiliate-based product catalog app (Next.js + Tailwind + shadcn/ui + lucide-react). Admin adds products from their computer; visitors browse and use affiliate links.
- Admin-only content management; anonymous visitors read-only.
- Schema includes: products, product images, stores, brands, categories, subcategories, collections, collection-product joins, magazine articles, article blocks, affiliate link check records. Seeded with 5 main + 21 sub categories (Giyim, Çantalar, Ayakkabılar, Takılar, Aksesuarlar); product/collection/article tables left empty (no demo data, per user).

## Brand personality & voice

- Not specified; per `.bolt/prompt` designs must be distinctive, production-quality, not cookie-cutter.

## Visual design & UX direction

- Admin review UI: side-by-side comparison of uploaded photo vs. scraped store title/image/price, with "Doğrula" / "Reddet" actions; show match score and system evaluation for admin decision.
- Draggable image ordering with "main photo" concept; upload validation feedback for type/size errors.
- Link status labels: accessible / broken / blocked / mismatch / uncertain; never show false "verified"; show last-checked timestamp and re-check button. Parameter-loss warnings must be visually distinct from "broken link".
- Content in Turkish.

## Decisions, constraints & rationale

- Stack per `.bolt/prompt`: Next.js, Tailwind, shadcn/ui, React hooks, lucide-react; no extra UI/icon packages.
- Supabase backend: Storage (`product-images` bucket, paths `urunler/<id>/ana.jpg`) + Edge Functions. Server-side validation (jpg/png/webp, ~5 MB); replace deletes old file; deleting main photo promotes first extra. Writes admin-only, public read-only — enforced via RLS.
- User approved all three core systems, with two binding modifications:
  1. **No auto-publishing in v1** — even high-confidence matches wait for admin approval; system shows match score/evaluation, final publish decision is admin's. (Supersedes earlier "auto-publish on match" rule.)
  2. **Affiliate tracking param loss ≠ broken link** — parameter preservation and redirect outcome are evaluated separately; warning on param loss, but don't mark broken without knowing the network's tracking method.
- Link checking: server-side Edge Function — format/https/domain allowlist, HTTP status + redirect chain (404/410 broken; 429/403 blocked), param-preservation check (warning only), final redirect target vs. expected store domain. Allowlist managed in panel; checks are point-in-time snapshots.
- Product–link matching: scrape schema.org/Product (fallback: title/images/price/ID); score via name/image similarity, price consistency, product ID match → match/mismatch/uncertain; non-certain results need manual verification; reject sets product inactive. Image comparison is URL-similarity, not pixel-based.
- DB + security infrastructure built and tested: RLS hides drafts/review/passive products from visitors; publishing without affiliate URL blocked at DB level; visitor write permissions fully revoked; test records cleaned. Storage admin-write/public-read verified.
- Build order (user-mandated): DB/security first ✅ → product catalog, image upload, affiliate check, matching system incrementally. Real tests each phase, show results; never mark unfinished features as complete.
- Authentication required for admin writes; secrets/tokens in secure storage only, never in memory/code.

## Open questions & assumptions

- Admin login (email/password) and product add/upload UI not yet built — next phase, pending user go-ahead.
- Edge Function for affiliate link checking not yet implemented.
- Supabase credentials/config assumed set up correctly since DB tests passed.
- Store domain allowlist and affiliate networks still undefined.
- Bot protection / JS-rendered pages may limit automated checks — acceptable, falls back to manual review.
- Re-check scheduling (periodic vs. manual) undecided.