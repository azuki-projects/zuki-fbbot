import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'highfive',
    aliases: [],
    usage: 'highfive [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Give someone a high five.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'highfive',
      emoji: '🙌',
      templates: ["{actor} slaps an epic high five with {target}!"],
      selfTemplates: ["{actor} high-fives themselves in the mirror."],
    });
  },
};
