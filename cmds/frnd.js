import {
  acceptFriendRequestSafe,
  declineFriendRequestSafe,
  getFriendListSafe,
  getFriendRequestsSafe,
  getFriendSuggestionsSafe,
  react,
  sendFriendRequestSafe,
  unfriendSafe,
} from '../utils/messenger.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

const PAGE_SIZE = 15;
const MAX_BATCH = 10;
const UID_REGEX = /^\d{5,25}$/;

function renderHelp(p = '') {
  return buildCard({
    title: `👥 ${toSansBold('FRIEND MANAGER')}`,
    subtitle: 'Bot Admin tool to manage friend requests, friend list & suggestions.',
    body: [
      `${toSansBold('1.')} ${p}frnd — List incoming friend requests`,
      `${toSansBold('2.')} ${p}frnd list [page | uid] — List bot friends (paginated)`,
      `${toSansBold('3.')} ${p}frnd suggest — List People You May Know`,
      `${toSansBold('4.')} ${p}frnd accept <# | uid | name | all> — Accept request(s)`,
      `${toSansBold('5.')} ${p}frnd decline <# | uid | all> — Decline request(s)`,
      `${toSansBold('6.')} ${p}frnd add <# | uid> — Send a friend request`,
      `${toSansBold('7.')} ${p}frnd unfriend <# | uid> — Remove a friend`,
    ],
    footer: `Reply: req · list · suggest · accept <#> · decline <#> · unfriend <#>`,
  });
}

function resolveUserTarget(token, items = []) {
  const clean = String(token || '').trim();
  if (!clean) return null;
  if (/^\d{1,3}$/.test(clean)) {
    const num = parseInt(clean, 10);
    const match = items.find((it) => it.num === num);
    if (match) return match;
  }
  if (UID_REGEX.test(clean)) {
    const existing = items.find((it) => String(it.userID) === clean);
    return existing || { num: null, userID: clean, name: clean };
  }
  const lower = clean.toLowerCase();
  const byName = items.find((it) => String(it.name || '').toLowerCase().includes(lower));
  return byName || null;
}

async function showRequests({ api, user, reply, registerReply }) {
  const res = await getFriendRequestsSafe(api);
  if (!res.ok) {
    const sent = await reply(`${SYMBOLS.cross} Could not load friend requests: ${res.error}`);
    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'frnd',
        ownerUid: String(user.uid),
        mode: 'requests',
        page: 1,
        items: [],
      });
    }
    return true;
  }

  const items = res.requests.slice(0, 30).map((r, idx) => ({
    num: idx + 1,
    userID: String(r.userID || ''),
    name: r.name || r.userID || 'Unknown User',
    socialContext: r.socialContext || '',
  }));

  const body = items.length
    ? items.slice(0, PAGE_SIZE).map((it) => {
        const mutual = it.socialContext ? ` · ${it.socialContext}` : '';
        return `${toSansBold(`${it.num}.`)} ${toSansBold(it.name)}${mutual}\n   UID: ${it.userID}`;
      })
    : [`No pending friend requests right now.`];

  if (items.length > PAGE_SIZE) {
    body.push(`…and ${items.length - PAGE_SIZE} more pending request(s).`);
  }

  const sent = await reply(
    buildCard({
      title: `📨 ${toSansBold('FRIEND REQUESTS')} (${items.length})`,
      body,
      footer: items.length
        ? `Reply: accept <#> · decline <#> · accept all · list · suggest`
        : `Reply: list · suggest · refresh`,
    })
  );

  if (sent?.messageID) {
    registerReply(sent.messageID, {
      commandName: 'frnd',
      ownerUid: String(user.uid),
      mode: 'requests',
      page: 1,
      items,
    });
  }
  return true;
}

async function showFriendList({ api, user, page = 1, targetUid = undefined, reply, registerReply }) {
  const res = await getFriendListSafe(api, targetUid);
  if (!res.ok) {
    const sent = await reply(`${SYMBOLS.cross} Could not load friend list: ${res.error}`);
    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'frnd',
        ownerUid: String(user.uid),
        mode: 'list',
        page: 1,
        targetUid,
        items: [],
      });
    }
    return true;
  }

  const all = res.friends.map((f, idx) => ({
    num: idx + 1,
    userID: String(f.userID || ''),
    name: f.name || f.userID || 'Unknown User',
    socialContext: f.socialContext || '',
  }));

  const totalPages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const safePage = Math.max(1, Math.min(totalPages, Math.floor(Number(page) || 1)));
  const start = (safePage - 1) * PAGE_SIZE;
  const slice = all.slice(start, start + PAGE_SIZE);

  const body = slice.length
    ? slice.map((it) => {
        const sub = it.socialContext ? ` · ${it.socialContext}` : '';
        return `${toSansBold(`${it.num}.`)} ${toSansBold(it.name)}${sub}\n   UID: ${it.userID}`;
      })
    : [`No friends found.`];

  const sent = await reply(
    buildCard({
      title: `👥 ${toSansBold('FRIEND LIST')} (${all.length})`,
      subtitle: `Page ${safePage}/${totalPages}${targetUid ? ` · UID ${targetUid}` : ''}`,
      body,
      footer: `Reply: next · prev · unfriend <#> · req · suggest`,
    })
  );

  if (sent?.messageID) {
    registerReply(sent.messageID, {
      commandName: 'frnd',
      ownerUid: String(user.uid),
      mode: 'list',
      page: safePage,
      targetUid,
      items: all,
    });
  }
  return true;
}

async function showSuggestions({ api, user, reply, registerReply }) {
  const res = await getFriendSuggestionsSafe(api, PAGE_SIZE);
  if (!res.ok) {
    const sent = await reply(`${SYMBOLS.cross} Could not load suggestions: ${res.error}`);
    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'frnd',
        ownerUid: String(user.uid),
        mode: 'suggest',
        page: 1,
        items: [],
      });
    }
    return true;
  }

  const items = res.suggestions.slice(0, PAGE_SIZE).map((s, idx) => ({
    num: idx + 1,
    userID: String(s.userID || ''),
    name: s.name || s.userID || 'Unknown User',
    socialContext: s.socialContext || '',
  }));

  const body = items.length
    ? items.map((it) => {
        const mutual = it.socialContext ? ` · ${it.socialContext}` : '';
        return `${toSansBold(`${it.num}.`)} ${toSansBold(it.name)}${mutual}\n   UID: ${it.userID}`;
      })
    : [`No friend suggestions available.`];

  const sent = await reply(
    buildCard({
      title: `✨ ${toSansBold('FRIEND SUGGESTIONS')} (${items.length})`,
      body,
      footer: `Reply: add <#> · req · list · refresh`,
    })
  );

  if (sent?.messageID) {
    registerReply(sent.messageID, {
      commandName: 'frnd',
      ownerUid: String(user.uid),
      mode: 'suggest',
      page: 1,
      items,
    });
  }
  return true;
}

async function handleFrndAction({
  api,
  event,
  args,
  user,
  displayPrefix,
  reply,
  registerReply,
  session = null,
}) {
  const p = displayPrefix || '';
  const sub = String(args[0] || (session?.mode === 'list' ? 'list' : 'req')).toLowerCase();
  const mode = session?.mode || 'requests';
  const page = Number(session?.page || 1);
  const targetUid = session?.targetUid;
  const sessionItems = Array.isArray(session?.items) ? session.items : [];

  const sendCard = async (text, nextItems = sessionItems, nextMode = mode, nextPage = page) => {
    const sent = await reply(text);
    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'frnd',
        ownerUid: String(user.uid),
        mode: nextMode,
        page: nextPage,
        targetUid,
        items: nextItems,
      });
    }
    return sent;
  };

  if (sub === 'help' || sub === 'cmds') {
    await sendCard(renderHelp(p));
    return true;
  }

  if (sub === 'refresh' || sub === 'reload') {
    if (mode === 'list') return showFriendList({ api, user, page, targetUid, reply, registerReply });
    if (mode === 'suggest') return showSuggestions({ api, user, reply, registerReply });
    return showRequests({ api, user, reply, registerReply });
  }

  if (sub === 'next' || sub === 'n') {
    return showFriendList({ api, user, page: page + 1, targetUid, reply, registerReply });
  }

  if (sub === 'prev' || sub === 'p' || sub === 'back') {
    return showFriendList({ api, user, page: Math.max(1, page - 1), targetUid, reply, registerReply });
  }

  if (['req', 'reqs', 'request', 'requests', 'pending'].includes(sub)) {
    return showRequests({ api, user, reply, registerReply });
  }

  if (['list', 'friends', 'all', 'page'].includes(sub)) {
    const second = String(args[1] || '').trim();
    if (UID_REGEX.test(second)) {
      return showFriendList({ api, user, page: 1, targetUid: second, reply, registerReply });
    }
    const nextPage = /^\d+$/.test(second) ? parseInt(second, 10) : 1;
    return showFriendList({ api, user, page: nextPage, targetUid: undefined, reply, registerReply });
  }

  if (['suggest', 'suggestions', 'pymk'].includes(sub)) {
    return showSuggestions({ api, user, reply, registerReply });
  }

  // Accept or decline friend request(s)
  if (['accept', 'approve', 'confirm', 'ok', 'decline', 'reject', 'deny', 'ignore'].includes(sub)) {
    const isAccept = ['accept', 'approve', 'confirm', 'ok'].includes(sub);
    const rawTarget = args.slice(1).join(' ').trim();
    if (!rawTarget) {
      await sendCard(
        `${SYMBOLS.warn} Usage: ${isAccept ? 'accept' : 'decline'} <# | uid${isAccept ? ' | name' : ''} | all>\nReply: req · list`
      );
      return true;
    }

    let targets = [];
    if (rawTarget.toLowerCase() === 'all') {
      if (mode === 'requests' && sessionItems.length > 0) {
        targets = sessionItems.slice(0, MAX_BATCH);
      } else {
        const fetched = await getFriendRequestsSafe(api);
        if (!fetched.ok) {
          await sendCard(`${SYMBOLS.cross} Could not load friend requests: ${fetched.error}\nReply: req`);
          return true;
        }
        targets = fetched.requests.slice(0, MAX_BATCH).map((r, idx) => ({
          num: idx + 1,
          userID: String(r.userID || ''),
          name: r.name || r.userID || 'Unknown User',
        }));
      }
      if (targets.length === 0) {
        await sendCard(`${SYMBOLS.info} No pending friend requests to ${isAccept ? 'accept' : 'decline'}.\nReply: req · list`);
        return true;
      }
    } else {
      let item = mode === 'requests' ? resolveUserTarget(rawTarget, sessionItems) : null;
      if (!item && /^\d{1,3}$/.test(rawTarget)) {
        const fetched = await getFriendRequestsSafe(api);
        if (fetched.ok) {
          const idx = parseInt(rawTarget, 10) - 1;
          const r = fetched.requests[idx];
          if (r) item = { num: idx + 1, userID: String(r.userID || ''), name: r.name || r.userID };
        }
      }
      if (!item) {
        if (UID_REGEX.test(rawTarget)) {
          item = { num: null, userID: rawTarget, name: rawTarget };
        } else if (isAccept) {
          item = { num: null, userID: rawTarget, name: rawTarget, isNameLookup: true };
        }
      }
      if (!item) {
        await sendCard(
          `${SYMBOLS.warn} Could not find friend request "${rawTarget}".\nReply: req (check numbers)`
        );
        return true;
      }
      targets = [item];
    }

    const lines = [];
    const doneIds = new Set();
    let okCount = 0;
    for (const target of targets) {
      const res = isAccept
        ? await acceptFriendRequestSafe(api, target.userID)
        : await declineFriendRequestSafe(api, target.userID);
      if (res.ok) {
        okCount += 1;
        doneIds.add(String(target.userID));
        lines.push(`${SYMBOLS.check} ${isAccept ? toSansBold('ACCEPTED') : toSansBold('DECLINED')} ${target.name}${target.isNameLookup ? '' : ` (${target.userID})`}`);
      } else {
        lines.push(`${SYMBOLS.cross} ${target.name}: ${res.error}`);
      }
    }

    const remaining = mode === 'requests'
      ? sessionItems.filter((it) => !doneIds.has(String(it.userID)))
      : sessionItems;
    react(api, okCount > 0 ? SYMBOLS.check : SYMBOLS.cross, event.messageID);
    await sendCard(
      buildCard({
        title: `${isAccept ? '✔' : '✖'} ${toSansBold(isAccept ? 'FRIEND REQUEST ACCEPTED' : 'FRIEND REQUEST DECLINED')}`,
        body: lines,
        footer: `Reply: req · list · suggest · refresh`,
      }),
      remaining
    );
    return true;
  }

  // Send friend request
  if (['add', 'send'].includes(sub)) {
    const rawTarget = String(args[1] || '').trim();
    const item = resolveUserTarget(rawTarget, mode === 'suggest' ? sessionItems : []);
    const uid = item?.userID || (UID_REGEX.test(rawTarget) ? rawTarget : '');
    if (!UID_REGEX.test(uid)) {
      await sendCard(`${SYMBOLS.warn} Usage: add <# | uid>\nReply: suggest · list`);
      return true;
    }
    const res = await sendFriendRequestSafe(api, uid);
    if (!res.ok) {
      react(api, SYMBOLS.cross, event.messageID);
      await sendCard(`${SYMBOLS.cross} Could not send request to ${item?.name || uid}: ${res.error}\nReply: suggest · list`);
      return true;
    }
    react(api, SYMBOLS.check, event.messageID);
    await sendCard(
      `${SYMBOLS.check} ${toSansBold('REQUEST SENT')} to ${item?.name || uid} (${uid})\nReply: suggest · req · list`
    );
    return true;
  }

  // Unfriend
  if (['unfriend', 'remove', 'rm', 'del', 'delete'].includes(sub)) {
    const rawTarget = String(args[1] || '').trim();
    let item = mode === 'list' ? resolveUserTarget(rawTarget, sessionItems) : null;
    if (!item && /^\d{1,3}$/.test(rawTarget)) {
      const fetched = await getFriendListSafe(api);
      if (fetched.ok) {
        const idx = parseInt(rawTarget, 10) - 1;
        const f = fetched.friends[idx];
        if (f) item = { num: idx + 1, userID: String(f.userID || ''), name: f.name || f.userID };
      }
    }
    const uid = item?.userID || (UID_REGEX.test(rawTarget) ? rawTarget : '');
    if (!UID_REGEX.test(uid)) {
      await sendCard(`${SYMBOLS.warn} Usage: unfriend <# | uid>\nReply: list (check numbers) · req`);
      return true;
    }
    const res = await unfriendSafe(api, uid);
    if (!res.ok) {
      react(api, SYMBOLS.cross, event.messageID);
      await sendCard(`${SYMBOLS.cross} Could not unfriend ${item?.name || uid}: ${res.error}\nReply: list · refresh`);
      return true;
    }
    const remaining = mode === 'list'
      ? sessionItems.filter((it) => String(it.userID) !== uid)
      : sessionItems;
    react(api, SYMBOLS.check, event.messageID);
    await sendCard(
      `${SYMBOLS.check} ${toSansBold('UNFRIENDED')} ${item?.name || uid} (${uid})\nReply: list · req · suggest`,
      remaining
    );
    return true;
  }

  await sendCard(renderHelp(p));
  return true;
}

export default {
  meta: {
    name: 'frnd',
    aliases: ['friend', 'friends', 'friendreq'],
    usage: 'frnd [req|list|suggest|accept|decline|add|unfriend] [# | uid | name | all]',
    role: 2,
    category: 'Admin',
    cooldown: 3,
    description: 'Bot Admin tool to list friend requests, browse the friend list, view suggestions, accept/decline, add, or unfriend.',
  },
  async execute(ctx) {
    return handleFrndAction(ctx);
  },
  async onReply({ api, event, body, session, user, displayPrefix, reply, registerReply }) {
    if (String(user.uid) !== String(session?.ownerUid || '')) return false;
    const clean = String(body || '').trim();
    if (!clean) return false;
    const tokens = clean.split(/\s+/).filter(Boolean);
    const first = tokens[0].toLowerCase();
    const valid = new Set([
      'req', 'reqs', 'request', 'requests', 'pending',
      'list', 'friends', 'all', 'page', 'next', 'n', 'prev', 'p', 'back',
      'suggest', 'suggestions', 'pymk',
      'accept', 'approve', 'confirm', 'ok',
      'decline', 'reject', 'deny', 'ignore',
      'add', 'send',
      'unfriend', 'remove', 'rm', 'del', 'delete',
      'refresh', 'reload', 'help', 'cmds',
    ]);
    if (!valid.has(first)) return false;
    return handleFrndAction({
      api,
      event,
      args: tokens,
      user,
      displayPrefix,
      reply,
      registerReply,
      session,
    });
  },
};
