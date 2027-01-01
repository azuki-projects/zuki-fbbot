import { LOOT_TABLES } from '../data/extraContent.js';
import { runGatherCommand } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'farm',
    aliases: ["harvest"],
    usage: 'farm',
    role: 0,
    category: 'Games',
    cooldown: 25,
    description: 'Harvest crops for coins.',
  },
  async execute({ user, reply }) {
    return runGatherCommand({
      user, reply,
      title: 'farm',
      emoji: '🌾',
      lootTable: LOOT_TABLES['farm'],
      minGain: 45,
      maxGain: 130,
    });
  },
};
