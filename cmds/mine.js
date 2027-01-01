import { LOOT_TABLES } from '../data/extraContent.js';
import { runGatherCommand } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'mine',
    aliases: ["mining"],
    usage: 'mine',
    role: 0,
    category: 'Games',
    cooldown: 25,
    description: 'Mine ores and gems for coins.',
  },
  async execute({ user, reply }) {
    return runGatherCommand({
      user, reply,
      title: 'mine',
      emoji: '⛏',
      lootTable: LOOT_TABLES['mine'],
      minGain: 50,
      maxGain: 175,
    });
  },
};
