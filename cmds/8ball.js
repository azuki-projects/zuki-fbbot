import { EIGHT_BALL_ANSWERS } from '../data/fun.js';
import { buildCard, ARROWS, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

export default {
  meta: {
    name: '8ball',
    aliases: ['ask', 'magic8'],
    usage: '8ball <question>',
    role: 0,
    category: 'Fun',
    cooldown: 3,
    description: 'Ask the magic 8-ball a yes/no question and get a mystical answer.',
  },
  async execute({ args, displayPrefix, reply }) {
    const question = args.join(' ').trim();
    if (!question) {
      return reply(`Usage: ${displayPrefix}8ball <your yes/no question>`);
    }

    const answer = EIGHT_BALL_ANSWERS[Math.floor(Math.random() * EIGHT_BALL_ANSWERS.length)];
    return reply(
      buildCard({
        title: `🎱 ${toSansBold('MAGIC 8-BALL')}`,
        body: [
          `${toSmallCaps('question')} ${ARROWS.rightThin} ${question}`,
          `${toSmallCaps('answer')} ${ARROWS.rightThin} ${SYMBOLS.spark} ${toSansBold(answer)}`,
        ],
      })
    );
  },
};
