// Shared utilities used by every agent: call Claude, log to Supabase, read/write goals & tasks.

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;

async function supabase(path, options = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
      "Content-Type": "application/json",
      Prefer: options.prefer || "return=representation",
      ...(options.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`Supabase ${path} failed: ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

async function askClaude({ system, prompt, model = "claude-haiku-4-5-20251001", maxTokens = 800 }) {
  // Default to the cheapest capable model (Haiku) for routine agent work.
  // Bump to a stronger model only for tasks that genuinely need it (e.g. Builder writing code).
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) throw new Error(`Claude API failed: ${res.status} ${await res.text()}`);
  const data = await res.json();
  return data.content.map((b) => (b.type === "text" ? b.text : "")).join("\n").trim();
}

async function log({ agent, action, detail = null, status = "info", goal_id = null }) {
  console.log(`[${agent}] ${action}`);
  return supabase("agent_logs", {
    method: "POST",
    body: JSON.stringify([{ agent, action, detail, status, goal_id }]),
  });
}

async function getOpenGoals() {
  return supabase("goals?status=eq.open&order=created_at.asc");
}

async function queueTask({ agent, description, goal_id = null }) {
  return supabase("tasks", {
    method: "POST",
    body: JSON.stringify([{ agent, description, goal_id }]),
  });
}

async function getQueuedTasks(agent) {
  return supabase(`tasks?agent=eq.${agent}&status=eq.queued&order=created_at.asc`);
}

async function completeTask(id) {
  return supabase(`tasks?id=eq.${id}`, {
    method: "PATCH",
    body: JSON.stringify({ status: "done", completed_at: new Date().toISOString() }),
  });
}

async function heartbeat() {
  // Keeps the free Supabase project from auto-pausing after 7 days idle.
  return supabase("heartbeat?id=eq.1", {
    method: "PATCH",
    body: JSON.stringify({ last_ping: new Date().toISOString() }),
  });
}

module.exports = {
  supabase,
  askClaude,
  log,
  getOpenGoals,
  queueTask,
  getQueuedTasks,
  completeTask,
  heartbeat,
};
