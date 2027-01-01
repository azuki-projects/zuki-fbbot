import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'yeet',
    aliases: [],
    usage: 'yeet [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Playfully yeet someone.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'yeet',
      emoji: '🚀',
      templates: ["{actor} winds up and YEETS {target} into orbit!"],
      selfTemplates: ["{actor} launches themselves onto the couch."],
    });
  },
};
