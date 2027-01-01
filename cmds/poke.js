import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'poke',
    aliases: [],
    usage: 'poke [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Poke someone for attention.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'poke',
      emoji: '👉',
      templates: ["{actor} pokes {target} right on the cheek! Hey!"],
      selfTemplates: ["{actor} pokes thin air awkwardly."],
    });
  },
};
