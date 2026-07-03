const { log, getQueuedTasks, completeTask } = require("../lib");

// NOTE: Builder no longer just drafts text — it dispatches a real Claude Code
// run (see .github/workflows/claude-builder.yml) which reads the actual repo,
// makes the change, and opens a PR. Claude Code follows the rules in CLAUDE.md,
// most importantly: it never merges to main itself. You review and merge.
//
// This requires two repo secrets beyond the base setup:
//   GITHUB_TOKEN   — a token with repo scope (a fine-grained PAT is fine),
//                     used here to fire the repository_dispatch event.
//   GITHUB_REPO    — "yourusername/receiptiq"

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const GITHUB_REPO = process.env.GITHUB_REPO;

async function dispatchClaudeCode(task) {
  const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/dispatches`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      event_type: "builder-task",
      client_payload: { task: task.description },
    }),
  });
  if (!res.ok) throw new Error(`Failed to dispatch Claude Code run: ${res.status} ${await res.text()}`);
}

async function run() {
  const tasks = await getQueuedTasks("builder");

  for (const task of tasks) {
    await dispatchClaudeCode(task);

    await log({
      agent: "builder",
      action: `dispatched Claude Code run: ${task.description}`,
      detail: "Claude Code is working in a branch and will open a PR for review — see the Actions tab / your GitHub notifications.",
      status: "info",
      goal_id: task.goal_id,
    });

    // Mark done here since the task has been *handed off*; the Claude Code
    // workflow logs its own success/failure separately once it finishes.
    await completeTask(task.id);
  }
}

module.exports = { run };
