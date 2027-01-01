import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'cheers',
    aliases: [],
    usage: 'cheers [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Raise a toast with someone.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'cheers',
      emoji: '🥂',
      templates: ["{actor} raises a glass and cheers with {target}!"],
      selfTemplates: ["{actor} raises a toast to good vibes!"],
    });
  },
};
