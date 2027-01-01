import { activeReminders } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'remind', aliases: ['timer'], usage: 'remind <minutes 1-60> <message>', role: 0, category: 'Lifestyle', cooldown: 5, description: 'Set a quick in-chat reminder timer (up to 60 min).' },
  async execute({ args, displayPrefix, reply }) {
    const mins = Number(args[0]);
    const msg = args.slice(1).join(' ').trim().slice(0, 200);
    if (!Number.isFinite(mins) || mins < 1 || mins > 60 || !msg) return reply(`Usage: ${displayPrefix}remind 5 drink water`);
    const id = String(Date.now()) + Math.random().toString(36).slice(2, 5);
    const t = setTimeout(() => {
      activeReminders.delete(id);
      reply(`⏰ ${toSansBold('REMINDER')}: ${msg}`).catch(() => {});
    }, Math.round(mins * 60000));
    activeReminders.set(id, t);
    return reply(buildCard({ title: `${SYMBOLS.check} ${toSansBold('REMINDER SET')}`, body: [`In ${mins} min: ${msg}`] }));
  },
};
