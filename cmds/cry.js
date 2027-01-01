import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'cry',
    aliases: [],
    usage: 'cry [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Dramatic crying emote.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'cry',
      emoji: '😭',
      templates: ["{actor} cries dramatically on {target} shoulder."],
      selfTemplates: ["{actor} cries dramatically in the corner."],
    });
  },
};
