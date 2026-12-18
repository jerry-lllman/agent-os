import { createInterface } from "node:readline";

const t0 = Date.now();
const stamp = () => `[${((Date.now() - t0) / 1000).toFixed(1)}s]`;

const rl = createInterface({ input: process.stdin });

rl.on("line", (line) => {
  let ev: any;
  try {
    ev = JSON.parse(line);
  } catch {
    return; // 非 JSON 行（日志噪音）直接跳过
  }

  switch (ev.type) {
    // ── DeepSeek Harness ──
    case "session":
      console.log(`🌟${stamp()} 会话开始 session_id=${ev.sessionId}`);
      break;
    case "status":
      if (ev.phase === "step_end" && ev.usage)
        console.log(`🌟${stamp()} 单步用量: ${JSON.stringify(ev.usage)}`);
      if (ev.phase === "turn_end")
        console.log(`🌟${stamp()} 回合结束: ${JSON.stringify(ev.reason)}`);
      break;
    case "tool_call":
      console.log(
        `🌟${stamp()} 调用工具: ${ev.tool} ${JSON.stringify(ev.input)}`,
      );
      break;
    case "tool_result":
      console.log(
        `🌟${stamp()} 工具结束: ${ev.callId} ${ev.status}${ev.error ? ` ${JSON.stringify(ev.error)}` : ""}`,
      );
      break;
    case "final":
      console.log(`🌟${stamp()} 完成: ${JSON.stringify(ev.reason)}`);
      console.log(`🌟${stamp()} 最终回答: ${ev.text}`);
      break;
    case "error":
      console.log(`🌟${stamp()} 错误: ${ev.message}`);
      break;

    // ── Claude Code ──
    case "system":
      if (ev.subtype === "init")
        console.log(
          `🌟${stamp()} 会话开始 session_id=${ev.session_id} model=${ev.model}`,
        );
      break;
    case "assistant":
      for (const block of ev.message?.content ?? []) {
        if (block.type === "text" && block.text)
          console.log(`🌟${stamp()} 模型说: ${block.text}`);
        if (block.type === "tool_use")
          console.log(`🌟${stamp()} 调用工具: ${block.name}`);
      }
      break;
    case "result":
      console.log(
        `🌟${stamp()} 完成 turns=${ev.num_turns} 耗时=${ev.duration_ms}ms 成本=$${ev.total_cost_usd}`,
      );
      console.log(`🌟${stamp()} 最终回答: ${ev.result}`);
      break;

    // ── Codex ──
    case "thread.started":
      console.log(`🌟${stamp()} 会话开始 thread_id=${ev.thread_id}`);
      break;
    case "item.completed":
      if (ev.item?.type === "agent_message")
        console.log(`🌟${stamp()} 模型说: ${ev.item.text}`);
      if (ev.item?.type === "command_execution")
        console.log(`🌟${stamp()} 执行命令: ${ev.item.command}`);
      break;
    case "turn.completed":
      console.log(`🌟${stamp()} 完成 tokens=${JSON.stringify(ev.usage)}`);
      break;
  }
});
