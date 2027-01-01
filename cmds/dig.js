import { LOOT_TABLES } from '../data/extraContent.js';
import { runGatherCommand } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'dig',
    aliases: ["excavate"],
    usage: 'dig',
    role: 0,
    category: 'Games',
    cooldown: 25,
    description: 'Dig for buried treasures.',
  },
  async execute({ user, reply }) {
    return runGatherCommand({
      user, reply,
      title: 'dig',
      emoji: '🪏',
      lootTable: LOOT_TABLES['dig'],
      minGain: 40,
      maxGain: 150,
    });
  },
};
