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
  PENDING: { label: 'MESSAGE REQUESTS', emoji: '📨' },
  OTHER: { label: 'OTHER / FILTERED', emoji: '🗂' },
  ARCHIVED: { label: 'ARCHIVED', emoji: '🗄' },
  SPAM: { label: 'SPAM', emoji: '🚫' },
  PM: { label: 'PRIVATE MESSAGES', emoji: '💬' },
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

function toEntry(t, folder, botUid) {
  return {
    num: 0,
    threadID: String(t.threadID || ''),
    name: resolveThreadTitle(t, botUid),
    isGroup: Boolean(t.isGroup),
    unreadCount: Number(t.unreadCount || 0),
    snippet: truncateSnippet(t.snippet),
    timestamp: t.timestamp || t.lastMessageTimestamp || 0,
    memberCount: Array.isArray(t.participantIDs) ? t.participantIDs.length : 0,
    folder,
  };
}

function formatEntryLine(it, showFolderTag = false) {
  const tag = it.isGroup ? 'GC' : 'PM';
  const folderBadge = showFolderTag && it.folder && it.folder !== 'INBOX' ? ` · ${it.folder}` : '';
  const unread = it.unreadCount > 0 ? ` · ${toSansBold(`${it.unreadCount} NEW`)}` : '';
  const ago = formatAgo(it.timestamp);
  const agoPart = ago ? ` · ${ago}` : '';
  return `${toSansBold(`${it.num}.`)} ${toSansBold(it.name)} [${tag}${folderBadge}]${unread}\n   ${it.snippet}${agoPart}\n   ID: ${it.threadID}`;
}

function renderHelp(p = '') {
  return buildCard({
    title: `📥 ${toSansBold('INBOX MANAGER')}`,
    subtitle: 'Bot Admin tool to view and approve/decline inbox & PM requests.',
    body: [
      `${toSansBold('1.')} ${p}inbox — List Inbox + Pending/Other requests`,
      `${toSansBold('2.')} ${p}inbox pm — List all Private Messages (DMs & Requests)`,
      `${toSansBold('3.')} ${p}inbox pending — List Pending + Other message requests`,
      `${toSansBold('4.')} ${p}inbox other — List Filtered / Other threads`,
      `${toSansBold('5.')} ${p}inbox spam — List Spam threads`,
      `${toSansBold('6.')} ${p}inbox archived — List Archived threads`,
      `${toSansBold('7.')} ${p}inbox approve <# | tid | all> — Approve request`,
      `${toSansBold('8.')} ${p}inbox decline <# | tid | all> — Move to Other`,
      `${toSansBold('9.')} ${p}inbox delete <# | tid> — Delete thread`,
      `${toSansBold('10.')} ${p}inbox info <# | tid> — View thread details`,
      `${toSansBold('11.')} ${p}inbox send <# | tid> <msg> — Send DM / GC message`,
    ],
    footer: `Reply: pm · pending · inbox · other · spam · archived`,
  });
}

function normalizeFolder(token) {
  const t = String(token || '').toLowerCase();
  if (['pm', 'pms', 'dm', 'dms', 'private'].includes(t)) return 'PM';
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
    return existing || { num: null, threadID: clean, name: `Thread ${clean}`, isGroup: undefined };
  }
  return null;
}

async function listFolderAndSend({ api, user, folder, reply, registerReply, botUid }) {
  const meta = FOLDER_META[folder] || FOLDER_META.INBOX;

  if (folder === 'INBOX') {
    const [inboxRes, pendingRes, otherRes] = await Promise.all([
      getThreadListSafe(api, 'INBOX', MAX_THREADS_SHOWN),
      getThreadListSafe(api, 'PENDING', 10),
      getThreadListSafe(api, 'OTHER', 10),
    ]);

    if (!inboxRes.ok && !pendingRes.ok && !otherRes.ok) {
      const sent = await reply(`${SYMBOLS.cross} Could not load ${toSansBold('INBOX')}: ${inboxRes.error}`);
      if (sent?.messageID) {
        registerReply(sent.messageID, {
          commandName: 'inbox',
          ownerUid: String(user.uid),
          folder: 'INBOX',
          items: [],
        });
      }
      return true;
    }

    const inboxEntries = (inboxRes.ok ? inboxRes.threads : [])
      .slice(0, MAX_THREADS_SHOWN)
      .map((t) => toEntry(t, 'INBOX', botUid));
    const seenIds = new Set(inboxEntries.map((e) => e.threadID));

    const reqEntries = [];
    for (const [srcFolder, res] of [
      ['PENDING', pendingRes],
      ['OTHER', otherRes],
    ]) {
      if (!res.ok) continue;
      for (const t of res.threads) {
        const entry = toEntry(t, srcFolder, botUid);
        if (!entry.threadID || seenIds.has(entry.threadID)) continue;
        seenIds.add(entry.threadID);
        reqEntries.push(entry);
      }
    }

    const items = [];
    const body = [];

    if (inboxEntries.length > 0) {
      for (const it of inboxEntries) {
        it.num = items.length + 1;
        items.push(it);
        body.push(formatEntryLine(it, false));
      }
    } else {
      body.push(`No threads found in ${toSansBold('INBOX')}.`);
    }

    if (reqEntries.length > 0) {
      body.push('');
      body.push(`📨 ${toSansBold(`MESSAGE REQUESTS (${reqEntries.length})`)}`);
      for (const it of reqEntries.slice(0, 8)) {
        it.num = items.length + 1;
        items.push(it);
        body.push(formatEntryLine(it, true));
      }
    }

    if (!items.some((it) => !it.isGroup)) {
      body.push('');
      body.push(`${SYMBOLS.info} No non-E2EE PMs visible here. End-to-End Encrypted DMs are not exposed by Messenger's legacy API.`);
    }

    const subtitle = `Inbox: ${inboxEntries.length} · Requests (Pending/Other): ${reqEntries.length}`;
    const footer =
      reqEntries.length > 0
        ? `Reply: approve <#> · decline <#> · pm · pending · send <#> <msg>`
        : `Reply: pm · pending · info <#> · send <#> <msg> · archived`;

    const sent = await reply(
      buildCard({
        title: `${meta.emoji} ${toSansBold(meta.label)} (${items.length})`,
        subtitle,
        body,
        footer,
      })
    );

    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'inbox',
        ownerUid: String(user.uid),
        folder: 'INBOX',
        items,
      });
    }
    return true;
  }

  if (folder === 'PM') {
    const [inboxRes, pendingRes, otherRes] = await Promise.all([
      getThreadListSafe(api, 'INBOX', 25),
      getThreadListSafe(api, 'PENDING', 20),
      getThreadListSafe(api, 'OTHER', 20),
    ]);
    if (!inboxRes.ok && !pendingRes.ok && !otherRes.ok) {
      const sent = await reply(`${SYMBOLS.cross} Could not load PMs: ${inboxRes.error || pendingRes.error}`);
      if (sent?.messageID) {
        registerReply(sent.messageID, {
          commandName: 'inbox',
          ownerUid: String(user.uid),
          folder: 'PM',
          items: [],
        });
      }
      return true;
    }

    const seen = new Set();
    const items = [];
    for (const [srcFolder, res] of [
      ['INBOX', inboxRes],
      ['PENDING', pendingRes],
      ['OTHER', otherRes],
    ]) {
      if (!res.ok) continue;
      for (const t of res.threads) {
        if (t.isGroup) continue;
        const entry = toEntry(t, srcFolder, botUid);
        if (!entry.threadID || seen.has(entry.threadID)) continue;
        seen.add(entry.threadID);
        entry.num = items.length + 1;
        items.push(entry);
        if (items.length >= MAX_THREADS_SHOWN) break;
      }
      if (items.length >= MAX_THREADS_SHOWN) break;
    }

    const body = items.length
      ? items.map((it) => formatEntryLine(it, true))
      : [
          `No standard PM threads found in Inbox, Pending, or Other.`,
          `${SYMBOLS.info} Note: End-to-End Encrypted (E2EE) 1-on-1 Messenger chats are not exposed by Facebook's legacy API.`,
        ];

    const sent = await reply(
      buildCard({
        title: `${meta.emoji} ${toSansBold(meta.label)} (${items.length})`,
        body,
        footer: `Reply: approve <#> · decline <#> · send <#> <msg> · info <#> · inbox`,
      })
    );
    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'inbox',
        ownerUid: String(user.uid),
        folder: 'PM',
        items,
      });
    }
    return true;
  }

  if (folder === 'PENDING') {
    const [pendingRes, otherRes] = await Promise.all([
      getThreadListSafe(api, 'PENDING', MAX_THREADS_SHOWN),
      getThreadListSafe(api, 'OTHER', 10),
    ]);
    if (!pendingRes.ok && !otherRes.ok) {
      const sent = await reply(`${SYMBOLS.cross} Could not load ${toSansBold(meta.label)}: ${pendingRes.error}`);
      if (sent?.messageID) {
        registerReply(sent.messageID, {
          commandName: 'inbox',
          ownerUid: String(user.uid),
          folder: 'PENDING',
          items: [],
        });
      }
      return true;
    }

    const seen = new Set();
    const items = [];
    for (const [srcFolder, res] of [
      ['PENDING', pendingRes],
      ['OTHER', otherRes],
    ]) {
      if (!res.ok) continue;
      for (const t of res.threads) {
        const entry = toEntry(t, srcFolder, botUid);
        if (!entry.threadID || seen.has(entry.threadID)) continue;
        seen.add(entry.threadID);
        entry.num = items.length + 1;
        items.push(entry);
        if (items.length >= MAX_THREADS_SHOWN) break;
      }
      if (items.length >= MAX_THREADS_SHOWN) break;
    }

    const body = items.length
      ? items.map((it) => formatEntryLine(it, true))
      : [
          `No pending or filtered message requests found.`,
          `${SYMBOLS.info} Note: Encrypted (E2EE) requests are hidden by Facebook's legacy API.`,
        ];

    const sent = await reply(
      buildCard({
        title: `${meta.emoji} ${toSansBold(meta.label)} (${items.length})`,
        body,
        footer: `Reply: approve <#> · decline <#> · approve all · delete <#> · inbox`,
      })
    );
    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'inbox',
        ownerUid: String(user.uid),
        folder: 'PENDING',
        items,
      });
    }
    return true;
  }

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

  const items = res.threads.slice(0, MAX_THREADS_SHOWN).map((t, idx) => {
    const entry = toEntry(t, folder, botUid);
    entry.num = idx + 1;
    return entry;
  });

  const body = items.length
    ? items.map((it) => formatEntryLine(it, false))
    : [`No threads found in ${toSansBold(meta.label)}.`];

  const footer =
    folder === 'OTHER' || folder === 'SPAM'
      ? `Reply: approve <#> · decline <#> · approve all · delete <#> · inbox`
      : `Reply: info <#> · delete <#> · send <#> <msg> · pending · pm · inbox`;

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
    return listFolderAndSend({ api, user, folder: activeFolder, reply, registerReply, botUid });
  }

  if (
    [
      'list',
      'inbox',
      'all',
      'pm',
      'pms',
      'dm',
      'dms',
      'private',
      'pending',
      'req',
      'request',
      'requests',
      'message_requests',
      'other',
      'filtered',
      'hidden',
      'archived',
      'archive',
      'spam',
      'junk',
    ].includes(sub)
  ) {
    const folder = ['list', 'inbox', 'all'].includes(sub) ? 'INBOX' : normalizeFolder(sub);
    return listFolderAndSend({ api, user, folder, reply, registerReply, botUid });
  }

  // Approve or decline message request(s)
  if (['approve', 'accept', 'ok', 'decline', 'reject', 'deny', 'ignore', 'move'].includes(sub)) {
    const isApprove = ['approve', 'accept', 'ok'].includes(sub);
    const targetArg = String(args[1] || '').trim().toLowerCase();
    if (!targetArg) {
      await sendCard(
        `${SYMBOLS.warn} Usage: ${isApprove ? 'approve' : 'decline'} <# | threadID | all>\nReply: pending · pm · inbox`,
        activeFolder,
        sessionItems
      );
      return true;
    }

    let targets = [];
    if (targetArg === 'all') {
      const reqInSession = sessionItems.filter((it) => it.folder === 'PENDING' || it.folder === 'OTHER');
      if (reqInSession.length > 0) {
        targets = reqInSession.slice(0, MAX_BATCH);
      } else if (sessionItems.length > 0 && activeFolder !== 'INBOX') {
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
          `${SYMBOLS.warn} Invalid target "${args[1]}". Use a list number from ${toSansBold('inbox')} / ${toSansBold('inbox pending')} or a numeric Thread ID.\nReply: pending · inbox`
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
        footer: `Reply: pending · pm · inbox · other · refresh`,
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
        `${SYMBOLS.warn} Usage: delete <# | threadID>\nReply: inbox · pm · pending · other`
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
      await sendCard(`${SYMBOLS.warn} Usage: info <# | threadID>\nReply: inbox · pm · pending`);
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
          `Type: ${detail.isGroup ? 'Group Chat' : 'Direct Message (PM)'}`,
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

  // Send message to a thread (DM or GC)
  if (sub === 'send' || sub === 'msg') {
    const targetArg = String(args[1] || '').trim();
    const text = args.slice(2).join(' ').trim();
    const item = resolveTargetItem(targetArg, sessionItems);
    if (!item || !text) {
      await sendCard(`${SYMBOLS.warn} Usage: send <# | threadID> <message>\nReply: inbox · pm · pending`);
      return true;
    }
    try {
      const sendOpts = typeof item.isGroup === 'boolean' ? { isSingleUser: !item.isGroup } : {};
      await sendReply(api, text.slice(0, 1500), String(item.threadID), undefined, sendOpts);
      react(api, SYMBOLS.check, event.messageID);
      await sendCard(
        `${SYMBOLS.check} Sent message to ${toSansBold(item.name)} (${item.threadID}).\nReply: inbox · pm · pending · info ${item.num || item.threadID}`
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
    usage: 'inbox [pm|pending|other|spam|archived|approve|decline|delete|info|send] [# | threadID]',
    role: 2,
    category: 'Admin',
    cooldown: 3,
    description: 'Bot Admin tool to list inbox, PMs, and message requests, approve or decline chats, inspect, delete, or send messages.',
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
      'inbox', 'list', 'all', 'pm', 'pms', 'dm', 'dms', 'private',
      'pending', 'req', 'request', 'requests', 'message_requests',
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
