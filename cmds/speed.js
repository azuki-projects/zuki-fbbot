import { convertLinearUnit, formatNum, UNIT_TABLES } from '../utils/cmdHelpers.js';
import { buildCard, ARROWS, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'speed',
    aliases: ["spdconv"],
    usage: 'speed <value> <from> <to>',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Convert speed units (mps, kph, mph, knots).',
  },
  async execute({ args, displayPrefix, reply }) {
    const val = Number(args[0]);
    const from = args[1];
    const to = args[2];
    if (!Number.isFinite(val) || !from || !to) return reply(`Usage: ${displayPrefix}speed 100 kph mph`);
    try {
      const out = convertLinearUnit(val, from, to, UNIT_TABLES['speed']);
      return reply(buildCard({
        title: `📏 ${toSansBold('SPEED CONVERTER')}`,
        body: [`${formatNum(val, 4)} ${from} ${ARROWS.rightThin} ${toSansBold(formatNum(out, 6))} ${to}`],
      }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
