const { askClaude, log, getQueuedTasks, completeTask } = require("../lib");

async function run() {
  const tasks = await getQueuedTasks("qa");

  for (const task of tasks) {
    const review = await askClaude({
      system: `You are the QA agent for ReceiptIQ. Review the described work for correctness,
edge cases, and risk. Respond with a verdict (PASS / NEEDS_REVISION) and up to 3 bullet reasons.`,
      prompt: task.description,
      maxTokens: 400,
    });

    const status = review.toUpperCase().includes("NEEDS_REVISION") ? "warning" : "success";

    await log({
      agent: "qa",
      action: `reviewed: ${task.description}`,
      detail: review,
      status,
      goal_id: task.goal_id,
    });

    await completeTask(task.id);
  }
}

module.exports = { run };
