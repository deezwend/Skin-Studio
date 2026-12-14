import {
  actions,
  agentIds,
  manage,
  type Action,
  type Agent,
} from "./agents.ts";
const [verb, ...selected] = process.argv.slice(2);
const action = (verb ?? "status") as Action;
const targets =
  action === "status" && !selected.length ? agentIds : (selected as Agent[]);
if (
  !actions.includes(action) ||
  !targets.length ||
  targets.some((a) => !agentIds.includes(a))
) {
  console.error(
    "connect | status | test | remove   codex | claude | antigravity | cursor",
  );
  process.exitCode = 2;
} else {
  for (const a of new Set(targets)) {
    const result = await manage(a, action);
    console.log(
      JSON.stringify(result, (k, v) => (k === "prompt" ? undefined : v)),
    );
    if (!result.ok) process.exitCode = 1;
  }
}
