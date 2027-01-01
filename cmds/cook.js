import { LOOT_TABLES } from '../data/extraContent.js';
import { runGatherCommand } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'cook',
    aliases: ["chef"],
    usage: 'cook',
    role: 0,
    category: 'Games',
    cooldown: 25,
    description: 'Cook a dish and earn tips.',
  },
  async execute({ user, reply }) {
    return runGatherCommand({
      user, reply,
      title: 'cook',
      emoji: '🍳',
      lootTable: LOOT_TABLES['cook'],
      minGain: 40,
      maxGain: 135,
    });
  },
};
