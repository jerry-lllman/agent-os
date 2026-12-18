import type { CliEvent } from "../cli/types.js";

export interface CliSessionIdTrackerOptions {
  initial?: string;
  save(cliSessionId: string): Promise<unknown>;
  onError(error: unknown): void;
}

export interface CliSessionIdTracker {
  readonly sessionId: string | undefined;
  accept(event: CliEvent): void;
}

/**
 * 在 CLI 的 session 事件到达时立即保存 Session ID，不等整次运行成功。
 * 适配器可能在失败或被取消的运行中只来得及报告 session，提前保存才能续聊。
 */
export function trackCliSessionIds(
  options: CliSessionIdTrackerOptions,
): CliSessionIdTracker {
  let recorded = options.initial;
  return {
    get sessionId() {
      return recorded;
    },
    accept(event) {
      if (
        event.type !== "session" ||
        !event.sessionId ||
        event.sessionId === recorded
      ) {
        return;
      }
      recorded = event.sessionId;
      void options.save(recorded).catch(options.onError);
    },
  };
}
