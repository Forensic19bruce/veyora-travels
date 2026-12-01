# VEYORA TRAVELS – Feature upgrade and release notes

This package is an additive development overlay based on the previously supplied `VEYORA_TRAVELS_COMPLETE_DEVELOPMENT.zip` / feature-upgrade source. It is **not guaranteed to be byte-for-byte identical to the latest GitHub repository**. Merge into the latest repository; do not replace `.git`, and compare files before overwriting anything that may have changed since the source package was supplied.

## Included
- Existing Next.js 15 / React 19 website structure and existing public pages retained.
- Customer document centre: multiple PDF/JPG/PNG/DOC/DOCX uploads, category metadata, private bucket, signed downloads and deletion.
- Opportunity directory: search, category and country filters, source/verification information, extended opportunity details and Veyora review fee display.
- Customer application submission with consent, duplicate guard, reference number, opportunity/deadline check, and pending-payment vs zero-fee state distinction.
- Customer portal application status and status-history display (requires migration).
- Admin application queues, status controls, document review metadata, and opportunity creation/publication controls.
- Additive Supabase migration in `supabase/migrations/20261129_veyora_application_and_document_upgrade.sql`.

## Critical limitations before production
1. Apply and test the migration in a staging Supabase project first. It assumes the existing baseline schema from `supabase/schema.sql`, including `documents`, `opportunities`, `applications`, `profiles`, `contact_messages`, and the private `customer-documents` bucket.
2. Payment ledger is a foundation only. No M-Pesa Daraja, card gateway, webhook signature/receipt validation or settlement reconciliation is implemented. Do not accept manual screenshots or set `payment_status='paid'` from a browser. Keep fee-bearing submissions in `pending` until a verified provider callback is implemented.
3. Email/SMS notifications are not configured. Status history is recorded in the database and shown in the customer portal; it is not outbound notification delivery.
4. No claim is made that the application has passed a production build. Dependency installation timed out in this environment; run `npm ci` (if a lockfile is present) or `npm install`, then `npm run typecheck` and `npm run build` on the development machine before deployment.
5. The source package may not include the latest GitHub changes. Merge carefully into the latest `main` branch and preserve `.git`, environment variables and Cloudflare configuration.
6. Do not deploy or apply the migration to production until the schema has been reviewed, tested with customer and administrator accounts, and a real payment provider integration has been completed if paid applications are enabled.

## Money representation
`review_fee_amount` is stored as an integer in minor currency units. Confirm the chosen currency's minor-unit convention and display/checkout conversion before collecting money. Admin fee field currently expects minor units.

## Admin security
Admin UI checks trusted `app_metadata.role=admin`; database RLS remains the security boundary. Set admin role only from a trusted Supabase administrative environment, never from user-editable metadata.
