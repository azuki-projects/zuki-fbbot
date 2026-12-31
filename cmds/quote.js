import { QUOTES } from '../data/fun.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toItalic, toSansBold } from '../utils/fonts.js';

function pickQuote(excludeText = '') {
  const pool = QUOTES.length > 1 ? QUOTES.filter((q) => q.text !== excludeText) : QUOTES;
  return pool[Math.floor(Math.random() * pool.length)];
}

export default {
  meta: {
    name: 'quote',
    aliases: ['quotes', 'inspire'],
    usage: 'quote',
    role: 0,
    category: 'Fun',
    cooldown: 3,
    description: 'Shares a random motivational or developer quote. Reply "next" for another one.',
  },
  async execute({ user, reply, registerReply }) {
    const q = pickQuote();
    const sent = await reply(
      buildCard({
        title: `${SYMBOLS.book} ${toSansBold('DAILY QUOTE')}`,
        body: [`"${toItalic(q.text)}"`, `— ${q.author}`],
        footer: 'Reply: next',
      })
    );
    if (sent?.messageID) {
      registerReply(sent.messageID, { commandName: 'quote', ownerUid: user.uid, lastText: q.text });
    }
  },
  async onReply({ body, session, user, reply, registerReply }) {
    if (String(user.uid) !== String(session.ownerUid)) return false;
    const action = body.trim().toLowerCase();
    if (!['next', 'again', 'more', 'quote'].includes(action)) return false;

    const q = pickQuote(session.lastText);
    const sent = await reply(
      buildCard({
        title: `${SYMBOLS.book} ${toSansBold('DAILY QUOTE')}`,
        body: [`"${toItalic(q.text)}"`, `— ${q.author}`],
        footer: 'Reply: next',
      })
    );
    if (sent?.messageID) {
      registerReply(sent.messageID, { commandName: 'quote', ownerUid: user.uid, lastText: q.text });
    }
    return true;
  },
};
