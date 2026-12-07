# DEVELOPMENT_RULES.md — Coding Standards, Project Rules & `.ai` Maintenance Protocol

> **Last Updated:** 2026-12-07

---

## 1. Core Project Rules
1. **Direct Online Store Only:** BookWise sells books directly; never add third-party marketplace/seller logic.
2. **Confirmed Stack:** React + Vite + JavaScript (ESM) + Tailwind CSS + Supabase (publishable key only in frontend; service-role & Razorpay secrets in Supabase Edge Function Secrets only).
3. **Additive SQL Migrations:** Keep schema, triggers, functions, RLS policies, and grants inside versioned additive SQL scripts (`database_setup.sql` -> `phase2_customer_setup.sql` -> `phase3_staff_setup.sql` -> `phase4_payments_gst_invoices.sql`). Never execute destructive SQL remotely.
4. **Never Invent Business Data:** No fake GSTINs, fabricated HSN/GST rates, invented shipping charges, or live Razorpay keys in code or docs.
5. **Decimal-Safe Monetary Arithmetic:** Perform monetary, discount, tax, and paise splits using integer paise (`src/lib/gstCalculator.js` & SQL `bigint`/`numeric`), never unrounded JS floats.
6. **Design System Compliance (`ref/DESIGN.md`):** Use centralized CSS tokens, `Cormorant Garamond` + `DM Sans`, WCAG 2.2 AA focus & contrast, and `prefers-reduced-motion`.

## 2. Mandatory `.ai/` Maintenance Protocol
- Keep `.ai/CURRENT_STATE.md`, `.ai/PROGRESS.md`, `.ai/TASKS.md`, `.ai/DEVELOPMENT_LOG.md`, `.ai/DATABASE_SCHEMA.md`, `.ai/FILE_MAP.md`, `.ai/DECISIONS.md`, `.ai/BUGS_AND_ISSUES.md`, `.ai/TESTING.md`, `.ai/DEPLOYMENT.md`, `.ai/PROJECT_CONTEXT.md`, and `.ai/DEVELOPMENT_RULES.md` synchronized with verified outputs only.
