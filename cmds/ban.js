import { listThreads, listUsers, setThreadBan, setUserBan } from '../utils/db.js';

export default {
  meta: {
    name: 'ban',
    aliases: ['unban', 'banlist'],
    usage: 'ban <user|group> <uid|tid> [reason] | ban unban <user|group> <id> | ban list',
    role: 2,
    category: 'Admin',
    cooldown: 2,
    description: 'Bot Admin tool to ban or unban users and group chats, or inspect the active ban list.',
  },
  async execute({ args, event, user, displayPrefix, reply }) {
    const action = (args[0] || 'list').toLowerCase();

    if (action === 'list') {
      const [bannedUsers, bannedThreads] = await Promise.all([
        listUsers({ bannedOnly: true, limit: 25 }),
        listThreads({ bannedOnly: true, limit: 25 }),
      ]);
      const lines = ['BAN LIST', '────────────────────'];
      lines.push(`Users (${bannedUsers.length}):`);
      if (bannedUsers.length === 0) lines.push('  None');
      for (const u of bannedUsers) {
        lines.push(`  • ${u.name} (${u.uid}) — ${u.banReason || 'No reason'}`);
      }
      lines.push('');
      lines.push(`Group Chats (${bannedThreads.length}):`);
      if (bannedThreads.length === 0) lines.push('  None');
      for (const t of bannedThreads) {
        lines.push(`  • ${t.name} (${t.threadID}) — ${t.banReason || 'No reason'}`);
      }
      return reply(lines.join('\n'));
    }

    if (action === 'unban') {
      const targetType = (args[1] || 'user').toLowerCase();
      const mentionId = Object.keys(event.mentions || {})[0];
      const targetId = mentionId || args[2] || (targetType === 'group' ? event.threadID : '');
      if (!/^\d{5,25}$/.test(String(targetId || ''))) {
        return reply(`Usage: ${displayPrefix}ban unban <user|group> <id>`);
      }
      if (targetType === 'group' || targetType === 'gc' || targetType === 'thread') {
        await setThreadBan(targetId, false);
        return reply(`Unbanned group chat ${targetId}.`);
      }
      await setUserBan(targetId, false);
      return reply(`Unbanned user ${targetId}.`);
    }

    if (action === 'user' || action === 'group' || action === 'gc' || action === 'thread') {
      const mentionId = Object.keys(event.mentions || {})[0];
      const isGroup = action === 'group' || action === 'gc' || action === 'thread';
      const targetId = isGroup ? args[1] || event.threadID : mentionId || args[1];
      if (!/^\d{5,25}$/.test(String(targetId || ''))) {
        return reply(`Usage: ${displayPrefix}ban ${action} <id> [reason]`);
      }
      const reasonIdx = mentionId ? 1 : 2;
      const reason = args.slice(reasonIdx).join(' ').trim() || 'Violated bot rules';
      if (isGroup) {
        await setThreadBan(targetId, true, reason, user.uid);
        return reply(`Banned group chat ${targetId}.\nReason: ${reason}`);
      }
      await setUserBan(targetId, true, reason, user.uid);
      return reply(`Banned user ${targetId}.\nReason: ${reason}`);
    }

    return reply(`Usage: ${displayPrefix}ban list | ban user <uid> [reason] | ban group [tid] [reason] | ban unban <user|group> <id>`);
  },
};
