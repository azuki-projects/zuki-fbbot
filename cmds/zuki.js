import { saveThread } from '../utils/db.js';
import { react } from '../utils/messenger.js';
import { getStrictUserName } from '../utils/users.js';
import {
  generateZukiReply,
  getZukiSessionStats,
  resetZukiMemory,
  resolveGroqApiKey,
} from '../utils/zuki.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

async function sendZukiResponse({ api, event, text, config, user, thread, reply, registerReply }) {
  if (config?.aiEnabled === false) {
    return reply(`${SYMBOLS.warn} ${config?.aiName || 'Zuki'} AI is currently disabled in the dashboard.`);
  }
  if (!resolveGroqApiKey(config)) {
    return reply(`${SYMBOLS.warn} No Groq API key saved yet. Add it in the **Zuki AI** tab on the dashboard.`);
  }

  react(api, '💭', event.messageID);
  const speakerName = await getStrictUserName(api, user.uid, {
    mentionName: user?.name,
  });

  try {
    const result = await generateZukiReply({
      config,
      threadID: event.threadID,
      speakerName,
      userMessage: text,
      isGroup: Boolean(event.isGroup),
      saveToMemory: true,
    });

    const sent = await reply(result.text);
    react(api, SYMBOLS.check, event.messageID);

    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'zuki',
        threadID: String(event.threadID),
      });
    }
    return sent;
  } catch (err) {
    react(api, SYMBOLS.cross, event.messageID);
    return reply(`${SYMBOLS.cross} ${config?.aiName || 'Zuki'} hit an error: ${err?.message || 'Try again.'}`);
  }
}

export async function handleZukiContinuous({
  api,
  event,
  rawBody,
  config,
  thread,
  user,
  registerReply,
  sendReplyFn,
}) {
  if (!rawBody || rawBody.length < 1) return false;
  if (config?.aiEnabled === false) return false;
  if (!resolveGroqApiKey(config)) return false;

  const isContinuousGlobal = String(config?.aiContinuousMode || 'reply').toLowerCase() === 'continuous';
  const isContinuousThread = Boolean(thread?.aiContinuous);
  if (!isContinuousGlobal && !isContinuousThread) return false;

  // In global continuous mode, only keep talking inside threads where Zuki was started recently (or explicitly pinned ON)
  if (!isContinuousThread) {
    const stats = getZukiSessionStats(event.threadID);
    if (!stats.active) return false;
  }

  const speakerName = await getStrictUserName(api, user.uid, {
    mentionName: user?.name,
  });

  try {
    const result = await generateZukiReply({
      config,
      threadID: event.threadID,
      speakerName,
      userMessage: rawBody,
      isGroup: Boolean(event.isGroup),
      saveToMemory: true,
    });

    const sent = await sendReplyFn(result.text);
    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'zuki',
        threadID: String(event.threadID),
      });
    }
    return true;
  } catch {
    return false;
  }
}

export default {
  meta: {
    name: 'zuki',
    aliases: ['ai', 'chat', 'ask'],
    usage: 'zuki <message> | auto on/off | clear | status',
    role: 0,
    category: 'AI',
    cooldown: 2,
    description: 'Human-like Groq AI chat with name awareness, topic tracking, reply-to-continue, and optional continuous chat.',
  },
  async execute({ api, event, args, config, user, thread, displayPrefix, reply, registerReply }) {
    const aiName = config?.aiName || 'Zuki';
    const sub = (args[0] || '').toLowerCase();

    if (args.length === 0 || sub === 'status') {
      const stats = getZukiSessionStats(event.threadID);
      const hasKey = Boolean(resolveGroqApiKey(config));
      const modeLabel = thread?.aiContinuous
        ? 'Continuous (this chat ON)'
        : config?.aiContinuousMode === 'continuous'
          ? 'Continuous (when active)'
          : 'Reply only';

      return reply(
        buildCard({
          title: `💬 ${toSansBold(aiName.toUpperCase())}`,
          body: [
            `${toSmallCaps('status')}: ${config?.aiEnabled === false ? `${SYMBOLS.cross} Disabled` : hasKey ? `${SYMBOLS.check} Ready` : `${SYMBOLS.warn} Missing Groq key`}`,
            `${toSmallCaps('model')}: ${config?.aiModel || 'llama-3.3-70b-versatile'}`,
            `${toSmallCaps('length')}: ${config?.aiReplyLength || 'short'}`,
            `${toSmallCaps('mode')}: ${modeLabel}`,
            `${toSmallCaps('memory')}: ${stats.turns} msg(s) · topic: ${stats.topic}`,
          ],
          footer: `${displayPrefix}zuki <msg> · auto on/off · clear`,
        })
      );
    }

    if (sub === 'clear' || sub === 'reset' || sub === 'forget') {
      resetZukiMemory(event.threadID);
      return reply(`${SYMBOLS.check} Cleared ${aiName}'s memory for this chat.`);
    }

    if ((sub === 'auto' || sub === 'continuous') && ['on', 'off', 'enable', 'disable'].includes((args[1] || '').toLowerCase())) {
      const turnOn = ['on', 'enable'].includes(args[1].toLowerCase());
      await saveThread(thread.threadID, { aiContinuous: turnOn });
      if (!turnOn) {
        return reply(`${SYMBOLS.warn} Continuous chat is now ${toSansBold('OFF')} for this chat. Reply directly to ${aiName}'s messages to keep chatting.`);
      }
      return reply(
        `${SYMBOLS.check} Continuous chat is now ${toSansBold('ON')} for this chat. Just talk normally and ${aiName} will follow along!`
      );
    }

    if (sub === 'on' && args.length === 1) {
      await saveThread(thread.threadID, { aiContinuous: true });
      return reply(`${SYMBOLS.check} Continuous chat is now ${toSansBold('ON')} for this chat.`);
    }

    if (sub === 'off' && args.length === 1) {
      await saveThread(thread.threadID, { aiContinuous: false });
      return reply(`${SYMBOLS.warn} Continuous chat is now ${toSansBold('OFF')} for this chat. Reply to ${aiName} to continue.`);
    }

    const prompt = args.join(' ').trim();
    return sendZukiResponse({ api, event, text: prompt, config, user, thread, reply, registerReply });
  },
  async onReply({ api, event, body, config, user, thread, reply, registerReply }) {
    const clean = String(body || '').trim();
    if (!clean) return false;
    await sendZukiResponse({ api, event, text: clean, config, user, thread, reply, registerReply });
    return true;
  },
};
