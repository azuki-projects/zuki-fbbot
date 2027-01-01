import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'pat',
    aliases: [],
    usage: 'pat [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Give someone gentle headpats.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'pat',
      emoji: '🫳',
      templates: ["{actor} gives {target} soft, reassuring headpats."],
      selfTemplates: ["{actor} pats their own head. Good job!"],
    });
  },
};
