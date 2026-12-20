import type { Stats } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";

export function resolveWorkspacePath(
  input: string,
  baseDirectory = process.cwd(),
): string {
  const value = input.trim();
  if (!value) throw new Error("工作目录不能为空");
  return path.isAbsolute(value)
    ? path.resolve(value)
    : path.resolve(baseDirectory, value);
}

export async function ensureWorkspaceDirectory(path: string): Promise<void> {
  let info: Stats;
  try {
    info = await stat(path);
  } catch {
    throw new Error(`工作目录不存在：${path}`);
  }
  if (!info.isDirectory()) throw new Error(`工作目录不是文件夹：${path}`);
}
