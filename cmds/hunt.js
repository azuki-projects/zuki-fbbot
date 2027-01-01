import { LOOT_TABLES } from '../data/extraContent.js';
import { runGatherCommand } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'hunt',
    aliases: ["hunting"],
    usage: 'hunt',
    role: 0,
    category: 'Games',
    cooldown: 25,
    description: 'Go hunting in the forest for loot.',
  },
  async execute({ user, reply }) {
    return runGatherCommand({
      user, reply,
      title: 'hunt',
      emoji: '🏹',
      lootTable: LOOT_TABLES['hunt'],
      minGain: 50,
      maxGain: 160,
    });
  },
};
