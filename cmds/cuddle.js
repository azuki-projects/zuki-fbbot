import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'cuddle',
    aliases: [],
    usage: 'cuddle [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Cuddle with someone.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'cuddle',
      emoji: '🤗',
      templates: ["{actor} snuggles up and cuddles with {target}."],
      selfTemplates: ["{actor} wraps up in a blanket burrito."],
    });
  },
};
