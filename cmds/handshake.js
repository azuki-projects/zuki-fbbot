import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'handshake',
    aliases: [],
    usage: 'handshake [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Shake hands with someone.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'handshake',
      emoji: '🤝',
      templates: ["{actor} gives {target} a crisp, respectful handshake."],
      selfTemplates: ["{actor} shakes hands with their own shadow."],
    });
  },
};
