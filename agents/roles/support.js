const { askClaude, log, getQueuedTasks, completeTask } = require("../lib");

async function run() {
  const tasks = await getQueuedTasks("support");

  for (const task of tasks) {
    const reply = await askClaude({
      system: `You are the Support agent for ReceiptIQ, a receipt/invoice data extraction API.
Write a clear, friendly, accurate reply to the customer's question. If the question requires
account access, refunds, or anything sensitive, say it will be escalated instead of guessing.`,
      prompt: task.description,
      maxTokens: 400,
    });

    await log({
      agent: "support",
      action: `drafted reply: ${task.description}`,
      detail: reply,
      status: "success",
      goal_id: task.goal_id,
    });

    await completeTask(task.id);
  }
}

module.exports = { run };
