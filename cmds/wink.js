import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'wink',
    aliases: [],
    usage: 'wink [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Wink at someone.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'wink',
      emoji: '😉',
      templates: ["{actor} shoots a smooth wink at {target}."],
      selfTemplates: ["{actor} tries to wink and accidentally blinks twice."],
    });
  },
};
