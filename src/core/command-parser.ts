import type { CliId } from "../cli/types.js";

export type SlashCommand =
  { name: "close" | "status" | "help" } | { name: "cd"; path?: string };

const COMMAND_RE = /^(?:@.+\s+)?\/(close|status|help)\s*$/;
const CD_RE = /^(?:@\S+\s+)?\/cd(?:\s+(.+?))?\s*$/;
const CLI_REQUEST_RE = /^(?:@.+?\s+)?\/(claude|codex|dsh)(?:\s+([\s\S]*))?$/;

export function parseCommand(text: string): SlashCommand | undefined {
  // 一条消息可以同时 @ 多个 bot，每个 bot 都会收到整条消息的文本。
  // 斜杠命令只看第一行，避免把后续行里的 @ 或其他命令当作 /cd 的目录。
  const value = text.trim().split(/\r?\n/, 1)[0]?.trim() ?? "";
  const cdMatch = CD_RE.exec(value);
  if (cdMatch) return { name: "cd", path: cdMatch[1]?.trim() || undefined };
  const match = COMMAND_RE.exec(value);
  if (!match) return undefined;
  return { name: match[1] as "close" | "status" | "help" };
}

export interface CliRequest {
  cliId: CliId;
  prompt: string;
}

export function parseCliRequest(text: string): CliRequest | undefined {
  const match = CLI_REQUEST_RE.exec(text.trim());
  if (!match) return undefined;
  return {
    cliId: match[1] as CliId,
    prompt: (match[2] ?? "").trim(),
  };
}
