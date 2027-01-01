import { deterministicPercent } from '../utils/cmdHelpers.js';
import { renderProgressBar } from '../utils/economy.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'luck', aliases: ['myluck'], usage: 'luck', role: 0, category: 'Fun', cooldown: 3, description: 'Check your daily luck meter and lucky color.' },
  async execute({ user, reply }) {
    const today = new Date().toISOString().slice(0, 10);
    const pct = deterministicPercent(`luck:${user.uid}:${today}`);
    const colors = ['Emerald', 'Gold', 'Cobalt', 'Coral', 'Violet', 'Silver', 'Mint', 'Amber'];
    const color = colors[pct % colors.length];
    return reply(buildCard({ title: `🍀 ${toSansBold('DAILY LUCK')}`, body: [`Luck: ${toSansBold(pct + '%')}`, renderProgressBar(pct, 100, 10), `Lucky color: ${color}`] }));
  },
};
