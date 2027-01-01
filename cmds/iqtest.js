import { deterministicPercent, resolveActorAndTarget } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'iqtest', aliases: ['iq'], usage: 'iqtest [@user | name]', role: 0, category: 'Fun', cooldown: 3, description: 'Playful fake IQ estimate card.' },
  async execute({ api, event, args, user, reply }) {
    const { actorName, targetName } = await resolveActorAndTarget({ api, event, args, user });
    const who = targetName || actorName;
    const score = 75 + Math.round((deterministicPercent('iq:' + who.toLowerCase()) / 100) * 115);
    return reply(buildCard({ title: `🧠 ${toSansBold('FAKE IQ CARD')}`, body: [`${who}'s playful score: ${toSansBold(score + ' IQ')}`] }));
  },
};
