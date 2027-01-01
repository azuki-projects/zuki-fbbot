import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'kiss',
    aliases: [],
    usage: 'kiss [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Send a playful kiss.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'kiss',
      emoji: '😘',
      templates: ["{actor} blows a kiss to {target}!"],
      selfTemplates: ["{actor} sends kisses to the whole chat!"],
    });
  },
};
