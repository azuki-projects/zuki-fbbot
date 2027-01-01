import { LOOT_TABLES } from '../data/extraContent.js';
import { runGatherCommand } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'brew',
    aliases: ["barista"],
    usage: 'brew',
    role: 0,
    category: 'Games',
    cooldown: 25,
    description: 'Brew drinks and earn coins.',
  },
  async execute({ user, reply }) {
    return runGatherCommand({
      user, reply,
      title: 'brew',
      emoji: '🧪',
      lootTable: LOOT_TABLES['brew'],
      minGain: 40,
      maxGain: 130,
    });
  },
};
