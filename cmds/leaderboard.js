import { listUsers } from '../utils/db.js';
import { formatMoney } from '../utils/economy.js';

export default {
  meta: {
    name: 'leaderboard',
    aliases: ['lb', 'top', 'rich'],
    usage: 'leaderboard [wealth | level | wins | commands]',
    role: 0,
    category: 'Economy',
    cooldown: 5,
    description: 'View the top 10 players ranked by net worth, level, game wins, or commands run.',
  },
  async execute({ args, reply }) {
    const modeRaw = (args[0] || 'wealth').toLowerCase();
    const sortBy = ['wealth', 'level', 'wins', 'commands'].includes(modeRaw) ? modeRaw : 'wealth';
    const users = await listUsers({ limit: 10, sortBy });

    if (users.length === 0) {
      return reply('Leaderboard is empty so far. Start playing commands to appear here!');
    }

    const titleMap = {
      wealth: 'RICHEST PLAYERS (NET WORTH)',
      level: 'HIGHEST LEVEL PLAYERS',
      wins: 'MOST GAME WINS',
      commands: 'MOST ACTIVE USERS',
    };

    const lines = [titleMap[sortBy], '────────────────────'];
    users.forEach((u, index) => {
      const rank = `${index + 1}.`;
      let stat = '';
      if (sortBy === 'wealth') stat = formatMoney((u.balance || 0) + (u.bank || 0));
      else if (sortBy === 'level') stat = `Lv.${u.level || 1} (${u.xp || 0} XP)`;
      else if (sortBy === 'wins') stat = `${u.wins || 0} wins (${formatMoney(u.totalWon || 0)})`;
      else stat = `${u.commandsUsed || 0} cmds`;
      lines.push(`${rank} ${u.name} — ${stat}`);
    });

    lines.push('────────────────────');
    lines.push('Switch: wealth | level | wins | commands');
    return reply(lines.join('\n'));
  },
};
