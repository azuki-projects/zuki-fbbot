import { runSocialAction } from '../utils/cmdHelpers.js';

export default {
  meta: {
    name: 'spook',
    aliases: [],
    usage: 'spook [@user | name]',
    role: 0,
    category: 'Social',
    cooldown: 3,
    description: 'Try to scare someone.',
  },
  async execute({ api, event, args, user, reply }) {
    return runSocialAction({
      api, event, args, user, reply,
      title: 'spook',
      emoji: '👻',
      templates: ["{actor} jumps out and goes BOO! at {target}!"],
      selfTemplates: ["{actor} scares themselves checking their screen."],
    });
  },
};
