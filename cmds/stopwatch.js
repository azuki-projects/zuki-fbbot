import { userStopwatches } from '../utils/cmdHelpers.js';
import { formatDuration } from '../utils/economy.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'stopwatch',
    aliases: ['sw'],
    usage: 'stopwatch [start | lap | stop]',
    role: 0,
    category: 'Utility',
    cooldown: 1,
    description: 'Simple personal stopwatch per user.',
  },
  async execute({ args, user, reply }) {
    const sub = (args[0] || 'lap').toLowerCase();
    const uid = String(user.uid);
    if (sub === 'start') {
      userStopwatches.set(uid, Date.now());
      return reply(buildCard({ title: `⏱ ${toSansBold('STOPWATCH')}`, body: ['Started! Use stopwatch lap or stop.'] }));
    }
    const start = userStopwatches.get(uid);
    if (!start) return reply('No active stopwatch. Use stopwatch start first.');
    const elapsed = formatDuration(Date.now() - start);
    if (sub === 'stop' || sub === 'reset') {
      userStopwatches.delete(uid);
      return reply(buildCard({ title: `⏱ ${toSansBold('STOPWATCH STOPPED')}`, body: [`Total time: ${toSansBold(elapsed)}`] }));
    }
    return reply(buildCard({ title: `⏱ ${toSansBold('STOPWATCH')}`, body: [`Elapsed: ${toSansBold(elapsed)}`] }));
  },
};
