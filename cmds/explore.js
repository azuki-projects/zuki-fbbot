import { LOOT_TABLES } from '../data/extraContent.js';
import { runGatherCommand } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'explore',
    aliases: ["adventure"],
    usage: 'explore',
    role: 0,
    category: 'Games',
    cooldown: 25,
    description: 'Explore hidden zones for loot.',
  },
  async execute({ user, reply }) {
    return runGatherCommand({
      user, reply,
      title: 'explore',
      emoji: '🧭',
      lootTable: LOOT_TABLES['explore'],
      minGain: 60,
      maxGain: 190,
    });
  },
};
