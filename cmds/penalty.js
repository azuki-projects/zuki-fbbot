import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'penalty', aliases: ['kick'], usage: 'penalty <left|center|right>', role: 0, category: 'Games', cooldown: 3, description: 'Take a soccer penalty kick against the keeper.' },
  async execute({ args, displayPrefix, reply }) {
    const dir = (args[0] || '').toLowerCase();
    const dirs = ['left', 'center', 'right'];
    if (!dirs.includes(dir)) return reply(`Usage: ${displayPrefix}penalty <left|center|right>`);
    const keeper = dirs[Math.floor(Math.random() * dirs.length)];
    const goal = dir !== keeper;
    return reply(buildCard({ title: `⚽ ${toSansBold('PENALTY KICK')}`, body: [`You shot: ${dir} · Keeper dove: ${keeper}`, goal ? `${SYMBOLS.check} GOOOAL!` : `${SYMBOLS.cross} SAVED!`] }));
  },
};
