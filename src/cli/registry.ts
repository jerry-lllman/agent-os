import { ClaudeAdapter } from "./claude-adapter.js";
import { CodexAdapter } from "./codex-adapter.js";
import { DshAdapter } from "./dsh-adapter.js";
import { CLI_IDS, type CliAdapter, type CliId, isCliId } from "./types.js";

const adapters: Record<CliId, CliAdapter> = {
  claude: new ClaudeAdapter(),
  codex: new CodexAdapter(),
  dsh: new DshAdapter(),
};

export function getCliAdapter(id: CliId): CliAdapter {
  return adapters[id];
}

export function listCliAdapters(): CliAdapter[] {
  return Object.values(adapters);
}

export function parseCliId(value: string | undefined): CliId {
  if (!value) return "claude";
  if (isCliId(value)) return value;
  throw new Error(
    `暂不支持 DEFAULT_CLI: ${value}，请填写 ${CLI_IDS.join("、")}`,
  );
}
