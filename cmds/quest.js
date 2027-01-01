import { LOOT_TABLES } from '../data/extraContent.js';
import { runGatherCommand } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'quest',
    aliases: ["mission"],
    usage: 'quest',
    role: 0,
    category: 'Games',
    cooldown: 25,
    description: 'Take on a quick side quest for coins.',
  },
  async execute({ user, reply }) {
    return runGatherCommand({
      user, reply,
      title: 'quest',
      emoji: '📜',
      lootTable: LOOT_TABLES['quest'],
      minGain: 70,
      maxGain: 220,
    });
  },
};
