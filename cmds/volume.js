import { convertLinearUnit, formatNum, UNIT_TABLES } from '../utils/cmdHelpers.js';
import { buildCard, ARROWS, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'volume',
    aliases: ["volconv"],
    usage: 'volume <value> <from> <to>',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Convert volume units (ml, l, cup, pt, qt, gal, floz).',
  },
  async execute({ args, displayPrefix, reply }) {
    const val = Number(args[0]);
    const from = args[1];
    const to = args[2];
    if (!Number.isFinite(val) || !from || !to) return reply(`Usage: ${displayPrefix}volume 2 l gal`);
    try {
      const out = convertLinearUnit(val, from, to, UNIT_TABLES['volume']);
      return reply(buildCard({
        title: `📏 ${toSansBold('VOLUME CONVERTER')}`,
        body: [`${formatNum(val, 4)} ${from} ${ARROWS.rightThin} ${toSansBold(formatNum(out, 6))} ${to}`],
      }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
