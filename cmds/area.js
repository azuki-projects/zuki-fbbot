import { convertLinearUnit, formatNum, UNIT_TABLES } from '../utils/cmdHelpers.js';
import { buildCard, ARROWS, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'area',
    aliases: ["areaconv"],
    usage: 'area <value> <from> <to>',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Convert area units (sqm, sqft, sqkm, acre, ha).',
  },
  async execute({ args, displayPrefix, reply }) {
    const val = Number(args[0]);
    const from = args[1];
    const to = args[2];
    if (!Number.isFinite(val) || !from || !to) return reply(`Usage: ${displayPrefix}area 1 ha sqft`);
    try {
      const out = convertLinearUnit(val, from, to, UNIT_TABLES['area']);
      return reply(buildCard({
        title: `📏 ${toSansBold('AREA CONVERTER')}`,
        body: [`${formatNum(val, 4)} ${from} ${ARROWS.rightThin} ${toSansBold(formatNum(out, 6))} ${to}`],
      }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
