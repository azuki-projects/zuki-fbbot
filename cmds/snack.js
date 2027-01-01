import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'snack',
    aliases: [],
    usage: 'snack [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Share snacks with someone.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'snack',
      emoji: '🍿',
      templates: ["{actor} shares their favorite snacks with {target}!"],
      selfTemplates: ["{actor} crunches happily on popcorn."],
    });
  },
};
