import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'dance',
    aliases: [],
    usage: 'dance [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Dance with someone.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'dance',
      emoji: '💃',
      templates: ["{actor} breaks out fire dance moves with {target}!"],
      selfTemplates: ["{actor} dances like nobody is watching!"],
    });
  },
};
