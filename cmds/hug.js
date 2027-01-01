import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'hug',
    aliases: [],
    usage: 'hug [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Give someone a warm hug.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'hug',
      emoji: '🫂',
      templates: ["{actor} wraps {target} in a warm, cozy hug!"],
      selfTemplates: ["{actor} hugs themselves tightly. Self-love!"],
    });
  },
};
