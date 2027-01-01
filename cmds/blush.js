import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'blush',
    aliases: [],
    usage: 'blush [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Blush at someone.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'blush',
      emoji: '😳',
      templates: ["{actor} turns bright red blushing at {target}!"],
      selfTemplates: ["{actor} is suddenly super shy!"],
    });
  },
};
