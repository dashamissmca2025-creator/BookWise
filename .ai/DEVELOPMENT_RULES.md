# DEVELOPMENT_RULES.md — Coding Standards, Project Rules & `.ai` Maintenance Protocol

> **Last Updated:** 2026-12-03 (Step 5 Aligned)

---

## 1. Core Project Rules
1. **Direct Online Store Only:** BookWise sells books directly; never add third-party marketplace/seller logic.
2. **Confirmed Stack:** React + Vite + JavaScript (ESM) + Tailwind CSS + Supabase (`anon` key only in frontend).
3. **Single SQL Source of Truth:** All database schema, triggers, functions, RLS policies, Storage buckets, and essential seeds live in `c:\Project\database_setup.sql`. Do not create disconnected SQL setup files.
4. **Never Execute Owner's SQL Remotely:** The owner executes `database_setup.sql` manually in Supabase SQL Editor. Never claim the DB is live until verified by the owner.
5. **Never Invent Business Data:** No fake customers, fake orders, fake GSTIN, invented tax rates, or hardcoded sales numbers. Mark unapproved modules/configs clearly as pending.
6. **Design System Compliance (`ref/DESIGN.md`):** Use centralized CSS tokens (`#24382D`, `#F7F4EE`, `#EFE8DE`, `#B79A62`, `#20251F`), `Cormorant Garamond` + `DM Sans`, WCAG 2.2 AA focus & contrast, and `prefers-reduced-motion`.

## 2. Schema-Frontend Consistency Rule
- Every `src/services/*.js` query must match exact table names, column names, enums, and RPC signatures in `database_setup.sql`.
- If a schema change is required, update `database_setup.sql`, `.ai/DATABASE_SCHEMA.md`, affected services/forms, and instruct the owner how to re-run or migrate safely.

## 3. Mandatory `.ai/` Maintenance Protocol
- Update `.ai/TASKS.md`, `.ai/PROGRESS.md`, `.ai/DEVELOPMENT_LOG.md`, and `.ai/CURRENT_STATE.md` after every task/phase.
- Update `.ai/FILE_MAP.md` when adding/removing files, `.ai/DATABASE_SCHEMA.md` when altering SQL, `.ai/DECISIONS.md` on decisions, `.ai/BUGS_AND_ISSUES.md` on bugs, and `.ai/TESTING.md` with exact commands and observed outputs.
