import { LOOT_TABLES } from '../data/extraContent.js';
import { runGatherCommand } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'fish',
    aliases: ["casting"],
    usage: 'fish',
    role: 0,
    category: 'Games',
    cooldown: 25,
    description: 'Go fishing for coins and XP.',
  },
  async execute({ user, reply }) {
    return runGatherCommand({
      user, reply,
      title: 'fish',
      emoji: '🎣',
      lootTable: LOOT_TABLES['fish'],
      minGain: 40,
      maxGain: 140,
    });
  },
};
