import { getDatabaseStatus, getStats } from '../utils/db.js';
import { formatDuration } from '../utils/economy.js';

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

    const lines = [
      `BOT STATUS · ${config.botName || 'Mint Bot'}`,
      `────────────────────`,
      `Bot UID: ${botUid || 'Unknown'}`,
      `Mode: ${config.noPrefix ? 'No-Prefix' : `Prefix "${config.prefix || '!'}"`}`,
      `Commands Loaded: ${commands.length}`,
      `Tracked Users: ${stats.totalUsers} (${stats.bannedUsers} banned)`,
      `Tracked Groups: ${stats.totalThreads} (${stats.bannedThreads} banned)`,
      `Commands Logged: ${stats.totalCommands}`,
      `Database: ${db.connected ? 'MongoDB Connected' : 'Temporary Memory'}`,
      `Uptime: ${uptime} · Ping: ${latency}ms`,
    ];

    return reply(lines.join('\n'));
  },
};
