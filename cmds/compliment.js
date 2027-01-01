import { COMPLIMENTS } from '../data/extraContent.js';
import { pickRandom, resolveActorAndTarget } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'compliment', aliases: ['praise'], usage: 'compliment [@user | name]', role: 0, category: 'Fun', cooldown: 3, description: 'Give someone a wholesome compliment.' },
  async execute({ api, event, args, user, reply }) {
    const { actorName, targetName } = await resolveActorAndTarget({ api, event, args, user });
    const who = targetName || actorName;
    return reply(buildCard({ title: `✨ ${toSansBold('COMPLIMENT')}`, body: [pickRandom(COMPLIMENTS).replaceAll('{target}', who)] }));
  },
};
