// Orchestrator: runs on every scheduled tick.
// Reads whatever goals you've typed into the dashboard, decides which agents
// should act on them, queues tasks, then runs each role agent in sequence.

const { askClaude, log, getOpenGoals, queueTask, heartbeat } = require("./lib");
const builder = require("./roles/builder");
const qa = require("./roles/qa");
const growth = require("./roles/growth");
const support = require("./roles/support");
const finance = require("./roles/finance");

const ROLES = { builder, qa, growth, support, finance };

async function planFromGoal(goal) {
  const plan = await askClaude({
    system: `You are the orchestrator for a solo-founder micro-SaaS (a receipt/invoice data extraction API).
Given a goal, break it into concrete tasks and assign each to exactly one of these agents:
builder (ships code/features), qa (tests things), growth (marketing/distribution/docs),
support (customer-facing responses), finance (pricing/cost tracking).
Respond ONLY as JSON: an array of {"agent": "...", "description": "..."}. Keep it to 1-4 tasks.`,
    prompt: `Goal: ${goal.text}`,
    maxTokens: 500,
  });

  try {
    return JSON.parse(plan.replace(/```json|```/g, "").trim());
  } catch {
    await log({ agent: "orchestrator", action: "failed to parse plan", detail: plan, status: "error", goal_id: goal.id });
    return [];
  }
}

async function main() {
  await heartbeat();
  await log({ agent: "orchestrator", action: "tick started" });

  const goals = await getOpenGoals();

  for (const goal of goals) {
    const tasks = await planFromGoal(goal);
    for (const t of tasks) {
      await queueTask({ agent: t.agent, description: t.description, goal_id: goal.id });
      await log({ agent: "orchestrator", action: `queued task for ${t.agent}: ${t.description}`, goal_id: goal.id });
    }
  }

  // Run every role agent — each one drains its own queue.
  for (const [name, role] of Object.entries(ROLES)) {
    try {
      await role.run();
    } catch (err) {
      await log({ agent: name, action: "run failed", detail: String(err), status: "error" });
    }
  }

  await log({ agent: "orchestrator", action: "tick complete" });
}

main().catch(async (err) => {
  console.error(err);
  await log({ agent: "orchestrator", action: "fatal error", detail: String(err), status: "error" });
  process.exit(1);
});
