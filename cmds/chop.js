import { LOOT_TABLES } from '../data/extraContent.js';
import { runGatherCommand } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'chop',
    aliases: ["woodcut"],
    usage: 'chop',
    role: 0,
    category: 'Games',
    cooldown: 25,
    description: 'Chop timber for coins and XP.',
  },
  async execute({ user, reply }) {
    return runGatherCommand({
      user, reply,
      title: 'chop',
      emoji: '🪓',
      lootTable: LOOT_TABLES['chop'],
      minGain: 40,
      maxGain: 120,
    });
  },
};
