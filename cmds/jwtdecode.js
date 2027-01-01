import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'jwtdecode', aliases: ['jwt'], usage: 'jwtdecode <token>', role: 0, category: 'Dev', cooldown: 2, description: 'Decode JWT header and payload locally (does not verify signature).' },
  async execute({ args, displayPrefix, reply }) {
    const token = (args[0] || '').trim();
    const parts = token.split('.');
    if (parts.length < 2) return reply(`Usage: ${displayPrefix}jwtdecode <header.payload.sig>`);
    try {
      const dec = (s) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));
      const header = dec(parts[0]);
      const payload = dec(parts[1]);
      return reply(buildCard({
        title: `🔑 ${toSansBold('JWT DECODED')}`,
        body: [`Header: ${JSON.stringify(header)}`, `Payload: ${JSON.stringify(payload, null, 2).slice(0, 900)}`],
        footer: 'Note: Signature is NOT verified.',
      }));
    } catch {
      return reply(`${SYMBOLS.cross} Could not decode JWT.`);
    }
  },
};
