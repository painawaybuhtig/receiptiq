# ReceiptIQ — autonomous agent-run micro-SaaS

A receipt/invoice data extraction API, operated by a small team of role-based
AI agents (orchestrator, builder, QA, growth, support, finance) that run on a
schedule via GitHub Actions, share memory in Supabase, and report to a
management dashboard where you set goals and watch results.

## What's real-money vs. free

- **Free:** GitHub + Actions, Supabase (free tier), Cloudflare Workers (free tier), the dashboard host.
- **Small ongoing cost:** Anthropic API usage (agents "thinking" + the product's own extraction calls). Design keeps this to routine cents/month at low volume — the finance agent tracks it against revenue automatically.
- **Only-when-you-earn cost:** Stripe takes a % of real transactions. No cost if there are no sales yet.

## One-time setup (about 25 minutes, all with your Gmail account)

Do these in order. Everything except Stripe and the Anthropic API key can be created with just the Gmail login — no other personal info needed.

1. **GitHub** — sign up with the Gmail account. Create a new repo, push this folder to it.
2. **Supabase** — sign up with Gmail, create a new project. Run `supabase/schema.sql` in the SQL editor. Copy your Project URL and `service_role` key.
3. **Cloudflare** — sign up with Gmail, install `wrangler` (`npm i -g wrangler`), run `wrangler deploy api/extract.js`. This gives you your live API endpoint.
4. **Anthropic Console** (console.anthropic.com) — sign up with Gmail, add a payment method (this is the one real recurring cost, typically very small at low volume), generate an API key.
5. **Stripe** — sign up with your real name/bank details (legally required to receive payouts — this is the only step that can't use just the Gmail account). Grab your API key for later when you wire up billing.
6. **Install Claude Code's GitHub App** (this is what lets the Builder agent actually write code and open PRs, not just draft text). Easiest path: install the `@anthropic-ai/claude-code` CLI locally (`npm i -g @anthropic-ai/claude-code`), run `claude` once, then run `/install-github-app` from inside it as the repo admin. It walks you through installing the GitHub App and adding the right secret automatically. (Needs Node.js — same requirement as the rest of this stack.)
7. In your GitHub repo → Settings → Secrets and variables → Actions, add (if `/install-github-app` didn't already add some of these):
   - `ANTHROPIC_API_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_KEY`
   - `BUILDER_DISPATCH_TOKEN` — a fine-grained GitHub personal access token with `repo` scope, so the Builder agent can trigger Claude Code runs
8. Push to `main`. The `agents.yml` workflow will start running every 6 hours automatically — or trigger it manually from the Actions tab to test immediately.

## How you steer it

You don't touch code week to week. You add a row to the `goals` table (via the dashboard) like:
> "Get our first 10 free-tier signups this week"
> "Draft pricing tiers and update the docs"
> "Look into why latency spiked yesterday"

The orchestrator picks it up on the next tick, breaks it into tasks, and the right
agents act on it. Everything they do is logged to `agent_logs` — that's what
populates your dashboard's live feed.

## Claude Code: the Builder agent's hands

The Builder agent no longer just drafts text — when the orchestrator queues
it a task, it fires a `repository_dispatch` event that triggers
`.github/workflows/claude-builder.yml`, which runs the real Claude Code
agent (`anthropics/claude-code-action@v1`) inside your repo. It reads actual
files, makes the change, and opens a PR, following the rules in `CLAUDE.md`.

You can also talk to it directly: tag `@claude` in any GitHub issue or PR
comment and it'll respond, same as tagging a human collaborator.

## The one guardrail I'd keep

`CLAUDE.md` hard-codes it, and it's worth knowing: **Claude Code never
merges to `main` itself.** It commits to a new branch and opens a PR; you
review and click merge. This is the one place I'd push back on full "zero
intervention" — an unreviewed bad deploy can take a paying customer's
integration down. Everything else (planning, drafting, reviewing, writing
the code itself) is fully automated; approval is the one tap you keep.

## Files

```
agents/
  orchestrator.js       # the CEO agent — plans from your goals, delegates
  lib.js                 # shared Claude + Supabase helpers
  roles/
    builder.js
    qa.js
    growth.js
    support.js
    finance.js
api/
  extract.js              # the actual paid product endpoint (Cloudflare Worker)
supabase/
  schema.sql              # run once to set up shared agent memory + product tables
.github/workflows/
  agents.yml               # the free scheduler that replaces a server
  claude-builder.yml       # real Claude Code runs — Builder tasks become PRs
CLAUDE.md                  # standing rules for every Claude Code run
```
