import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCliRequest, parseCommand } from "./command-parser.js";
import { resolveWorkspacePath } from "./workspace.js";

test("/cd 解析同一行里的相对目录", () => {
  assert.deepEqual(parseCommand("@困困 /cd ../super-agent"), {
    name: "cd",
    path: "../super-agent",
  });
  assert.deepEqual(parseCommand("/cd ..\\super-agent"), {
    name: "cd",
    path: "..\\super-agent",
  });
});

test("多行消息里有多个 bot 的 /cd 时，不会把第二行拼进目录", () => {
  const text =
    "@困困 /cd ../super-agent\n@拜托啦俊酱丶的智能助手 /cd ../super-agent";
  const command = parseCommand(text);
  assert.deepEqual(command, { name: "cd", path: "../super-agent" });
  assert.ok(command?.name === "cd" && command.path);
  assert.equal(
    resolveWorkspacePath(command.path, resolveWorkspacePath("workspace-root")),
    resolveWorkspacePath(
      "../super-agent",
      resolveWorkspacePath("workspace-root"),
    ),
  );
});

test("不把后续行里的 /cd 当作第一行普通文本的命令", () => {
  assert.equal(parseCommand("先看一下项目\n/cd ../super-agent"), undefined);
});

test("其他命令也只解析第一行", () => {
  assert.deepEqual(parseCommand("@困困 /status\n@另一个 bot /status"), {
    name: "status",
  });
  assert.deepEqual(parseCommand("/help"), { name: "help" });
  assert.deepEqual(parseCommand("/close"), { name: "close" });
});

test("/cd 不带目录时表示查看当前目录", () => {
  assert.deepEqual(parseCommand("/cd"), { name: "cd", path: undefined });
});

test("/claude 的多行任务仍然完整保留", () => {
  assert.deepEqual(parseCliRequest("/claude 第一行\n第二行"), {
    cliId: "claude",
    prompt: "第一行\n第二行",
  });
});

test("/resume 和 /new 解析为会话命令", () => {
  assert.deepEqual(parseCommand("/resume"), { name: "resume" });
  assert.deepEqual(parseCommand("@困困 /resume"), { name: "resume" });
  assert.deepEqual(parseCommand("/new"), { name: "new" });
});

test("/compact 可带上下文整理要求", () => {
  assert.deepEqual(parseCommand("/compact"), {
    name: "compact",
    instructions: undefined,
  });
  assert.deepEqual(parseCommand("@困困 /compact 保留关键决策和未完成事项"), {
    name: "compact",
    instructions: "保留关键决策和未完成事项",
  });
});

test("/dsh 不再解析为 CLI 请求", () => {
  assert.equal(parseCliRequest("/dsh 检查项目"), undefined);
  assert.equal(parseCliRequest("@困困 /dsh 检查项目"), undefined);
});
