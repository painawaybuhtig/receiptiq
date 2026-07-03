const { supabase, askClaude, log, getQueuedTasks, completeTask } = require("../lib");

const FREE_TIER_CEILINGS = {
  supabase_db_mb: 500,
  supabase_egress_gb_month: 5,
  github_actions_min_month: 2000, // only matters if repo is private
};

async function checkLedger() {
  const rows = await supabase("ledger?order=day.desc&limit=7");
  const revenue = rows.reduce((s, r) => s + r.revenue_cents, 0);
  const cost = rows.reduce((s, r) => s + r.api_cost_cents, 0);
  const margin = revenue - cost;

  await log({
    agent: "finance",
    action: `7-day snapshot: revenue $${(revenue / 100).toFixed(2)}, API+infra cost $${(cost / 100).toFixed(2)}, margin $${(margin / 100).toFixed(2)}`,
    status: margin < 0 ? "warning" : "success",
  });
}

async function run() {
  await checkLedger();

  const tasks = await getQueuedTasks("finance");
  for (const task of tasks) {
    const analysis = await askClaude({
      system: `You are the Finance agent for ReceiptIQ, a bootstrapped micro-SaaS on free-tier
infrastructure with real usage caps: ${JSON.stringify(FREE_TIER_CEILINGS)}.
Answer the request with concrete numbers and a clear recommendation, not generic advice.`,
      prompt: task.description,
      maxTokens: 500,
    });

    await log({
      agent: "finance",
      action: `analysis: ${task.description}`,
      detail: analysis,
      status: "success",
      goal_id: task.goal_id,
    });

    await completeTask(task.id);
  }
}

module.exports = { run };
