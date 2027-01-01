import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'slap',
    aliases: [],
    usage: 'slap [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Playfully slap someone.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'slap',
      emoji: '👋',
      templates: ["{actor} playfully slaps {target} with a giant pillow!"],
      selfTemplates: ["{actor} gently facepalms themselves."],
    });
  },
};
