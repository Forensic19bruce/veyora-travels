# VEYORA TRAVELS — Registration UI (Milestone 1)

A responsive, original-branded registration-page frontend for Veyora Travels.

## Current milestone scope

This is a **frontend-only prototype**. It includes the registration interface and client-side form checks. It does **not** yet create accounts, save personal information, store passwords, send verification emails, or connect to a database/authentication provider. The sign-in link is a placeholder; login, terms, and privacy routes are not implemented yet.

Do not enter real passwords or sensitive personal information into this prototype.

## Requirements

- Node.js 20.9 or later
- npm

## Run locally

1. Extract the project folder.
2. Open a terminal in the folder containing `package.json`.
3. Run:

   ```bash
   npm install
   npm run dev
   ```

4. Open `http://localhost:3000` in your browser.

To check TypeScript:

```bash
npm run typecheck
```

To create the static production export:

```bash
npm run build
```

The exported website is written to the `out` folder.

## Cloudflare Pages deployment (static export)

Connect this GitHub repository to Cloudflare Pages and use:

- Framework preset: **Next.js (Static HTML Export)** if offered; otherwise **None**
- Build command: `npm run build`
- Build output directory: `out`
- Production branch: `main` (or the repository's actual default branch)
- Root directory: `/` (the folder containing `package.json`)

This static export is appropriate for the current frontend-only milestone. Authentication, database access, secure document uploads, and server-side workflows will require a backend integration and a deployment architecture designed for those features before they are added.

## Project structure

```text
veyora-travels/
├── app/
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── .gitignore
├── next-env.d.ts
├── next.config.ts
├── package.json
├── postcss.config.js
├── tailwind.config.ts
└── tsconfig.json
```
