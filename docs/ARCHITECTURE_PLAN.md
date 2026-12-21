# HerdSense AI - AI-First Transformation Plan

Branch: `indranil-changes` (from `modification`). Existing features are preserved; this is an extension.

## Principles
- Supabase Auth is the only authentication authority (phone OTP). No custom OTP code.
- Service-role key lives only in backend/worker environment, never in frontend code.
- The AI assistant can only call an allowlisted set of backend actions; every call is validated and logged in `ai_actions`. No arbitrary SQL.
- All simulated data is flagged `is_synthetic = true` / `source = 'simulated'`. Predictions are surveillance indicators, not diagnoses.
- No external service (SMS, LLM, speech) is claimed to work until configured and tested.

## Farmer flow (dialpad)
1. Welcome: spoken in Bengali, Hindi and English. Press 1 Bengali, 2 Hindi, 3 English.
2. Press 1 Login or 2 Sign up. Enter mobile number on keypad, then OTP.
3. New farmer: AI onboarding. Existing farmer: main menu.
4. Main menu: 1 Add animal, 2 My animals, 3 Health check, 4 Alerts, 5 Ask AI, 6 Farm report, 7 Farm members, 8 Language, 9 Emergency vet. `*` repeats, `#` goes back.

## Components
- Frontend: React + Vite + Tailwind + framer-motion. Farmer shell (dialpad) plus existing pages as admin area.
- Backend: FastAPI verifies Supabase JWT, exposes assistant and action endpoints, runs inference.
- Worker: separate Python process for simulator, ingestion, inference, herd correlation, alerts, baselines, evaluation and reports. Idempotent jobs, retries, `job_runs` status.
- Voice: provider adapters (browser speech first; cloud providers later).
- Assistant: LLM adapter plus rule-based keypad fallback.

## Phases
0. Preservation report and test baseline
1. Supabase schema and RLS (this commit)
2. Phone OTP auth, protected routes, roles, JWT verification
3. Dialpad shell, language selection, spoken prompts
4. AI onboarding and assistant action engine
5. Animal registration (single and bulk) with automatic virtual devices
6. Worker: simulator, inference, herd correlation, alerts, Realtime
7. Reports, farm members, emergency vet, admin console
8. Hardening, tests, end-to-end acceptance

## Applying the migrations
Create a Supabase project, then run the files in `supabase/migrations/` in order (SQL Editor or Supabase CLI). In Authentication > Providers enable Phone and add test OTP numbers for local development.
