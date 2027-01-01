import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'boop',
    aliases: [],
    usage: 'boop [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Boop someone on the nose.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'boop',
      emoji: '👆',
      templates: ["{actor} boops {target} right on the nose! Boop!"],
      selfTemplates: ["{actor} boops their own screen."],
    });
  },
};
