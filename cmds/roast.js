import { ROASTS } from '../data/extraContent.js';
import { pickRandom, resolveActorAndTarget } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'roast', aliases: ['burn'], usage: 'roast [@user | name]', role: 0, category: 'Fun', cooldown: 3, description: 'Send a playful harmless roast.' },
  async execute({ api, event, args, user, reply }) {
    const { actorName, targetName } = await resolveActorAndTarget({ api, event, args, user });
    const who = targetName || actorName;
    return reply(buildCard({ title: `🔥 ${toSansBold('PLAYFUL ROAST')}`, body: [pickRandom(ROASTS).replaceAll('{target}', who)] }));
  },
};
