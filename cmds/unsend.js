import { isBotSentMessage, react, unsendBotMessage } from '../utils/messenger.js';
import { forgetMessageForResend } from './resend.js';
import { SYMBOLS } from '../utils/symbols.js';

export default {
  meta: {
    name: 'unsend',
    aliases: ['uns', 'del', 'delete'],
    usage: 'unsend (reply to a bot message)',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Unsends one of the bot messages when you reply to it.',
  },
  async execute({ api, event, botUid, displayPrefix, reply }) {
    if (event.type !== 'message_reply' || !event.messageReply?.messageID) {
      return reply(`${SYMBOLS.warn} Reply to a bot message with ${displayPrefix}unsend to remove it.`);
    }

    const targetMessageID = String(event.messageReply.messageID);
    const targetSenderID = String(event.messageReply.senderID || '');
    const isBotMsg = (botUid && targetSenderID === String(botUid)) || isBotSentMessage(targetMessageID);

    if (!isBotMsg) {
      return reply(`${SYMBOLS.cross} I can only unsend my own messages.`);
    }

    forgetMessageForResend(targetMessageID);

    try {
      await unsendBotMessage(api, targetMessageID);
      react(api, SYMBOLS.check, event.messageID);
    } catch (err) {
      return reply(`${SYMBOLS.cross} Could not unsend that message: ${err?.message || 'Request failed.'}`);
    }
  },
};
