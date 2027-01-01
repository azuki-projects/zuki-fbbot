import { FUN_FACTS } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'fact',
    aliases: ["funfact"],
    usage: 'fact',
    role: 0,
    category: 'Fun',
    cooldown: 3,
    description: 'Share an interesting random fact.',
  },
  async execute({ reply }) {
    return reply(buildCard({ title: `🧠 ${toSansBold('FUN FACT')}`, body: [pickRandom(FUN_FACTS)] }));
  },
};
