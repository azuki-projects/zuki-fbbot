import { userNotes } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'note', aliases: ['memo'], usage: 'note <set|get|list|del> [key] [text]', role: 0, category: 'Lifestyle', cooldown: 1, description: 'Save and retrieve quick personal notes by key.' },
  async execute({ args, user, reply }) {
    const uid = String(user.uid);
    const map = userNotes.get(uid) || new Map();
    const sub = (args[0] || 'list').toLowerCase();
    const key = (args[1] || '').toLowerCase().slice(0, 32);
    if (sub === 'set') {
      const text = args.slice(2).join(' ').trim().slice(0, 300);
      if (!key || !text) return reply('Usage: note set <key> <text>');
      map.set(key, text);
      userNotes.set(uid, map);
      return reply(`${SYMBOLS.check} Saved note "${key}".`);
    }
    if (sub === 'get') {
      if (!map.has(key)) return reply(`No note found for "${key}".`);
      return reply(buildCard({ title: `📝 ${toSansBold(key)}`, body: [map.get(key)] }));
    }
    if (sub === 'del') {
      map.delete(key);
      return reply(`${SYMBOLS.check} Deleted note "${key}".`);
    }
    const keys = [...map.keys()];
    return reply(keys.length ? buildCard({ title: `📝 ${toSansBold('YOUR NOTES')}`, body: [keys.join(', ')] }) : 'No notes saved yet.');
  },
};
