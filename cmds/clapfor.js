import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'clapfor',
    aliases: [],
    usage: 'clapfor [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Applaud someone.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'clapfor',
      emoji: '👏',
      templates: ["{actor} starts a standing ovation for {target}!"],
      selfTemplates: ["{actor} claps politely for everyone!"],
    });
  },
};
