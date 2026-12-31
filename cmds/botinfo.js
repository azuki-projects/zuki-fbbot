import { getDatabaseStatus, getStats } from '../utils/db.js';
import { formatDuration } from '../utils/economy.js';
import { buildCard, SYMBOLS, treeList } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

export default {
  meta: {
    name: 'botinfo',
    aliases: ['info', 'status', 'ping'],
    usage: 'botinfo',
    role: 0,
    category: 'General',
    cooldown: 4,
    description: 'Check bot runtime status, uptime, prefix mode, database connection, and counts.',
  },
  async execute({ config, commands, botUid, reply }) {
    const startedAt = Date.now();
    const [stats, db] = [await getStats(), getDatabaseStatus()];
    const uptime = formatDuration(process.uptime() * 1000);
    const latency = Date.now() - startedAt;

    return reply(
      buildCard({
        title: `${SYMBOLS.info} ${toSansBold(config.botName || 'Mint Bot')}`,
        subtitle: `UID ${botUid || 'Unknown'}`,
        body: treeList([
          `${toSmallCaps('mode')}: ${config.noPrefix ? 'No-Prefix' : `Prefix "${config.prefix || '!'}"`}`,
          `${toSmallCaps('commands')}: ${commands.length} loaded`,
          `${toSmallCaps('users')}: ${stats.totalUsers} (${stats.bannedUsers} banned)`,
          `${toSmallCaps('groups')}: ${stats.totalThreads} (${stats.bannedThreads} banned)`,
          `${toSmallCaps('logged')}: ${stats.totalCommands} runs`,
          `${toSmallCaps('database')}: ${db.connected ? `${SYMBOLS.check} MongoDB` : `${SYMBOLS.warn} Memory`}`,
          `${toSmallCaps('uptime')}: ${uptime} ${SYMBOLS.smallDot} ${latency}ms`,
        ]),
      })
    );
  },
};
