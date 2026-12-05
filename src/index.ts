import "dotenv/config";
import { startBot } from "./im/lark";

const appId = process.env.BOT_A_APP_ID
const appSecret = process.env.BOT_A_APP_SECRET

if (!appId || !appSecret) {
  console.error('缺少 BOT_A_APP_ID / BOT_A_APP_SECRET，请检查 .env')
  process.exit(1)
}

console.log('🌟 Agent OS 已启动，正在与飞书建立长连接...')

startBot({
  appId,
  appSecret,
  onMessage: async (msg, bot) => {
    console.log(`🌟 [收到] chat=${msg.chatId} type=${msg.chatType} sender=${msg.senderOpenId} 内容：${msg.text}`)
    // const replyId = await bot.reply(msg.messageId, `收到：${msg.text}`)
    // 拿到 sender=${msg.senderOpenId} 这个 id 就可以@回复发送者
    const replyId = await bot.reply(msg.messageId, `<at user_id="${process.env.OWNER_OPEN_ID}"></at> 收到，这条是点名回复`);
    console.log(`🌟 [已回] message_id=${replyId}`)
  }
})
