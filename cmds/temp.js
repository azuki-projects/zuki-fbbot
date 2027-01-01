import { formatNum } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'temp',
    aliases: ['temperature'],
    usage: 'temp <value> <C|F|K>',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Convert temperature between Celsius, Fahrenheit, and Kelvin.',
  },
  async execute({ args, displayPrefix, reply }) {
    const val = Number(args[0]);
    const unit = (args[1] || 'C').toUpperCase();
    if (!Number.isFinite(val) || !['C', 'F', 'K'].includes(unit)) {
      return reply(`Usage: ${displayPrefix}temp 100 C`);
    }
    let c = val;
    if (unit === 'F') c = (val - 32) * (5 / 9);
    if (unit === 'K') c = val - 273.15;
    const f = c * (9 / 5) + 32;
    const k = c + 273.15;
    return reply(buildCard({
      title: `🌡 ${toSansBold('TEMPERATURE')}`,
      body: [`Celsius: ${formatNum(c, 2)} °C`, `Fahrenheit: ${formatNum(f, 2)} °F`, `Kelvin: ${formatNum(k, 2)} K`],
    }));
  },
};
