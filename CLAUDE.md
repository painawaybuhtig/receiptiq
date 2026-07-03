# ReceiptIQ — CLAUDE.md

Standing rules for any Claude Code session working in this repo, including
automated runs triggered by the Builder agent via GitHub Actions.

## What this project is
An autonomously-operated micro-SaaS: a receipt/invoice data extraction API.
A small team of role-based agents (see `agents/`) plans and executes work.
Claude Code is the "hands" the Builder agent uses to actually touch code.

## Guardrails (do not violate these, ever)
- **Never merge to `main` directly.** Always commit to a new branch and open
  a PR. A human (the founder) reviews and merges by hand. This is the one
  place automation stops short of full autonomy, deliberately.
- **Never commit secrets.** API keys, Supabase service keys, and Stripe keys
  live in GitHub Actions secrets / environment variables only, never in code
  or commit messages.
- **Never modify `supabase/schema.sql` destructively.** Additive migrations
  only (new tables/columns). If a destructive change seems necessary, open
  a PR explaining why instead of applying it.
- **Never change billing/pricing logic** (Stripe integration, plan limits)
  without flagging it clearly in the PR description as a pricing-affecting
  change — this needs explicit founder sign-off.
- **Keep changes scoped to the task given.** Don't refactor unrelated code
  "while you're in there." Small, reviewable diffs.

## Coding standards
- Node.js, CommonJS (`require`/`module.exports`) in `agents/`, matching the
  existing style — don't introduce a bundler or switch to ESM.
- Cloudflare Worker code in `api/` should stay dependency-free where
  possible (no npm packages) to keep deploys fast and free-tier friendly.
- Every new agent action must be logged via `agents/lib.js`'s `log()` so it
  shows up on the dashboard. Silent actions are not acceptable in this system.
- Prefer the cheapest model that can do the job (see `agents/lib.js` —
  Haiku is default). Only reach for a stronger model when the task
  genuinely requires deeper reasoning (e.g. non-trivial code generation).

## When responding to an automated Builder task
1. Read the task description from the prompt.
2. Make the smallest change that accomplishes it.
3. If the task is ambiguous or risks violating a guardrail above, stop and
   open a PR with just an explanation + questions instead of guessing.
4. Always open a PR. Never leave uncommitted work.
