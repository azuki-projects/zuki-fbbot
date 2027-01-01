import { roleLabel } from '../utils/messenger.js';
import { ARROWS, buildCard, SYMBOLS, treeList } from '../utils/symbols.js';
import { toMono, toSansBold, toSmallCaps } from '../utils/fonts.js';

function getCategories(commands) {
  const map = new Map();
  for (const cmd of commands) {
    if (!map.has(cmd.category)) map.set(cmd.category, []);
    map.get(cmd.category).push(cmd);
  }
  return [...map.entries()];
}

function renderOverview(commands, p, userRole) {
  const cats = getCategories(commands);
  const body = [];
  cats.forEach(([category, list], idx) => {
    const preview = list.slice(0, 8).map((c) => `${p}${c.name}`).join(` ${SYMBOLS.smallDot} `);
    const more = list.length > 8 ? ` (+${list.length - 8} more)` : '';
    body.push(`${idx + 1}. ${SYMBOLS.diamond} ${toSansBold(category)} (${list.length})`);
    body.push(`   ${preview}${more}`);
  });

  return buildCard({
    title: `${SYMBOLS.book} ${toSansBold('COMMAND MENU')} (${commands.length})`,
    subtitle: `${toSmallCaps('prefix')}: ${p ? toMono(p) : toSmallCaps('no-prefix')} ${SYMBOLS.smallDot} ${toSmallCaps('role')}: ${roleLabel(userRole)}`,
    body,
    footer: `Reply: 1-${cats.length} (category) ${SYMBOLS.smallDot} all (pages) ${SYMBOLS.smallDot} <cmd> (details)`,
  });
}

function renderCategory(categoryName, list, p, page = 1) {
  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const slice = list.slice((safePage - 1) * pageSize, safePage * pageSize);

  const body = treeList(
    slice.map(
      (c) =>
        `${toSansBold(p + c.name)} ${ARROWS.rightThin} ${c.description}\n   ${SYMBOLS.info} ${p}${c.usage} ${SYMBOLS.smallDot} ${c.cooldown}s ${SYMBOLS.smallDot} ${roleLabel(c.role)}`
    )
  );
  return {
    page: safePage,
    totalPages,
    text: buildCard({
      title: `${SYMBOLS.diamond} ${toSansBold(categoryName.toUpperCase())} (${list.length})`,
      subtitle: totalPages > 1 ? `${toSmallCaps('page')} ${safePage}/${totalPages}` : '',
      body,
      footer: totalPages > 1
        ? `Reply: next ${SYMBOLS.smallDot} prev ${SYMBOLS.smallDot} <cmd> ${SYMBOLS.smallDot} menu`
        : `Reply: <command> (inspect) ${SYMBOLS.smallDot} menu (back)`,
    }),
  };
}

function renderDetail(target, p, userRole) {
  const m = target.meta;
  const body = treeList([
    `${toSmallCaps('desc')}: ${m.description}`,
    `${toSmallCaps('category')}: ${m.category}`,
    `${toSmallCaps('usage')}: ${p}${m.usage}`,
    `${toSmallCaps('aliases')}: ${m.aliases.length ? m.aliases.join(', ') : 'None'}`,
    `${toSmallCaps('role')}: ${roleLabel(m.role)} (Lv.${m.role})`,
    `${toSmallCaps('cooldown')}: ${SYMBOLS.cooldown} ${m.cooldown}s`,
    `${toSmallCaps('file')}: cmds/${target.file}`,
    `${toSmallCaps('access')}: ${userRole >= m.role ? `${SYMBOLS.check} Allowed` : `${SYMBOLS.cross} Restricted`}`,
  ]);
  return buildCard({
    title: `${SYMBOLS.spark} ${toSansBold(m.name.toUpperCase())}`,
    body,
    footer: `Reply: menu (back) ${SYMBOLS.smallDot} <other command>`,
  });
}

function renderPage(commands, page, p) {
  const pageSize = 8;
  const totalPages = Math.max(1, Math.ceil(commands.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const slice = commands.slice((safePage - 1) * pageSize, safePage * pageSize);

  const body = slice.map(
    (c) => `${ARROWS.rightBold} ${toSansBold(p + c.name)} (${c.category}, ${c.cooldown}s)\n   ${c.description}`
  );
  return {
    page: safePage,
    totalPages,
    text: buildCard({
      title: `${SYMBOLS.book} ${toSansBold('ALL COMMANDS')}`,
      subtitle: `${toSmallCaps('page')} ${safePage}/${totalPages} ${SYMBOLS.smallDot} ${commands.length} total`,
      body,
      footer: `Reply: next ${SYMBOLS.smallDot} prev ${SYMBOLS.smallDot} menu ${SYMBOLS.smallDot} <cmd>`,
    }),
  };
}

export default {
  meta: {
    name: 'help',
    aliases: ['menu', 'cmds', 'commands'],
    usage: 'help [command | category | search <keyword> | page]',
    role: 0,
    category: 'General',
    cooldown: 2,
    description: 'Styled command browser with live reply navigation for categories, pages, and metadata.',
  },
  async execute({ args, commands, getCommand, displayPrefix, userRole, reply, registerReply }) {
    const p = displayPrefix || '';
    const sub = (args[0] || '').toLowerCase();

    let text = '';
    let session = { commandName: 'help', mode: 'menu', page: 1 };

    if (sub === 'search') {
      const query = args.slice(1).join(' ').toLowerCase().trim();
      if (!query) return reply(`Usage: ${p}help search <keyword>`);
      const matches = commands.filter(
        (c) =>
          c.name.includes(query) ||
          c.category.toLowerCase().includes(query) ||
          c.description.toLowerCase().includes(query) ||
          c.aliases.some((a) => a.includes(query))
      );
      if (matches.length === 0) return reply(`${SYMBOLS.cross} No commands found matching "${query}".`);
      text = buildCard({
        title: `${SYMBOLS.spark} ${toSansBold('SEARCH')}: ${query}`,
        body: matches.slice(0, 12).map((c) => `${ARROWS.rightThin} ${toSansBold(p + c.name)} [${c.category}] — ${c.description}`),
        footer: `Reply: <cmd> (details) ${SYMBOLS.smallDot} menu`,
      });
    } else if (sub === 'all' || /^\d+$/.test(sub)) {
      const pageNum = /^\d+$/.test(sub) ? parseInt(sub, 10) : 1;
      const result = renderPage(commands, pageNum, p);
      text = result.text;
      session = { commandName: 'help', mode: 'page', page: result.page, totalPages: result.totalPages };
    } else if (sub) {
      const target = getCommand(sub);
      if (target) {
        text = renderDetail(target, p, userRole);
      } else {
        const byCat = commands.filter((c) => c.category.toLowerCase() === sub);
        if (byCat.length > 0) {
          const catPage = /^\d+$/.test(args[1] || '') ? parseInt(args[1], 10) : 1;
          const catRes = renderCategory(byCat[0].category, byCat, p, catPage);
          text = catRes.text;
          session = { commandName: 'help', mode: 'category', category: byCat[0].category, page: catRes.page, totalPages: catRes.totalPages };
        } else {
          return reply(`${SYMBOLS.cross} No command or category matched "${sub}". Try ${p}help search ${sub}`);
        }
      }
    } else {
      text = renderOverview(commands, p, userRole);
    }

    const sent = await reply(text);
    if (sent?.messageID) registerReply(sent.messageID, session);
  },
  async onReply({ body, session, commands, getCommand, displayPrefix, userRole, reply, registerReply }) {
    const p = displayPrefix || '';
    const input = body.trim().toLowerCase();
    const cats = getCategories(commands);

    let text = null;
    let nextSession = { commandName: 'help', mode: 'menu', page: session.page || 1 };

    if (input === 'menu' || input === 'back' || input === 'home') {
      text = renderOverview(commands, p, userRole);
    } else if (input === 'all' || input === 'pages') {
      const res = renderPage(commands, 1, p);
      text = res.text;
      nextSession = { commandName: 'help', mode: 'page', page: res.page, totalPages: res.totalPages };
    } else if ((input === 'next' || input === 'prev') && session.mode === 'page') {
      const delta = input === 'next' ? 1 : -1;
      const total = session.totalPages || 1;
      const next = ((session.page || 1) - 1 + delta + total) % total + 1;
      const res = renderPage(commands, next, p);
      text = res.text;
      nextSession = { commandName: 'help', mode: 'page', page: res.page, totalPages: res.totalPages };
    } else if ((input === 'next' || input === 'prev') && session.mode === 'category' && session.category) {
      const list = commands.filter((c) => c.category === session.category);
      const delta = input === 'next' ? 1 : -1;
      const total = session.totalPages || 1;
      const next = ((session.page || 1) - 1 + delta + total) % total + 1;
      const catRes = renderCategory(session.category, list, p, next);
      text = catRes.text;
      nextSession = { commandName: 'help', mode: 'category', category: session.category, page: catRes.page, totalPages: catRes.totalPages };
    } else if (/^\d+$/.test(input)) {
      const idx = parseInt(input, 10) - 1;
      if (cats[idx]) {
        const catRes = renderCategory(cats[idx][0], cats[idx][1], p, 1);
        text = catRes.text;
        nextSession = { commandName: 'help', mode: 'category', category: cats[idx][0], page: catRes.page, totalPages: catRes.totalPages };
      }
    } else {
      const target = getCommand(input);
      if (target) {
        text = renderDetail(target, p, userRole);
      } else {
        const byCat = commands.find((c) => c.category.toLowerCase() === input);
        if (byCat) {
          const list = commands.filter((c) => c.category === byCat.category);
          const catRes = renderCategory(byCat.category, list, p, 1);
          text = catRes.text;
          nextSession = { commandName: 'help', mode: 'category', category: byCat.category, page: catRes.page, totalPages: catRes.totalPages };
        }
      }
    }

    if (!text) return false;
    const sent = await reply(text);
    if (sent?.messageID) registerReply(sent.messageID, nextSession);
    return true;
  },
};
