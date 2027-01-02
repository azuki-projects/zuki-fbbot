import {
  deleteThreadSafe,
  getThreadListSafe,
  handleMessageRequestSafe,
  react,
  sendReply,
} from '../utils/messenger.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

const MAX_THREADS_SHOWN = 15;
const MAX_BATCH = 10;
const UID_REGEX = /^\d{5,25}$/;

const FOLDER_META = {
  INBOX: { label: 'INBOX', emoji: '📥' },
  PENDING: { label: 'PENDING REQUESTS', emoji: '📨' },
  OTHER: { label: 'OTHER / FILTERED', emoji: '🗂' },
  ARCHIVED: { label: 'ARCHIVED', emoji: '🗄' },
  SPAM: { label: 'SPAM', emoji: '🚫' },
};

function resolveThreadTitle(thread, botUid = '') {
  if (thread?.threadName && String(thread.threadName).trim()) {
    return String(thread.threadName).trim();
  }
  if (thread?.name && String(thread.name).trim()) {
    return String(thread.name).trim();
  }
  if (Array.isArray(thread?.userInfo) && thread.userInfo.length > 0) {
    const others = thread.userInfo.filter((u) => String(u?.id || '') !== String(botUid || ''));
    const chosen = others.length > 0 ? others : thread.userInfo;
    const names = chosen.map((u) => u?.name || u?.firstName).filter(Boolean);
    if (names.length > 0) {
      return names.slice(0, 3).join(', ');
    }
  }
  return thread?.isGroup ? 'Unnamed Group Chat' : `Thread ${thread?.threadID || ''}`;
}

function truncateSnippet(text, maxLen = 48) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return 'No message preview';
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1)}…` : clean;
}

function formatAgo(ts) {
  const n = Number(ts);
  if (!Number.isFinite(n) || n <= 0) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - n) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function renderHelp(p = '') {
  return buildCard({
    title: `📥 ${toSansBold('INBOX MANAGER')}`,
    subtitle: 'Bot Admin tool to view and approve/decline inbox requests.',
    body: [
      `${toSansBold('1.')} ${p}inbox — List Inbox threads`,
      `${toSansBold('2.')} ${p}inbox pending — List Pending message requests`,
      `${toSansBold('3.')} ${p}inbox other — List Filtered / Other threads`,
      `${toSansBold('4.')} ${p}inbox spam — List Spam threads`,
      `${toSansBold('5.')} ${p}inbox archived — List Archived threads`,
      `${toSansBold('6.')} ${p}inbox approve <# | tid | all> — Approve request`,
      `${toSansBold('7.')} ${p}inbox decline <# | tid | all> — Move to Other`,
      `${toSansBold('8.')} ${p}inbox delete <# | tid> — Delete thread`,
      `${toSansBold('9.')} ${p}inbox info <# | tid> — View thread details`,
      `${toSansBold('10.')} ${p}inbox send <# | tid> <msg> — Send message`,
    ],
    footer: `Reply: pending · inbox · other · spam · archived`,
  });
}

function normalizeFolder(token) {
  const t = String(token || '').toLowerCase();
  if (['pending', 'req', 'request', 'requests', 'message_requests'].includes(t)) return 'PENDING';
  if (['other', 'filtered', 'hidden'].includes(t)) return 'OTHER';
  if (['archived', 'archive'].includes(t)) return 'ARCHIVED';
  if (['spam', 'junk'].includes(t)) return 'SPAM';
  return 'INBOX';
}

function resolveTargetItem(token, sessionItems = []) {
  const clean = String(token || '').trim();
  if (!clean) return null;
  if (/^\d{1,3}$/.test(clean)) {
    const num = parseInt(clean, 10);
    const match = sessionItems.find((it) => it.num === num);
    if (match) return match;
  }
  if (UID_REGEX.test(clean)) {
    const existing = sessionItems.find((it) => String(it.threadID) === clean);
    return existing || { num: null, threadID: clean, name: `Thread ${clean}`, isGroup: false };
  }
  return null;
}

async function listFolderAndSend({ api, event, user, folder, reply, registerReply, botUid }) {
  const meta = FOLDER_META[folder] || FOLDER_META.INBOX;
  const res = await getThreadListSafe(api, folder, MAX_THREADS_SHOWN);
  if (!res.ok) {
    const sent = await reply(`${SYMBOLS.cross} Could not load ${toSansBold(meta.label)}: ${res.error}`);
    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'inbox',
        ownerUid: String(user.uid),
        folder,
        items: [],
      });
    }
    return true;
  }

  const threads = res.threads.slice(0, MAX_THREADS_SHOWN);
  const items = threads.map((t, idx) => ({
    num: idx + 1,
    threadID: String(t.threadID || ''),
    name: resolveThreadTitle(t, botUid),
    isGroup: Boolean(t.isGroup),
    unreadCount: Number(t.unreadCount || 0),
    snippet: truncateSnippet(t.snippet),
    timestamp: t.timestamp || t.lastMessageTimestamp || 0,
    memberCount: Array.isArray(t.participantIDs) ? t.participantIDs.length : 0,
    folder,
  }));

  const body = items.length
    ? items.map((it) => {
        const tag = it.isGroup ? 'GC' : 'DM';
        const unread = it.unreadCount > 0 ? ` · ${toSansBold(`${it.unreadCount} NEW`)}` : '';
        const ago = formatAgo(it.timestamp);
        const agoPart = ago ? ` · ${ago}` : '';
        return `${toSansBold(`${it.num}.`)} ${toSansBold(it.name)} [${tag}]${unread}\n   ${it.snippet}${agoPart}\n   ID: ${it.threadID}`;
      })
    : [`No threads found in ${toSansBold(meta.label)}.`];

  const footer =
    folder === 'PENDING' || folder === 'OTHER' || folder === 'SPAM'
      ? `Reply: approve <#> · decline <#> · approve all · delete <#> · inbox`
      : `Reply: info <#> · delete <#> · send <#> <msg> · pending · archived`;

  const sent = await reply(
    buildCard({
      title: `${meta.emoji} ${toSansBold(meta.label)} (${items.length})`,
      body,
      footer,
    })
  );

  if (sent?.messageID) {
    registerReply(sent.messageID, {
      commandName: 'inbox',
      ownerUid: String(user.uid),
      folder,
      items,
    });
  }
  return true;
}

async function handleInboxAction({
  api,
  event,
  args,
  user,
  botUid,
  displayPrefix,
  reply,
  registerReply,
  session = null,
}) {
  const p = displayPrefix || '';
  const sub = String(args[0] || (session?.folder ? session.folder.toLowerCase() : 'inbox')).toLowerCase();
  const activeFolder = session?.folder || 'INBOX';
  const sessionItems = Array.isArray(session?.items) ? session.items : [];

  const sendCard = async (text, nextFolder = activeFolder, nextItems = sessionItems) => {
    const sent = await reply(text);
    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'inbox',
        ownerUid: String(user.uid),
        folder: nextFolder,
        items: nextItems,
      });
    }
    return sent;
  };

  if (sub === 'help' || sub === 'cmds') {
    await sendCard(renderHelp(p), activeFolder, sessionItems);
    return true;
  }

  if (sub === 'refresh' || sub === 'reload') {
    return listFolderAndSend({ api, event, user, folder: activeFolder, reply, registerReply, botUid });
  }

  if (['list', 'inbox', 'all', 'pending', 'req', 'request', 'requests', 'message_requests', 'other', 'filtered', 'hidden', 'archived', 'archive', 'spam', 'junk'].includes(sub)) {
    const folder = ['list', 'inbox', 'all'].includes(sub) ? 'INBOX' : normalizeFolder(sub);
    return listFolderAndSend({ api, event, user, folder, reply, registerReply, botUid });
  }

  // Approve or decline message request(s)
  if (['approve', 'accept', 'ok', 'decline', 'reject', 'deny', 'ignore', 'move'].includes(sub)) {
    const isApprove = ['approve', 'accept', 'ok'].includes(sub);
    const targetArg = String(args[1] || '').trim().toLowerCase();
    if (!targetArg) {
      await sendCard(
        `${SYMBOLS.warn} Usage: ${isApprove ? 'approve' : 'decline'} <# | threadID | all>\nReply: pending · inbox`,
        activeFolder,
        sessionItems
      );
      return true;
    }

    let targets = [];
    if (targetArg === 'all') {
      if (sessionItems.length > 0 && activeFolder !== 'INBOX') {
        targets = sessionItems.slice(0, MAX_BATCH);
      } else {
        const fetched = await getThreadListSafe(api, 'PENDING', MAX_BATCH);
        if (!fetched.ok) {
          await sendCard(`${SYMBOLS.cross} Could not load pending requests: ${fetched.error}\nReply: pending · inbox`);
          return true;
        }
        targets = fetched.threads.slice(0, MAX_BATCH).map((t, idx) => ({
          num: idx + 1,
          threadID: String(t.threadID || ''),
          name: resolveThreadTitle(t, botUid),
        }));
      }
      if (targets.length === 0) {
        await sendCard(`${SYMBOLS.info} No pending message requests to ${isApprove ? 'approve' : 'decline'}.\nReply: pending · inbox`);
        return true;
      }
    } else {
      let item = resolveTargetItem(targetArg, sessionItems);
      if (!item && /^\d{1,3}$/.test(targetArg)) {
        const fetched = await getThreadListSafe(api, 'PENDING', MAX_THREADS_SHOWN);
        if (fetched.ok) {
          const idx = parseInt(targetArg, 10) - 1;
          const t = fetched.threads[idx];
          if (t) {
            item = { num: idx + 1, threadID: String(t.threadID || ''), name: resolveThreadTitle(t, botUid) };
          }
        }
      }
      if (!item || !UID_REGEX.test(String(item.threadID || ''))) {
        await sendCard(
          `${SYMBOLS.warn} Invalid target "${args[1]}". Use a list number from ${toSansBold('inbox pending')} or a numeric Thread ID.\nReply: pending · inbox`
        );
        return true;
      }
      targets = [item];
    }

    const lines = [];
    let okCount = 0;
    const processedIds = new Set();
    for (const target of targets) {
      const res = await handleMessageRequestSafe(api, target.threadID, isApprove);
      if (res.ok) {
        okCount += 1;
        processedIds.add(String(target.threadID));
        lines.push(`${SYMBOLS.check} ${isApprove ? toSansBold('APPROVED') : toSansBold('DECLINED')} ${target.name} (${target.threadID})`);
      } else {
        lines.push(`${SYMBOLS.cross} ${target.name}: ${res.error}`);
      }
    }

    const remaining = sessionItems.filter((it) => !processedIds.has(String(it.threadID)));
    react(api, okCount > 0 ? SYMBOLS.check : SYMBOLS.cross, event.messageID);
    await sendCard(
      buildCard({
        title: `${isApprove ? '✔' : '🗂'} ${toSansBold(isApprove ? 'REQUEST APPROVED' : 'REQUEST DECLINED')}`,
        body: lines,
        footer: `Reply: pending · inbox · other · refresh`,
      }),
      activeFolder,
      remaining
    );
    return true;
  }

  // Delete thread
  if (['delete', 'del', 'rm', 'remove'].includes(sub)) {
    const targetArg = String(args[1] || '').trim();
    const item = resolveTargetItem(targetArg, sessionItems);
    if (!item || !UID_REGEX.test(String(item.threadID || ''))) {
      await sendCard(
        `${SYMBOLS.warn} Usage: delete <# | threadID>\nReply: inbox · pending · other`
      );
      return true;
    }
    const res = await deleteThreadSafe(api, item.threadID);
    if (!res.ok) {
      react(api, SYMBOLS.cross, event.messageID);
      await sendCard(`${SYMBOLS.cross} Could not delete ${toSansBold(item.name)}: ${res.error}\nReply: refresh · inbox`);
      return true;
    }
    const remaining = sessionItems.filter((it) => String(it.threadID) !== String(item.threadID));
    react(api, SYMBOLS.check, event.messageID);
    await sendCard(
      `${SYMBOLS.check} ${toSansBold('DELETED')} ${item.name} (${item.threadID})\nReply: refresh · inbox · pending`,
      activeFolder,
      remaining
    );
    return true;
  }

  // Info about thread
  if (['info', 'open', 'read', 'view'].includes(sub)) {
    const targetArg = String(args[1] || '').trim();
    const item = resolveTargetItem(targetArg, sessionItems);
    if (!item) {
      await sendCard(`${SYMBOLS.warn} Usage: info <# | threadID>\nReply: inbox · pending`);
      return true;
    }
    let detail = item;
    if (typeof api.getThreadInfo === 'function') {
      try {
        const fetched = await api.getThreadInfo(String(item.threadID));
        if (fetched) {
          detail = {
            ...item,
            name: fetched.name || fetched.threadName || item.name,
            isGroup: Boolean(fetched.isGroup ?? item.isGroup),
            memberCount: Array.isArray(fetched.participantIDs) ? fetched.participantIDs.length : item.memberCount || 0,
            snippet: item.snippet || truncateSnippet(fetched.snippet),
          };
        }
      } catch {
        // Use cached item info
      }
    }
    await sendCard(
      buildCard({
        title: `💬 ${toSansBold(detail.name)}`,
        body: [
          `Thread ID: ${detail.threadID}`,
          `Type: ${detail.isGroup ? 'Group Chat' : 'Direct Message'}`,
          `Members: ${detail.memberCount || 'N/A'}`,
          `Unread: ${detail.unreadCount ?? 0}`,
          `Last: ${detail.snippet || 'No message preview'}`,
        ],
        footer: `Reply: send ${item.num || item.threadID} <msg> · approve ${item.num || item.threadID} · delete ${item.num || item.threadID} · inbox`,
      }),
      activeFolder,
      sessionItems
    );
    return true;
  }

  // Send message to a thread
  if (sub === 'send' || sub === 'msg') {
    const targetArg = String(args[1] || '').trim();
    const text = args.slice(2).join(' ').trim();
    const item = resolveTargetItem(targetArg, sessionItems);
    if (!item || !text) {
      await sendCard(`${SYMBOLS.warn} Usage: send <# | threadID> <message>\nReply: inbox · pending`);
      return true;
    }
    try {
      await sendReply(api, text.slice(0, 1500), String(item.threadID));
      react(api, SYMBOLS.check, event.messageID);
      await sendCard(
        `${SYMBOLS.check} Sent message to ${toSansBold(item.name)} (${item.threadID}).\nReply: inbox · pending · info ${item.num || item.threadID}`
      );
    } catch (err) {
      react(api, SYMBOLS.cross, event.messageID);
      await sendCard(`${SYMBOLS.cross} Could not send message to ${item.name}: ${err?.message || err}\nReply: inbox`);
    }
    return true;
  }

  await sendCard(renderHelp(p), activeFolder, sessionItems);
  return true;
}

export default {
  meta: {
    name: 'inbox',
    aliases: ['inboxes', 'msgreq', 'requests'],
    usage: 'inbox [pending|other|spam|archived|approve|decline|delete|info|send] [# | threadID]',
    role: 2,
    category: 'Admin',
    cooldown: 3,
    description: 'Bot Admin tool to list inbox/message requests, approve or decline pending chats, inspect, delete, or reply.',
  },
  async execute(ctx) {
    return handleInboxAction(ctx);
  },
  async onReply({ api, event, body, session, user, botUid, displayPrefix, reply, registerReply }) {
    if (String(user.uid) !== String(session?.ownerUid || '')) return false;
    const clean = String(body || '').trim();
    if (!clean) return false;
    const tokens = clean.split(/\s+/).filter(Boolean);
    const first = tokens[0].toLowerCase();
    const valid = new Set([
      'inbox', 'list', 'all', 'pending', 'req', 'request', 'requests', 'message_requests',
      'other', 'filtered', 'hidden', 'archived', 'archive', 'spam', 'junk',
      'approve', 'accept', 'ok', 'decline', 'reject', 'deny', 'ignore', 'move',
      'delete', 'del', 'rm', 'remove', 'info', 'open', 'read', 'view',
      'send', 'msg', 'refresh', 'reload', 'help', 'cmds',
    ]);
    if (!valid.has(first)) return false;
    return handleInboxAction({
      api,
      event,
      args: tokens,
      user,
      botUid,
      displayPrefix,
      reply,
      registerReply,
      session,
    });
  },
};
