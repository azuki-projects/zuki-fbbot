import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'essaycheck', aliases: ['readability'], usage: 'essaycheck <text>', role: 0, category: 'Lifestyle', cooldown: 2, description: 'Check average sentence length and word stats.' },
  async execute({ args, event, displayPrefix, reply }) {
    const text = args.join(' ').trim() || event?.messageReply?.body?.trim() || '';
    if (!text) return reply(`Usage: ${displayPrefix}essaycheck <paragraph>`);
    const words = text.split(/\s+/).filter(Boolean);
    const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0);
    const avgLen = words.length / Math.max(1, sentences.length);
    const longWords = words.filter((w) => w.replace(/[^a-z]/gi, '').length >= 7).length;
    return reply(buildCard({
      title: `✍ ${toSansBold('ESSAY CHECK')}`,
      body: [`Words: ${words.length} · Sentences: ${sentences.length}`, `Avg words/sentence: ${avgLen.toFixed(1)}`, `Long words (7+ letters): ${longWords}`],
    }));
  },
};
