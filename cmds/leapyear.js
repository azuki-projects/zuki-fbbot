import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'leapyear', aliases: ['isleap'], usage: 'leapyear <year>', role: 0, category: 'Lifestyle', cooldown: 2, description: 'Check whether a year is a leap year.' },
  async execute({ args, reply }) {
    const y = Math.floor(Number(args[0]) || new Date().getUTCFullYear());
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    return reply(buildCard({ title: `${leap ? SYMBOLS.check : SYMBOLS.cross} ${toSansBold('LEAP YEAR')}`, body: [`${y} is ${leap ? '' : 'NOT '}a leap year.`] }));
  },
};
