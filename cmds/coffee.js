import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'coffee',
    aliases: [],
    usage: 'coffee [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Offer coffee to someone.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'coffee',
      emoji: '☕',
      templates: ["{actor} hands {target} a fresh hot coffee."],
      selfTemplates: ["{actor} brews themselves a well-earned coffee."],
    });
  },
};
