import { WOULD_YOU_RATHER } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'wyr',
    aliases: ["rather"],
    usage: 'wyr',
    role: 0,
    category: 'Fun',
    cooldown: 3,
    description: 'Get a Would You Rather dilemma.',
  },
  async execute({ reply }) {
    return reply(buildCard({ title: `🤔 ${toSansBold('WOULD YOU RATHER')}`, body: [pickRandom(WOULD_YOU_RATHER)] }));
  },
};
