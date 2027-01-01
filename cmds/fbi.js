import { deterministicPercent, resolveActorAndTarget } from '../utils/cmdHelpers.js';
import { renderProgressBar } from '../utils/economy.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'fbi', aliases: ['threat'], usage: 'fbi [@user | name]', role: 0, category: 'Fun', cooldown: 3, description: 'Playful fake threat-level scan.' },
  async execute({ api, event, args, user, reply }) {
    const { actorName, targetName } = await resolveActorAndTarget({ api, event, args, user });
    const who = targetName || actorName;
    const pct = deterministicPercent('fbi:' + who.toLowerCase());
    return reply(buildCard({ title: `🚨 ${toSansBold('GOOFY SCANNER')}`, body: [`Target: ${who}`, `Mischief Level: ${pct}%`, renderProgressBar(pct, 100, 10)] }));
  },
};
