import fs from 'node:fs';
import { getStrictUserName } from '../utils/users.js';
import { sendReply } from '../utils/messenger.js';
import {
  GROQ_TTS_VOICES,
  generateZukiReply,
  normalizeVoiceId,
  resolveGroqApiKey,
  synthesizeZukiVoiceToTemp,
} from '../utils/zuki.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

const VALID_VOICE_IDS = new Set(GROQ_TTS_VOICES.map((v) => v.id));

async function sendVzukiVoiceReply({ api, event, text, voiceOverride = '', config, user, reply, registerReply }) {
  const aiName = config?.aiName || 'Zuki';
  if (config?.aiEnabled === false) {
    return reply(`${SYMBOLS.warn} ${aiName} AI is currently disabled in the dashboard.`);
  }
  if (!resolveGroqApiKey(config)) {
    return reply(`${SYMBOLS.warn} No Groq API key saved yet. Add it in the **Zuki AI** tab on the dashboard.`);
  }

  const chosenVoice = normalizeVoiceId(voiceOverride || config?.aiVoice || 'hannah');
  const speakerName = await getStrictUserName(api, user.uid, {
    mentionName: user?.name,
  });

  let replyText = '';
  try {
    const aiResult = await generateZukiReply({
      config,
      threadID: event.threadID,
      speakerName,
      userMessage: text,
      isGroup: Boolean(event.isGroup),
      saveToMemory: true,
      voiceMode: true,
    });
    replyText = aiResult.text;
  } catch (err) {
    return reply(`${SYMBOLS.cross} ${aiName} hit an error: ${err?.message || 'Try again.'}`);
  }

  let tempAudio = null;
  try {
    tempAudio = await synthesizeZukiVoiceToTemp({
      config,
      text: replyText,
      voice: chosenVoice,
    });
    const audioStream = fs.createReadStream(tempAudio.filePath);
    audioStream.on('error', () => {});
    const sent = await sendReply(
      api,
      {
        body: '',
        attachment: audioStream,
      },
      event.threadID,
      event.messageID
    );
    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'vzuki',
        voice: chosenVoice,
        threadID: String(event.threadID),
      });
    }
    return sent;
  } catch (err) {
    return reply(`${SYMBOLS.cross} Voice generation failed: ${err?.message || 'Try again.'}`);
  } finally {
    if (tempAudio) await tempAudio.cleanup();
  }
}

export default {
  meta: {
    name: 'vzuki',
    aliases: ['vzki', 'voicezuki'],
    usage: 'vzuki [voice] <message> | voices',
    role: 0,
    category: 'AI',
    cooldown: 3,
    description: 'Voice version of Zuki using Groq TTS. Replies with a 1–3 sentence voice message in the chosen voice (no reactions).',
  },
  async execute({ api, event, args, config, user, displayPrefix, reply, registerReply }) {
    const aiName = config?.aiName || 'Zuki';
    const sub = (args[0] || '').toLowerCase();

    if (args.length === 0 || sub === 'voices' || sub === 'voice') {
      const current = normalizeVoiceId(config?.aiVoice || 'hannah');
      return reply(
        buildCard({
          title: `🎙 ${toSansBold(`${aiName.toUpperCase()} VOICES`)}`,
          body: [
            `${toSmallCaps('default')}: ${current}`,
            ...GROQ_TTS_VOICES.map((v) => `${SYMBOLS.smallDot} ${v.id} — ${v.label}`),
          ],
          footer: `${displayPrefix}vzuki <msg> · ${displayPrefix}vzuki troy <msg>`,
        })
      );
    }

    let voiceOverride = '';
    let messageParts = args;
    if (VALID_VOICE_IDS.has(sub) && args.length > 1) {
      voiceOverride = sub;
      messageParts = args.slice(1);
    }

    const text = messageParts.join(' ').trim();
    if (!text) {
      return reply(`${SYMBOLS.warn} Enter a message for ${aiName} to speak.`);
    }

    return sendVzukiVoiceReply({
      api,
      event,
      text,
      voiceOverride,
      config,
      user,
      reply,
      registerReply,
    });
  },
  async onReply({ api, event, body, session, config, user, reply, registerReply }) {
    const clean = String(body || '').trim();
    if (!clean) return false;
    await sendVzukiVoiceReply({
      api,
      event,
      text: clean,
      voiceOverride: session?.voice || '',
      config,
      user,
      reply,
      registerReply,
    });
    return true;
  },
};
