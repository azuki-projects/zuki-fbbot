import { resolveActorAndTarget } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'battle', aliases: ['arena'], usage: 'battle <@user | name>', role: 0, category: 'Games', cooldown: 5, description: 'Run a fun text battle against another player.' },
  async execute({ api, event, args, user, reply }) {
    const { actorName, targetName } = await resolveActorAndTarget({ api, event, args, user });
    const opp = targetName || 'Shadow Bot';
    const aHp = Math.floor(Math.random() * 100);
    const bHp = Math.floor(Math.random() * 100);
    const winner = aHp >= bHp ? actorName : opp;
    return reply(buildCard({ title: `⚔ ${toSansBold('ARENA BATTLE')}`, body: [`${actorName}: ${aHp} power vs ${opp}: ${bHp} power`, `Winner: ${toSansBold(winner)}!`] }));
  },
};
