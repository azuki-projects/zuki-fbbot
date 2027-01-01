import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'salute',
    aliases: [],
    usage: 'salute [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Salute someone with respect.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'salute',
      emoji: '🫡',
      templates: ["{actor} salutes {target}! o7 Respect!"],
      selfTemplates: ["{actor} stands tall and salutes o7."],
    });
  },
};
