import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'define', aliases: ['dict'], usage: 'define <word>', role: 0, category: 'Lifestyle', cooldown: 3, description: 'Look up an English word definition.' },
  async execute({ args, displayPrefix, reply }) {
    const word = (args[0] || '').replace(/[^a-zA-Z-]/g, '').slice(0, 40);
    if (!word) return reply(`Usage: ${displayPrefix}define serendipity`);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7000);
    try {
      const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, { signal: ctrl.signal });
      if (!res.ok) return reply(`${SYMBOLS.cross} No definition found for "${word}".`);
      const data = await res.json();
      const meaning = data?.[0]?.meanings?.[0];
      const def = meaning?.definitions?.[0]?.definition || 'No definition found.';
      return reply(buildCard({ title: `📖 ${toSansBold(word.toUpperCase())}`, body: [`(${meaning?.partOfSpeech || 'word'}) ${def}`] }));
    } catch {
      return reply(`${SYMBOLS.warn} Dictionary lookup unavailable right now.`);
    } finally {
      clearTimeout(timer);
    }
  },
};
