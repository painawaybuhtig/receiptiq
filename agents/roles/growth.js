const { askClaude, log, getQueuedTasks, completeTask } = require("../lib");

async function run() {
  const tasks = await getQueuedTasks("growth");

  for (const task of tasks) {
    const output = await askClaude({
      system: `You are the Growth agent for ReceiptIQ, a receipt/invoice data extraction API
aimed at developers building expense, accounting, or bookkeeping tools. Draft the requested
marketing artifact (launch post, doc snippet, outreach message, directory listing copy, etc).
Be concrete and specific to this product. No generic filler.`,
      prompt: task.description,
      maxTokens: 700,
    });

    await log({
      agent: "growth",
      action: `drafted: ${task.description}`,
      detail: output,
      status: "success",
      goal_id: task.goal_id,
    });

    await completeTask(task.id);
  }
}

module.exports = { run };
