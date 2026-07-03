-- ReceiptIQ: shared database for agent memory, ops tracking, and the product itself
-- Run this in the Supabase SQL editor once your project is created.

-- ============ AGENT OPERATIONS ============

-- Goals you set ad-hoc from the dashboard. The orchestrator reads open goals each run.
create table if not exists goals (
  id uuid primary key default gen_random_uuid(),
  text text not null,
  status text not null default 'open', -- open | in_progress | done | abandoned
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Every agent action gets logged here. This is what powers the dashboard's live feed.
create table if not exists agent_logs (
  id uuid primary key default gen_random_uuid(),
  agent text not null,       -- orchestrator | builder | qa | growth | support | finance
  action text not null,      -- short summary, e.g. "drafted pricing page copy"
  detail text,                -- longer output, reasoning, or links
  status text not null default 'info', -- info | success | warning | error
  goal_id uuid references goals(id),
  created_at timestamptz not null default now()
);

-- Tasks the orchestrator hands to other agents, so you can see the queue.
create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  agent text not null,
  description text not null,
  status text not null default 'queued', -- queued | active | done | blocked
  goal_id uuid references goals(id),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

-- Daily cost/revenue snapshot so the finance agent (and dashboard) can track burn vs. income.
create table if not exists ledger (
  id uuid primary key default gen_random_uuid(),
  day date not null default current_date,
  revenue_cents integer not null default 0,
  api_cost_cents integer not null default 0,
  notes text,
  created_at timestamptz not null default now()
);

-- ============ PRODUCT: RECEIPT EXTRACTION API ============

create table if not exists api_keys (
  id uuid primary key default gen_random_uuid(),
  customer_email text not null,
  key_hash text not null unique,
  plan text not null default 'free', -- free | pay_as_you_go | pro
  requests_this_month integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists extraction_requests (
  id uuid primary key default gen_random_uuid(),
  api_key_id uuid references api_keys(id),
  status text not null default 'succeeded', -- succeeded | failed
  latency_ms integer,
  created_at timestamptz not null default now()
);

-- Keepalive row: the scheduled workflow touches this every run so the free
-- Supabase project never sits idle for 7 days and gets auto-paused.
create table if not exists heartbeat (
  id int primary key default 1,
  last_ping timestamptz not null default now()
);
insert into heartbeat (id, last_ping) values (1, now())
  on conflict (id) do update set last_ping = now();
