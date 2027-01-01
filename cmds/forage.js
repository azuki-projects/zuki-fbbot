import { LOOT_TABLES } from '../data/extraContent.js';
import { runGatherCommand } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'forage',
    aliases: ["gather"],
    usage: 'forage',
    role: 0,
    category: 'Games',
    cooldown: 25,
    description: 'Forage berries and herbs for coins.',
  },
  async execute({ user, reply }) {
    return runGatherCommand({
      user, reply,
      title: 'forage',
      emoji: '🍄',
      lootTable: LOOT_TABLES['forage'],
      minGain: 35,
      maxGain: 110,
    });
  },
};
