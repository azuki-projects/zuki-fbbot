import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'sleep',
    aliases: [],
    usage: 'sleep [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Wish someone goodnight.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'sleep',
      emoji: '😴',
      templates: ["{actor} tucks {target} in and whispers goodnight!"],
      selfTemplates: ["{actor} yawns loudly and heads to sleep."],
    });
  },
};
