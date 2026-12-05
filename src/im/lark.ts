/**
 * 飞书接入：WS 长连接收消息 + REST 回消息
 */
import * as Lark from "@larksuiteoapi/node-sdk";
import { Mention, parseMentions } from "./message-parser";
import { extname, join } from "node:path";
import { mkdir } from "node:fs/promises";
import { CardJson } from "./card";

export interface IncomingMessage {
  /**
   * 消息的唯一 ID，格式为 om_ 开头。
   * 飞书可能重复推送同一事件，建议用此字段做幂等去重。
   */
  messageId: string;
  /** 消息所属会话/群组的 ID，格式为 oc_ 开头。 */
  chatId: string;
  /** 会话类型，可能值：p2p（单聊）、group（普通群）、topic_group（话题群）。 */
  chatType: string;
  /** 消息类型，如 text、post、image、file、interactive 等。 */
  messageType: string;
  /**
   * 消息的纯文本内容，由 extractText 从原始 content 中提取。
   * text 类型取 text 字段，post（富文本）类型拼接其中的文本元素，其他类型为空字符串。
   */
  text: string;
  /**
   * 发送者的 open_id，格式为 ou_ 开头。
   * 这是应用维度下用户的唯一标识。
   */
  senderOpenId: string;
  /**
   * 根消息 ID。若当前消息是回复某条消息，此字段指向该回复链的根消息；
   * 否则为空字符串。
   */
  rootId: string;
  /** 话题 ID。仅在话题群（topic_group）的消息中存在，用于标识所属话题；否则为空字符串。 */
  threadId: string;
  /**
   * 被 @ 的用户/机器人列表。
   * 文本消息中的 @ 会被替换为 @_user_X 占位符，需结合此字段解析实际被 @ 的对象。
   */
  mentions: Mention[];
  /**
   * 原始消息内容 JSON 字符串，保留未经 extractText 处理的数据，
   * 供后续按需解析。
   */
  rawContent: string;
}

export interface BotOptions {
  appId: string;
  appSecret: string;
  onMessage: (msg: IncomingMessage, bot: Bot) => Promise<void>;
}

export interface Bot {
  client: Lark.Client;
  reply: (
    messageId: string,
    text: string,
    replyInThread?: boolean,
  ) => Promise<string | undefined>;
  replyCard: (
    messageId: string,
    card: CardJson,
    replyInThread?: boolean,
  ) => Promise<string | undefined>;
  updateCard: (messageId: string, card: CardJson) => Promise<void>;
  downloadResource: (
    messageId: string,
    fileKey: string,
    type: "image" | "file",
    saveDir: string,
    fileName?: string,
  ) => Promise<string>;
}

const CONTENT_TYPE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/bmp": "bmp",
  "image/x-icon": "ico",
};

function getHeader(headers: any, name: string): string {
  const value =
    typeof headers?.get === "function"
      ? headers.get(name)
      : (headers?.[name] ?? headers?.[name.toLowerCase()]);
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function resourceExtension(
  type: "image" | "file",
  fileName: string | undefined,
  contentType: string,
): string {
  const original = fileName ? extname(fileName).slice(1).toLowerCase() : "";
  if (/^[a-z0-9]{1,10}$/.test(original)) return original;

  const mime = contentType.split(";", 1)[0].trim().toLowerCase();
  return CONTENT_TYPE_EXTENSIONS[mime] ?? (type === "image" ? "img" : "bin");
}

function extractText(messageType: string, content: string): string {
  const parsed = JSON.parse(content);
  if (messageType === "text") {
    return parsed.text ?? "";
  }
  if (messageType === "post") {
    const paragraphs: any[][] = parsed.content ?? [];
    return paragraphs
      .flat()
      .filter((el) => el.tag === "text")
      .map((el) => el.text)
      .join("")
      .trim();
  }
  return "";
}

export function startBot(opts: BotOptions): Bot {
  const { appId, appSecret, onMessage } = opts;
  const client = new Lark.Client({ appId, appSecret });

  const bot: Bot = {
    client,
    async reply(messageId, text, replyInThread = false) {
      const res = await client.im.v1.message.reply({
        path: { message_id: messageId },
        data: {
          msg_type: "text",
          content: JSON.stringify({ text }),
          ...(replyInThread ? { reply_in_thread: true } : {}),
        },
      });
      return res.data?.message_id;
    },
    async replyCard(messageId, card, replyInThread = false) {
      // TODO: client.im.v1.message.replyByCard 是否可以代替 reply
      const res = await client.im.v1.message.reply({
        path: { message_id: messageId },
        data: {
          msg_type: "interactive",
          content: JSON.stringify(card),
          ...(replyInThread ? { reply_in_thread: true } : {}),
        },
      });
      return res.data?.message_id;
    },
    async updateCard(messageId, card) {
      await client.im.v1.message.patch({
        path: { message_id: messageId },
        data: { content: JSON.stringify(card) },
      });
    },
    async downloadResource(messageId, fileKey, type, saveDir, fileName) {
      const res = await client.im.v1.messageResource.get({
        path: { message_id: messageId, file_key: fileKey },
        params: { type },
      });
      const contentType = getHeader(res.headers, "content-type");
      const extension = resourceExtension(type, fileName, contentType);
      const savePath = join(saveDir, `${fileKey}.${extension}`);
      await mkdir(saveDir, { recursive: true });
      await res.writeFile(savePath);
      return savePath;
    },
  };

  const dispatcher = new Lark.EventDispatcher({}).register({
    "im.message.receive_v1": async (data) => {
      // data 即 event 对象，包含 sender 和 message
      const m = data.message;
      const msg: IncomingMessage = {
        messageId: m.message_id,
        chatId: m.chat_id,
        chatType: m.chat_type,
        messageType: m.message_type,
        text: extractText(m.message_type, m.content),
        senderOpenId: data.sender.sender_id?.open_id ?? "",
        rootId: m.root_id ?? "",
        threadId: m.thread_id ?? "",
        mentions: parseMentions(m.mentions),
        rawContent: m.content,
      };

      await onMessage(msg, bot);
    },
  });

  const wsClient = new Lark.WSClient({ appId, appSecret });
  wsClient.start({ eventDispatcher: dispatcher });

  return bot;
}
