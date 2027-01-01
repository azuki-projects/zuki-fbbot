import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'bonk',
    aliases: [],
    usage: 'bonk [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Bonk someone playfully.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'bonk',
      emoji: '🔨',
      templates: ["{actor} BONKS {target} on the head! Behave!"],
      selfTemplates: ["{actor} bonks themselves lightly. Oops."],
    });
  },
};
