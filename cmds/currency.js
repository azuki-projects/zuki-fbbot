import { formatNum } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'currency', aliases: ['fx'], usage: 'currency <amount> <FROM> <TO>', role: 0, category: 'Lifestyle', cooldown: 4, description: 'Convert currencies using live exchange rates.' },
  async execute({ args, displayPrefix, reply }) {
    const amt = Number(args[0]);
    const from = (args[1] || 'USD').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
    const to = (args[2] || 'PHP').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
    if (!Number.isFinite(amt) || amt <= 0 || from.length !== 3 || to.length !== 3) return reply(`Usage: ${displayPrefix}currency 100 USD PHP`);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7000);
    try {
      const res = await fetch(`https://open.er-api.com/v6/latest/${from}`, { signal: ctrl.signal });
      const data = await res.json();
      const rate = data?.rates?.[to];
      if (!rate) return reply(`${SYMBOLS.cross} Currency code not supported.`);
      return reply(buildCard({ title: `💱 ${toSansBold('CURRENCY')}`, body: [`${formatNum(amt, 2)} ${from} = ${toSansBold(formatNum(amt * rate, 2) + ' ' + to)}`, `Rate: 1 ${from} = ${formatNum(rate, 4)} ${to}`] }));
    } catch {
      return reply(`${SYMBOLS.warn} Exchange rate lookup unavailable right now.`);
    } finally {
      clearTimeout(timer);
    }
  },
};
