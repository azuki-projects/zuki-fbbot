import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'wave',
    aliases: [],
    usage: 'wave [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Wave hello to someone.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'wave',
      emoji: '👋',
      templates: ["{actor} waves enthusiastically at {target}!"],
      selfTemplates: ["{actor} waves hello to everyone here!"],
    });
  },
};
