import { randomUUID } from "node:crypto";

export type CliId = "claude";

/**
 * *creating*: 消息刚创建还未执行
 * *active*: 任务正在运行
 * *idle*: 上一轮已结束，可以接收追问
 * *closed*: 会话已结束，同一话题不再接任务
 */
export type SessionStatus = "creating" | "active" | "idle" | "closed";

export interface Session {
  /** Agent OS 的会话 ID，由 Node.js 的 randomUUID() 生成 */
  id: string;
  /** 飞书话题 */
  threadId: string;
  /** 群聊范围 */
  chatId: string;
  /** 记录交给哪个执行引擎处理任务，如 Claude Code 等 */
  chiId: CliId;
  status: SessionStatus;
  createdAt: string;
  updatedAt: string;
}

export interface MessageAddress {
  messageId: string;
  chatId: string;
  threadId: string;
  rootId: string;
}

export interface ResolvedSession {
  session: Session;
  isNew: boolean;
}

export interface SessionManagerOptions {
  now?: () => Date;
  createId?: () => string;
}

/**
 * 对各个状态的后续状态进行限制
 */
const ALLOWED_TRANSITIONS: Record<SessionStatus, SessionStatus[]> = {
  creating: ["active", "closed"],
  active: ["idle", "closed"],
  idle: ["active", "closed"],
  closed: [],
};

function topicIdOf(message: MessageAddress): string {
  return message.threadId || message.rootId || message.messageId;
}

function sessionKey(chatId: string, threadId: string): string {
  return `${chatId}:${threadId}`;
}

export class SessionManager {
  private readonly sessions = new Map<string, Session>();
  private readonly now: () => Date;
  private readonly createId: () => string;

  constructor(options: SessionManagerOptions = {}) {
    this.now = options.now ?? (() => new Date());
    this.createId = options.createId ?? randomUUID;
  }

  get size(): number {
    return this.sessions.size;
  }

  get(sessionId: string): Session | undefined {
    return [...this.sessions.values()].find(
      (session) => session.id === sessionId,
    );
  }

  resolve(message: MessageAddress): ResolvedSession {
    const threadId = topicIdOf(message);
    const key = sessionKey(message.chatId, threadId);
    const existing = this.sessions.get(key);
    if (existing) return { session: existing, isNew: false };

    const now = this.now().toISOString();
    const session: Session = {
      id: this.createId(),
      threadId,
      chatId: message.chatId,
      chiId: "claude",
      status: "creating",
      createdAt: now,
      updatedAt: now,
    };
    this.sessions.set(key, session);
    return { session, isNew: true };
  }

  transition(sessionId: string, nextStatus: SessionStatus): Session {
    const current = this.get(sessionId);
    if (!current) throw new Error(`会话不存在: ${sessionId}`);
    if (!ALLOWED_TRANSITIONS[current.status].includes(nextStatus)) {
      throw new Error(`会话 ${current.status} 不能切换到 ${nextStatus}`);
    }

    const updated: Session = {
      ...current,
      status: nextStatus,
      updatedAt: this.now().toISOString(),
    };
    this.sessions.set(sessionKey(updated.chatId, updated.threadId), updated);
    return updated;
  }
}
