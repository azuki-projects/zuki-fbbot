import { listThreads, listUsers, setThreadBan, setUserBan } from '../utils/db.js';
import { resolveTargetUid } from '../utils/users.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

async function renderBanList() {
  const [bannedUsers, bannedThreads] = await Promise.all([
    listUsers({ bannedOnly: true, limit: 25 }),
    listThreads({ bannedOnly: true, limit: 25 }),
  ]);

  const body = [`${toSmallCaps('users')} (${bannedUsers.length})`];
  if (bannedUsers.length === 0) body.push(`  None`);
  for (const u of bannedUsers) {
    body.push(`  ${SYMBOLS.dot} ${u.name} (${u.uid}) — ${u.banReason || 'No reason'}`);
  }
  body.push('');
  body.push(`${toSmallCaps('group chats')} (${bannedThreads.length})`);
  if (bannedThreads.length === 0) body.push(`  None`);
  for (const t of bannedThreads) {
    body.push(`  ${SYMBOLS.dot} ${t.name} (${t.threadID}) — ${t.banReason || 'No reason'}`);
  }

  return buildCard({
    title: `${SYMBOLS.ban} ${toSansBold('BAN LIST')}`,
    body,
    footer: `Reply: unban user <uid> ${SYMBOLS.smallDot} unban group <tid>`,
  });
}

export default {
  meta: {
    name: 'ban',
    aliases: ['unban', 'banlist'],
    usage: 'ban <user|group> <uid|tid> [reason] | ban unban <user|group> <id> | ban list',
    role: 2,
    category: 'Admin',
    cooldown: 2,
    description: 'Bot Admin tool to ban or unban users and group chats, or reply to unban.',
  },
  async execute({ args, event, user, displayPrefix, reply, registerReply }) {
    const action = (args[0] || 'list').toLowerCase();

    if (action === 'list') {
      const text = await renderBanList();
      const sent = await reply(text);
      if (sent?.messageID) {
        registerReply(sent.messageID, { commandName: 'ban', ownerUid: user.uid });
      }
      return;
    }

    if (action === 'unban') {
      const targetType = (args[1] || 'user').toLowerCase();
      const isGroup = ['group', 'gc', 'thread'].includes(targetType);
      const resolved = resolveTargetUid({ event, args: args.slice(2), user, allowSelf: false });
      const targetId = isGroup ? args[2] || event.threadID : resolved.uid;
      if (!/^\d{5,25}$/.test(String(targetId || ''))) {
        return reply(`Usage: ${displayPrefix}ban unban <user|group> <id>`);
      }
      if (isGroup) {
        await setThreadBan(targetId, false);
        return reply(`${SYMBOLS.check} Unbanned group chat ${targetId}.`);
      }
      await setUserBan(targetId, false);
      return reply(`${SYMBOLS.check} Unbanned user ${targetId}.`);
    }

    if (['user', 'group', 'gc', 'thread'].includes(action)) {
      const isGroup = ['group', 'gc', 'thread'].includes(action);
      const resolved = resolveTargetUid({ event, args: args.slice(1), user, allowSelf: false });
      const targetId = isGroup ? args[1] || event.threadID : resolved.uid;
      if (!/^\d{5,25}$/.test(String(targetId || ''))) {
        return reply(`Usage: ${displayPrefix}ban ${action} <id> [reason]`);
      }
      const reasonIdx = resolved.source === 'mention' || resolved.source === 'reply' ? 1 : 2;
      const reason = args.slice(reasonIdx).join(' ').trim() || 'Violated bot rules';
      if (isGroup) {
        await setThreadBan(targetId, true, reason, user.uid);
        return reply(`${SYMBOLS.ban} Banned group chat ${targetId}.\nReason: ${reason}`);
      }
      await setUserBan(targetId, true, reason, user.uid);
      return reply(`${SYMBOLS.ban} Banned user ${targetId}.\nReason: ${reason}`);
    }

    return reply(`Usage: ${displayPrefix}ban list | ban user <uid> [reason] | ban group [tid] [reason] | ban unban <user|group> <id>`);
  },
  async onReply({ body, session, user, reply, registerReply }) {
    if (String(user.uid) !== String(session.ownerUid)) return false;
    const parts = body.trim().split(/\s+/);
    if ((parts[0] || '').toLowerCase() !== 'unban') return false;
    const targetType = (parts[1] || 'user').toLowerCase();
    const targetId = parts[2] || '';
    if (!/^\d{5,25}$/.test(targetId)) {
      await reply(`${SYMBOLS.cross} Reply format: unban <user|group> <id>`);
      return true;
    }
    if (['group', 'gc', 'thread'].includes(targetType)) {
      await setThreadBan(targetId, false);
    } else {
      await setUserBan(targetId, false);
    }
    const text = await renderBanList();
    const sent = await reply(`${SYMBOLS.check} Unbanned ${targetType} ${targetId}.\n\n${text}`);
    if (sent?.messageID) registerReply(sent.messageID, { commandName: 'ban', ownerUid: user.uid });
    return true;
  },
};
