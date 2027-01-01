import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'tickle',
    aliases: [],
    usage: 'tickle [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Tickle someone.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'tickle',
      emoji: '🤭',
      templates: ["{actor} tickles {target} until they laugh!"],
      selfTemplates: ["{actor} laughs at their own joke."],
    });
  },
};
