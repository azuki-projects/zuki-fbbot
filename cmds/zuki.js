import { getStrictUserName } from '../utils/users.js';
import {
  generateZukiReply,
  getZukiSessionStats,
  resetZukiMemory,
  resolveGroqApiKey,
} from '../utils/zuki.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

function stripMentionText(rawBody, event, botUid, aiName) {
  let text = String(rawBody || '');
  const mentions = event?.mentions || {};
  if (botUid && mentions[String(botUid)]) {
    const label = String(mentions[String(botUid)]).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (label) {
      text = text.replace(new RegExp(label, 'gi'), ' ');
    }
  }
  const cleanName = String(aiName || 'Zuki').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (cleanName) {
    text = text.replace(new RegExp(`@${cleanName}\\b`, 'gi'), ' ');
  }
  return text.replace(/\s+/g, ' ').trim();
}

export function isZukiMentioned(event, rawBody, botUid, aiName) {
  const mentions = event?.mentions || {};
  if (botUid && Object.prototype.hasOwnProperty.call(mentions, String(botUid))) {
    return true;
  }
  const cleanName = String(aiName || 'Zuki').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (cleanName && new RegExp(`(^|\\s)@${cleanName}(\\b|\\s|$)`, 'i').test(String(rawBody || ''))) {
    return true;
  }
  return false;
}

async function sendZukiResponse({ api, event, text, config, user, reply, registerReply }) {
  if (config?.aiEnabled === false) {
    return reply(`${SYMBOLS.warn} ${config?.aiName || 'Zuki'} AI is currently disabled in the dashboard.`);
  }
  if (!resolveGroqApiKey(config)) {
    return reply(`${SYMBOLS.warn} No Groq API key saved yet. Add it in the **Zuki AI** tab on the dashboard.`);
  }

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

    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'zuki',
        threadID: String(event.threadID),
      });
    }
    return sent;
  } catch (err) {
    return reply(`${SYMBOLS.cross} ${config?.aiName || 'Zuki'} hit an error: ${err?.message || 'Try again.'}`);
  }
}

export async function handleZukiMention({
  api,
  event,
  rawBody,
  config,
  user,
  botUid,
  registerReply,
  sendReplyFn,
}) {
  if (config?.aiEnabled === false) return false;
  if (!resolveGroqApiKey(config)) return false;

  const aiName = config?.aiName || 'Zuki';
  if (!isZukiMentioned(event, rawBody, botUid, aiName)) return false;

  const cleaned = stripMentionText(rawBody, event, botUid, aiName);
  const prompt = cleaned || 'Hey! You got tagged—say hi naturally.';

  const speakerName = await getStrictUserName(api, user.uid, {
    mentionName: user?.name,
  });

  try {
    const result = await generateZukiReply({
      config,
      threadID: event.threadID,
      speakerName,
      userMessage: prompt,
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
    usage: 'zuki <message> | clear | status',
    role: 0,
    category: 'AI',
    cooldown: 2,
    description: 'Human-like Groq AI chat. Responds only to the zuki command, replies to its messages, or @mentions.',
  },
  async execute({ api, event, args, config, user, displayPrefix, reply, registerReply }) {
    const aiName = config?.aiName || 'Zuki';
    const sub = (args[0] || '').toLowerCase();

    if (args.length === 0 || sub === 'status') {
      const stats = getZukiSessionStats(event.threadID);
      const hasKey = Boolean(resolveGroqApiKey(config));

      return reply(
        buildCard({
          title: `💬 ${toSansBold(aiName.toUpperCase())}`,
          body: [
            `${toSmallCaps('status')}: ${config?.aiEnabled === false ? `${SYMBOLS.cross} Disabled` : hasKey ? `${SYMBOLS.check} Ready` : `${SYMBOLS.warn} Missing Groq key`}`,
            `${toSmallCaps('model')}: ${config?.aiModel || 'llama-3.3-70b-versatile'}`,
            `${toSmallCaps('length')}: ${config?.aiReplyLength || 'short'}`,
            `${toSmallCaps('triggers')}: Command, reply, or @mention only`,
            `${toSmallCaps('memory')}: ${stats.turns} msg(s) · topic: ${stats.topic}`,
          ],
          footer: `${displayPrefix}zuki <msg> · ${displayPrefix}zuki clear`,
        })
      );
    }

    if (sub === 'clear' || sub === 'reset' || sub === 'forget') {
      resetZukiMemory(event.threadID);
      return reply(`${SYMBOLS.check} Cleared ${aiName}'s memory for this chat.`);
    }

    const prompt = args.join(' ').trim();
    return sendZukiResponse({ api, event, text: prompt, config, user, reply, registerReply });
  },
  async onReply({ api, event, body, config, user, reply, registerReply }) {
    const clean = String(body || '').trim();
    if (!clean) return false;
    await sendZukiResponse({ api, event, text: clean, config, user, reply, registerReply });
    return true;
  },
};
