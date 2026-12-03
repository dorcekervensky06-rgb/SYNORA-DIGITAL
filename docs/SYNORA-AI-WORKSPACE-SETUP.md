# SYNORA AI Workspace — activation

This feature set is isolated on branch `feat/synora-ai-workspace`. It does not modify the production branch or trigger a production deployment by itself.

## Included
- Private account-scoped conversation history (list, reopen, delete).
- PDF upload for authenticated users, text extraction, private Supabase Storage.
- Questions grounded in the selected PDF, with a clear instruction not to invent page references.
- Optional catalogue lookup for published SYNORA records with a direct access URL; source links are shown separately from the answer.
- Protected administrator overview at `/admin`.
- Daily limit of 50 logged-in AI requests per account.
- Supabase Storage bucket and owner-only policies migration.

## Required activation
1. Review and apply `supabase/migrations/20261203_synora_ai_workspace.sql` in the Supabase SQL Editor. This creates a private `user-documents` bucket and owner-scoped storage policies.
2. Confirm the existing `supabase/schema.sql` has already been applied. It defines `documents`, `conversations`, `messages`, `activity_events`, profiles, and the administrator metrics function.
3. Confirm server environment variables are present in the hosting environment:
   - `OPENAI_API_KEY`
   - `OPENAI_MODEL` (optional; defaults to `gpt-4o-mini`)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Promote the intended administrator account using the documented SQL statement at the end of `supabase/schema.sql`. Do not expose a service-role key in the browser.
5. Run `npm run typecheck` and `npm run build` before merging or deploying.

## Important limitations
- PDF text extraction currently supports text-based PDFs, not OCR for scanned/image-only PDFs.
- Files are limited to 6 MB and extracted text is capped at 80,000 characters per document; up to 28,000 characters are supplied to one AI request.
- The 50-request daily limit applies to authenticated accounts. Anonymous use remains available to preserve the existing assistant behavior.
- Catalogue retrieval is a best-effort title/description match over published records; it is not a full semantic/vector search.
- The admin dashboard is read-only. It does not expose destructive user or catalogue controls.
- Applying the storage migration and setting hosting secrets are operator actions; code changes alone do not perform them.
