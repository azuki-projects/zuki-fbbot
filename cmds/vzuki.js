import fs from 'node:fs';
import { getStrictUserName } from '../utils/users.js';
import { sendReply } from '../utils/messenger.js';
import { generateZukiReply, resolveGroqApiKey } from '../utils/zuki.js';
import { normalizeTtsVoice, synthesizeVoiceToTemp } from '../utils/tts.js';
import { SYMBOLS } from '../utils/symbols.js';

async function sendVzukiVoiceReply({ api, event, text, config, user, reply, registerReply }) {
  const aiName = config?.aiName || 'Zuki';
  if (config?.aiEnabled === false) {
    return reply(`${SYMBOLS.warn} ${aiName} AI is currently disabled in the dashboard.`);
  }
  if (!resolveGroqApiKey(config)) {
    return reply(`${SYMBOLS.warn} No Groq API key saved yet. Add it in the **Zuki AI** tab on the dashboard.`);
  }

  const chosenVoice = normalizeTtsVoice(config?.aiVoice || 'ava');
  const speakerName = await getStrictUserName(api, user.uid, {
    mentionName: user?.name,
  });

  // Step 1: Generate 1-3 short spoken sentences with Groq (text)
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

  // Step 2: Convert text to MP3 voice using separate msedge-tts package
  let tempAudio = null;
  try {
    tempAudio = await synthesizeVoiceToTemp(replyText, chosenVoice);
    const audioStream = fs.createReadStream(tempAudio.filePath);
    audioStream.on('error', () => {});
    const sent = await sendReply(
      api,
      {
        body: '',
        attachment: audioStream,
      },
      event.threadID,
      event.messageID,
      { isSingleUser: event.isGroup === false }
    );
    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'vzuki',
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
    usage: 'vzuki <message>',
    role: 0,
    category: 'AI',
    cooldown: 3,
    description: 'Uses Groq for 1–3 sentence text and msedge-tts for MP3 voice replies using the dashboard voice. No reactions.',
  },
  async execute({ api, event, args, config, user, displayPrefix, reply, registerReply }) {
    const aiName = config?.aiName || 'Zuki';
    const text = args.join(' ').trim();
    if (!text) {
      return reply(`${SYMBOLS.warn} Usage: ${displayPrefix}vzuki <message> (${aiName} uses the voice set on the dashboard.)`);
    }

    return sendVzukiVoiceReply({
      api,
      event,
      text,
      config,
      user,
      reply,
      registerReply,
    });
  },
  async onReply({ api, event, body, config, user, reply, registerReply }) {
    const clean = String(body || '').trim();
    if (!clean) return false;
    await sendVzukiVoiceReply({
      api,
      event,
      text: clean,
      config,
      user,
      reply,
      registerReply,
    });
    return true;
  },
};
