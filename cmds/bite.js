import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'bite',
    aliases: [],
    usage: 'bite [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Playfully chomp someone.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'bite',
      emoji: '😬',
      templates: ["{actor} playfully chomps {target} on the arm!"],
      selfTemplates: ["{actor} bites into a tasty sandwich instead."],
    });
  },
};
