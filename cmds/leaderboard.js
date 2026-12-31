import { listUsers } from '../utils/db.js';
import { formatMoney } from '../utils/economy.js';
import { ARROWS, buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

const MODES = ['wealth', 'level', 'wins', 'commands'];

const TITLES = {
  wealth: `${SYMBOLS.trophy} ${toSansBold('RICHEST PLAYERS')}`,
  level: `${SYMBOLS.star} ${toSansBold('HIGHEST LEVEL')}`,
  wins: `${SYMBOLS.crown} ${toSansBold('MOST GAME WINS')}`,
  commands: `${SYMBOLS.bolt} ${toSansBold('MOST ACTIVE')}`,
};

async function renderLeaderboard(sortBy) {
  const users = await listUsers({ limit: 10, sortBy });
  if (users.length === 0) {
    return buildCard({
      title: TITLES[sortBy],
      body: ['Leaderboard is empty so far. Play commands to appear here!'],
    });
  }

  const body = users.map((u, idx) => {
    const medal = idx === 0 ? SYMBOLS.crown : idx === 1 ? SYMBOLS.star : idx === 2 ? SYMBOLS.spark : `${idx + 1}.`;
    let stat = '';
    if (sortBy === 'wealth') stat = formatMoney((u.balance || 0) + (u.bank || 0));
    else if (sortBy === 'level') stat = `Lv.${u.level || 1} (${u.xp || 0} XP)`;
    else if (sortBy === 'wins') stat = `${u.wins || 0}W ${SYMBOLS.smallDot} ${formatMoney(u.totalWon || 0)}`;
    else stat = `${u.commandsUsed || 0} cmds`;
    return `${medal} ${toSansBold(u.name)} ${ARROWS.rightThin} ${stat}`;
  });

  const tabs = MODES.map((m, i) => (m === sortBy ? `[${i + 1}:${toSmallCaps(m)}]` : `${i + 1}:${m}`)).join(' ');
  return buildCard({
    title: TITLES[sortBy],
    subtitle: `${toSmallCaps('tab')} ${tabs}`,
    body,
    footer: `Reply: 1-4 ${SYMBOLS.smallDot} wealth ${SYMBOLS.smallDot} level ${SYMBOLS.smallDot} wins ${SYMBOLS.smallDot} commands ${SYMBOLS.smallDot} next`,
  });
}

function resolveMode(raw, current = 'wealth') {
  const val = String(raw || '').trim().toLowerCase();
  if (['1', 'wealth', 'money', 'rich', 'bal'].includes(val)) return 'wealth';
  if (['2', 'level', 'lvl', 'xp'].includes(val)) return 'level';
  if (['3', 'wins', 'win', 'games'].includes(val)) return 'wins';
  if (['4', 'commands', 'cmds', 'active'].includes(val)) return 'commands';
  if (val === 'next') return MODES[(MODES.indexOf(current) + 1) % MODES.length];
  if (val === 'prev' || val === 'back') return MODES[(MODES.indexOf(current) - 1 + MODES.length) % MODES.length];
  return null;
}

export default {
  meta: {
    name: 'leaderboard',
    aliases: ['lb', 'top', 'rich'],
    usage: 'leaderboard [wealth | level | wins | commands]',
    role: 0,
    category: 'Economy',
    cooldown: 5,
    description: 'View styled top 10 rankings and reply to switch tabs live.',
  },
  async execute({ args, reply, registerReply }) {
    const sortBy = resolveMode(args[0]) || 'wealth';
    const text = await renderLeaderboard(sortBy);
    const sent = await reply(text);
    const msgId = sent?.messageID;
    if (msgId) {
      registerReply(msgId, { commandName: 'leaderboard', sortBy });
    }
  },
  async onReply({ body, session, reply, registerReply }) {
    const nextMode = resolveMode(body, session.sortBy);
    if (!nextMode) return false;
    const text = await renderLeaderboard(nextMode);
    const sent = await reply(text);
    const msgId = sent?.messageID;
    if (msgId) {
      registerReply(msgId, { commandName: 'leaderboard', sortBy: nextMode });
    }
    return true;
  },
};
