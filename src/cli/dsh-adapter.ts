import type {
  CliAdapter,
  CliEvent,
  CliPromptInput,
  CliRunStats,
} from "./types.js";

const BASE_ARGS = [
  "--profile",
  "headless",
  "--json",
  "--approval-policy",
  "never",
] as const;

const TOOL_DISPLAY: Record<string, { toolName: string; label: string }> = {
  apply_patch: { toolName: "Edit", label: "修改文件" },
  bash: { toolName: "Bash", label: "运行命令" },
  edit: { toolName: "Edit", label: "修改文件" },
  glob: { toolName: "Glob", label: "查找文件" },
  grep: { toolName: "Grep", label: "搜索代码" },
  read: { toolName: "Read", label: "读取文件" },
  read_image: { toolName: "Read", label: "读取图片" },
  web_fetch: { toolName: "WebFetch", label: "读取网页" },
  web_search: { toolName: "WebSearch", label: "搜索资料" },
  write: { toolName: "Write", label: "写入文件" },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function shortPath(value: unknown): string | undefined {
  if (typeof value !== "string" || !value) return undefined;
  const normalized = value.replaceAll("\\", "/");
  const parts = normalized.split("/").filter(Boolean);
  return parts.slice(normalized.startsWith("/") ? -2 : -3).join("/");
}

function shortText(value: unknown, maxLength = 72): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.replace(/\s+/g, " ").trim();
  if (!text) return undefined;
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

function toolDetail(tool: string, input: unknown): string | undefined {
  if (!isRecord(input)) return undefined;
  if (["read", "read_image", "write", "edit"].includes(tool)) {
    return shortPath(input.file_path);
  }
  if (tool === "glob" || tool === "grep") {
    return shortText(input.pattern);
  }
  if (tool === "bash") {
    return shortText(input.description) ?? shortText(input.command);
  }
  if (tool === "web_search") return shortText(input.query);
  if (tool === "web_fetch") return shortText(input.url);
  return undefined;
}

/** 将 DSH 一步的 provider usage 映射成现有统计字段。 */
function statsFromUsage(
  usage: Record<string, unknown>,
): CliRunStats | undefined {
  const inputTokens = asNumber(usage.inputTokens);
  const outputTokens = asNumber(usage.outputTokens);
  const cacheReadTokens = asNumber(usage.cacheReadTokens);
  const cacheWriteTokens = asNumber(usage.cacheWriteTokens);
  let totalTokens = asNumber(usage.totalTokens);

  if (totalTokens === undefined) {
    const buckets = [
      inputTokens,
      outputTokens,
      cacheReadTokens,
      cacheWriteTokens,
    ].filter((value): value is number => value !== undefined);
    if (buckets.length) {
      totalTokens = buckets.reduce((sum, value) => sum + value, 0);
    }
  }

  const stats: CliRunStats = {};
  if (totalTokens !== undefined) stats.totalTokens = totalTokens;
  if (inputTokens !== undefined) stats.inputTokens = inputTokens;
  if (outputTokens !== undefined) stats.outputTokens = outputTokens;
  if (cacheReadTokens !== undefined) stats.cacheReadTokens = cacheReadTokens;
  if (cacheWriteTokens !== undefined) {
    stats.cacheCreationTokens = cacheWriteTokens;
  }
  return Object.keys(stats).length ? stats : undefined;
}

function finalErrorMessage(reason: unknown): string {
  if (!isRecord(reason)) {
    return "DeepSeek Harness 没有返回可判定的完成状态";
  }
  const kind = asString(reason.kind) ?? "unknown";
  if (kind === "error") {
    const error = isRecord(reason.error) ? reason.error : {};
    const message = asString(error.message)?.trim() || "执行失败";
    const code = asString(error.code);
    return `DeepSeek Harness 执行失败：${message}${code ? `（${code}）` : ""}`;
  }
  if (kind === "aborted") {
    const cause = isRecord(reason.reason)
      ? asString(reason.reason.kind)
      : undefined;
    return cause
      ? `DeepSeek Harness 执行已中止（${cause}）`
      : "DeepSeek Harness 执行已中止";
  }
  return `DeepSeek Harness 未完成（${kind}）`;
}

function withPrompt(
  args: string[],
  prompt: string,
  promptInput: CliPromptInput,
): string[] {
  if (promptInput === "stdin") return args;
  // 终止选项解析，避免以 `-` 开头的任务被当成 DSH 选项。
  return [...args, "--", prompt];
}

export class DshAdapter implements CliAdapter {
  readonly id = "dsh" as const;
  readonly command = "dsh";
  readonly displayName = "DeepSeek Harness";

  buildArgs(prompt: string, promptInput: CliPromptInput): string[] {
    return withPrompt([...BASE_ARGS], prompt, promptInput);
  }

  buildResumeArgs(
    prompt: string,
    sessionId: string,
    promptInput: CliPromptInput,
  ): string[] {
    return withPrompt(
      [...BASE_ARGS, "--session-id", sessionId],
      prompt,
      promptInput,
    );
  }

  parseEvents(line: string): CliEvent[] {
    let value: unknown;
    try {
      value = JSON.parse(line);
    } catch {
      return [];
    }
    if (!isRecord(value) || typeof value.type !== "string") return [];

    const sessionId = asString(value.sessionId);
    if (value.type === "session" && sessionId) {
      return [{ type: "session", sessionId }];
    }

    if (value.type === "status" && value.phase === "step_end") {
      if (!isRecord(value.usage)) return [];
      const stats = statsFromUsage(value.usage);
      if (!stats) return [];
      const events: CliEvent[] = [{ type: "stats", stats, incremental: true }];
      if (stats.totalTokens !== undefined) {
        events.push({ type: "context", usedTokens: stats.totalTokens });
      }
      return events;
    }

    if (value.type === "tool_call") {
      const callId = asString(value.callId);
      const tool = asString(value.tool);
      if (!callId || !tool) return [];
      const display = TOOL_DISPLAY[tool] ?? {
        toolName: tool,
        label: `调用 ${tool}`,
      };
      const detail = toolDetail(tool, value.input);
      return [
        {
          type: "tool_start",
          toolUseId: callId,
          ...display,
          ...(detail ? { detail } : {}),
        },
      ];
    }

    if (value.type === "tool_result") {
      const callId = asString(value.callId);
      const status = asString(value.status);
      if (!callId || (status !== "completed" && status !== "error")) {
        return [];
      }
      return [
        {
          type: "tool_end",
          toolUseId: callId,
          failed: status === "error",
        },
      ];
    }

    if (value.type === "final") {
      const reason = isRecord(value.reason) ? value.reason : undefined;
      if (reason?.kind === "completed") {
        const answer = asString(value.text);
        if (answer === undefined) {
          return [
            {
              type: "error",
              message: "DeepSeek Harness 的最终结果缺少文本",
              ...(sessionId ? { sessionId } : {}),
            },
          ];
        }
        return [
          {
            type: "result",
            answer,
            ...(sessionId ? { sessionId } : {}),
          },
        ];
      }
      return [
        {
          type: "error",
          message: finalErrorMessage(reason),
          ...(sessionId ? { sessionId } : {}),
        },
      ];
    }

    if (value.type === "error") {
      return [
        {
          type: "error",
          message: asString(value.message) ?? "DeepSeek Harness 执行失败",
          ...(sessionId ? { sessionId } : {}),
        },
      ];
    }

    return [];
  }
}
