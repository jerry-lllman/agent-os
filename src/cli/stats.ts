import type { CliRunStats } from "./types.js";

const INCREMENTAL_TOKEN_FIELDS = [
  "totalTokens",
  "inputTokens",
  "outputTokens",
  "cacheReadTokens",
  "cacheCreationTokens",
] as const;

/** 合并 DSH 按步报告的 token 增量；时间、轮数等快照字段不在这里累加。 */
export function addIncrementalStats(
  current: CliRunStats | undefined,
  delta: CliRunStats,
): CliRunStats {
  const merged: CliRunStats = {};
  for (const field of INCREMENTAL_TOKEN_FIELDS) {
    const previous = current?.[field];
    const added = delta[field];
    if (previous === undefined) {
      if (added !== undefined) merged[field] = added;
    } else if (added === undefined) {
      merged[field] = previous;
    } else {
      merged[field] = previous + added;
    }
  }
  return merged;
}
