# VEYORA TRAVELS — Final deployment package

**Brand:** VEYORA TRAVELS  
**Tagline:** YOUR JOURNEY, OUR PRIORITY.  
**Target:** Kenya first, with an international audience  
**Hosting target:** Cloudflare Pages (static export)  
**Backend target:** Supabase (Auth, Postgres and private Storage)

This package consolidates the public website, account flows, customer portal, opportunity directory, administrator view, contact-protection Edge Function source, database schema and deployment instructions into one project.

## Read this before using it

The Supabase project, database tables, RLS policies, private storage bucket and `public-contact` Edge Function have been created/deployed. The public website has since been deployed successfully to Cloudflare Pages at https://veyora-travels.pages.dev. This package is a consolidated development handoff for the next release. It is **not yet cleared for real customer documents or paid services**: Auth redirect/email settings, the Turnstile keys/secrets, real-account tests and a complete production build must be verified before launch.

The app is intentionally a Next.js static export (`out/`) so it can be hosted by Cloudflare Pages. The TypeScript configuration excludes the Deno-based Supabase Edge Function directory from the Next.js browser-app typecheck; Edge Functions must be validated/deployed separately with the Supabase tooling. Authentication and data operations run from the browser through the Supabase publishable key and are protected by Postgres Row Level Security (RLS). **Never put a Supabase `service_role` key or secret key in this project, in GitHub, or in any `NEXT_PUBLIC_` variable.**

## Included features

- Responsive public website: Home, About, Travel, Study Abroad, Opportunities, Visa Guidance, Destinations and Contact.
- Register, sign-in and password-reset request screens using Supabase Auth once configured.
- Customer portal: profile editing, application history and withdrawal of still-submitted applications; private PDF/JPG/PNG document uploads up to 5 MB, signed downloads and deletion. Failed document metadata writes trigger a storage cleanup attempt.
- Administrator console: trusted role check; opportunity creation and verification/publication management; application status queue; private customer document access using signed URLs; contact inbox.
- Opportunity directory: displays only published database listings, includes source links and verification labels, and supports an authenticated expression of interest.
- Administrator view: checks the trusted `app_metadata.role = admin` claim before showing listings or the customer application queue. RLS policies also enforce administrator permissions at the database layer.
- Initial Terms and Privacy drafts (legal review still required).
- Supabase SQL schema with RLS, least-privilege grants, private storage and a service-role-only contact rate-limit table.
- Deployed Supabase Edge Function `public-contact`: server-side Turnstile verification and a limit of three enquiries per IP hash per hour.

## Technology

- Next.js 15.5.29 (patched 15.x maintenance line at package creation), React 19.1.1, TypeScript
- Supabase JS 2.119.2
- Tailwind CSS configuration plus custom responsive CSS
- Cloudflare Pages static export

## 1. Run locally (optional but recommended)

Install Node.js 20.9 or newer (Node 22 LTS is suitable), then open a terminal in the project folder:

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

Check types:

```bash
npm run typecheck
```

Create the production static export:

```bash
npm run build
```

The generated website is in `out/`. Do not upload `node_modules`, `.next` or `out` to GitHub; Cloudflare builds from source.

## 2. Create and configure Supabase

1. The dedicated `veyora-travels` project (`onbacdaueadxhyqrmnaq`) exists in Mumbai (`ap-south-1`). Six public tables have RLS enabled, the private document bucket exists, and the contact Edge Function is deployed.
2. The project is currently quoted at $0/month for the selected setup. Free-plan quotas, pausing rules and backup options can change; check the current plan before relying on it for business-critical customer records.
3. `.env.example` contains the project URL and placeholders for public keys. The publishable key is intended for browser use; never use a secret or service-role key in the frontend.
4. In Supabase **Authentication → URL Configuration**, set the Site URL to `https://veyora-travels.pages.dev` and add these Redirect URLs:
   - `https://veyora-travels.pages.dev/**`
   - `http://localhost:3000/**` (for local testing)
5. Keep email confirmation enabled. The default Supabase email sender has restrictive delivery limits; configure a trusted custom SMTP provider before launch and test a real confirmation and password-reset email.
6. In **Storage**, confirm `customer-documents` is **private**, with a 5 MB limit and PDF/JPG/PNG allow-list.

### Environment variables

Copy `.env.example` to `.env.local` for local testing and fill in:

```env
NEXT_PUBLIC_SUPABASE_URL=https://onbacdaueadxhyqrmnaq.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
NEXT_PUBLIC_TURNSTILE_SITE_KEY=YOUR_CLOUDFLARE_TURNSTILE_SITE_KEY
```

The URL, publishable key and Turnstile site key are public browser settings. Database safety comes from RLS. Never add a service-role or secret key to a `NEXT_PUBLIC_` variable.

## 3. Set up the first administrator safely

The administrator role is read from the Supabase Auth user's **app_metadata**, not `user_metadata` (which users can edit themselves).

1. Create your own account through the site after Supabase is configured and confirm the email.
2. In Supabase **Authentication → Users**, open your user and edit the trusted app metadata / custom claims using the dashboard's supported UI. Set:

```json
{"role":"admin"}
```

3. If the dashboard does not provide a supported app-metadata editor, use the Supabase SQL Editor as the project owner, replacing the email with the exact administrator email:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
where email = 'YOUR_ADMIN_EMAIL';
```

4. Sign out and sign back in so the trusted claim is refreshed. Open `/admin/`. The page and RLS independently enforce access.

Do not create a public “make me admin” form or trust `user_metadata.role`. If the current Supabase dashboard does not expose a supported app-metadata editor, stop and use a trusted server-side administrative process; never work around this by putting a service-role key in the browser.

## 4. Add opportunity listings

Use Supabase **Table Editor → opportunities** or a trusted administrator workflow. Each listing must include:

- `title`, `provider`, `country`, `category`, `summary`
- `source_url` linking to the original employer, institution, scholarship provider or official source
- `deadline` if stated by the source
- `verification_status`: `verified`, `pending_verification` or `expired`
- `status`: use `draft` until reviewed; set `published` only when ready for public display
- `last_checked_at`: date/time the source was last reviewed

Do not invent employers, scholarships, institutions, job vacancies, partnerships or deadlines. Re-check links and dates regularly. Mark closed/expired listings promptly. Veyora must not describe itself as a licensed recruitment agency unless it has the required authorization. Employment placement must be handled only through appropriately authorized providers/partners.

## 5. Deploy to Cloudflare Pages

The existing Cloudflare Pages project can be updated from GitHub when you decide to deploy the consolidated version.

1. Upload/commit the **contents** of this project to the root of the `veyora-travels` GitHub repository. The repository root must contain `package.json`, `next.config.ts`, and `app/`.
2. In Cloudflare Pages → your project → Settings → Environment variables, add these variables for **Production** and **Preview**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
3. Use these build settings:
   - Framework preset: `Next.js (Static HTML Export)` or `None`
   - Build command: `npm run build`
   - Build output directory: `out`
   - Root directory: blank (repository root)
   - Production branch: `main`
4. Save and trigger a deployment. Cloudflare should build the repository and publish the `out` directory.
5. Test the deployed site using a fresh browser session and a mobile device.

## 6. Database script caution

The initial schema has already been applied to the dedicated Veyora Supabase project and verified. `supabase/schema.sql` remains an initial setup script, not a repeatable migration. Do not run it again against the live project. If it reports that a policy or object already exists, stop rather than repeatedly rerunning the full file; inspect the project state first. The application submission policy also rejects expired opportunities and opportunities whose stated deadline has passed.

## 7. Release validation checklist

The Next.js build must pass on Cloudflare before treating this package as a release. The local preparation environment could not complete `npm install` because package-registry access timed out, so a successful local typecheck/build is not claimed. The last known Cloudflare deployment succeeded on commit `a8877fc` (48 seconds).

## 8. Pre-launch checks still required

Before using this for real customers, test all of the following:

- Sign-up, confirmation email, sign-in, sign-out and password reset.
- Customer cannot view another customer's profile, application or files.
- Customer cannot create or edit opportunity listings.
- Non-admin cannot open `/admin/` or use admin database actions.
- Admin can add, edit, close and review opportunities and update application workflow statuses.
- Customer can download only their own private documents using a short-lived signed link.
- Private files cannot be opened by a different account or anonymous visitor.
- Upload size/type restrictions work.
- Contact form: configure Turnstile keys/secrets, then test successful submission, invalid CAPTCHA and rate limiting.
- Mobile, keyboard navigation, error states and broken links.
- Backup/export and incident-response procedure exists.

### Contact form protection (required before activation)

The public contact form now calls the deployed `public-contact` Edge Function. It does not insert directly from the browser. The function validates Cloudflare Turnstile and limits each hashed source IP to three enquiries per hour. It currently returns a safe configuration error until the owner supplies the keys below.

1. In Cloudflare, open **Turnstile**, create a widget for `veyora-travels.pages.dev` (add any custom domain later), and copy its **site key** and **secret key**.
2. Add the site key as `NEXT_PUBLIC_TURNSTILE_SITE_KEY` in Cloudflare Pages Production and Preview environment variables and in local `.env.local`.
3. In Supabase → Project Settings → Edge Functions → Secrets, add `TURNSTILE_SECRET_KEY` (the Turnstile secret) and `RATE_LIMIT_SALT` (a long random value generated privately). Do not paste either secret into GitHub or this chat.
4. The Edge Function uses Supabase's server-side `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` environment values; do not copy them into the frontend.
5. Test a valid form submission, a failed CAPTCHA and the rate limit before enabling the public form.

## 8. Legal and operational readiness

The Terms and Privacy pages are initial drafts, not legal advice. Have a Kenyan data-protection/legal professional review them against the Kenya Data Protection Act, 2019, applicable regulations, the actual data flows, retention schedule, cross-border processors and any required registration/consents. Establish a customer support contact, transparent price list, refund/cancellation policy, supplier due diligence and complaint-handling process before taking payments.

Veyora must not promise visas, jobs, admissions or scholarships. Government authorities, employers, institutions and funders make those decisions. Always direct users to official sources and clearly label any information that is pending verification or expired.

## Project structure

```text
app/                 Public pages and customer/admin routes
components/          Shared navigation, forms, portal components
lib/supabase.ts      Browser Supabase client
supabase/schema.sql  Database, RLS and private storage policies
supabase/functions/  Supabase Edge Function source
.env.example         Required public environment variable names
```

## Build verification note

The source was syntax-parsed, but a complete `npm install`, `npm run typecheck` and `npm run build` have not yet succeeded in the build environment because DNS resolution for `registry.npmjs.org` failed. Run these checks on a machine with npm registry access before deploying. A lockfile is not included for the same reason; generate and commit `package-lock.json` with `npm install` after dependencies resolve.

## Free-tier note

The project is designed to start on free tiers, but third-party free plans have quotas and can change. A $0 setup does not mean unlimited traffic, email delivery, storage, database capacity, backups or support. Check current provider terms and plan for backups before relying on the platform operationally.
