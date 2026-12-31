import { roleLabel } from '../utils/messenger.js';

export default {
  meta: {
    name: 'help',
    aliases: ['menu', 'cmds', 'commands'],
    usage: 'help [command | category | search <keyword> | page]',
    role: 0,
    category: 'General',
    cooldown: 2,
    description: 'Advanced command browser with category filters, search, pagination, and full metadata inspection.',
  },
  async execute({ args, commands, getCommand, displayPrefix, userRole, reply }) {
    const p = displayPrefix || '';
    const sub = (args[0] || '').toLowerCase();

    // Detailed command inspection
    if (sub && sub !== 'all' && sub !== 'search' && sub !== 'category' && !/^\d+$/.test(sub)) {
      const target = getCommand(sub);
      if (target) {
        const m = target.meta;
        const lines = [
          `COMMAND DETAIL · ${m.name.toUpperCase()}`,
          `────────────────────`,
          `Description: ${m.description}`,
          `Category: ${m.category}`,
          `Usage: ${p}${m.usage}`,
          `Aliases: ${m.aliases.length ? m.aliases.join(', ') : 'None'}`,
          `Role Required: ${roleLabel(m.role)} (Level ${m.role})`,
          `Cooldown: ${m.cooldown}s`,
          `Source File: cmds/${target.file}`,
          `────────────────────`,
          `Your Role: ${roleLabel(userRole)} (${userRole >= m.role ? 'Allowed' : 'Restricted'})`,
        ];
        return reply(lines.join('\n'));
      }

      // Check if user passed a category name
      const byCat = commands.filter((c) => c.category.toLowerCase() === sub);
      if (byCat.length > 0) {
        const lines = [
          `${byCat[0].category.toUpperCase()} COMMANDS (${byCat.length})`,
          `────────────────────`,
          ...byCat.map(
            (c) => `• ${p}${c.name} — ${c.description}\n  Usage: ${p}${c.usage} · ${c.cooldown}s · ${roleLabel(c.role)}`
          ),
          `────────────────────`,
          `Tip: Type ${p}help <command> for full details.`,
        ];
        return reply(lines.join('\n'));
      }

      return reply(`No command or category matched "${sub}". Try ${p}help search ${sub}`);
    }

    // Keyword search across command name, category, aliases, description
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
      if (matches.length === 0) return reply(`No commands found matching "${query}".`);
      const lines = [
        `SEARCH RESULTS FOR "${query}" (${matches.length})`,
        `────────────────────`,
        ...matches.slice(0, 12).map((c) => `• ${p}${c.name} [${c.category}] — ${c.description}`),
      ];
      return reply(lines.join('\n'));
    }

    // Compact paginated view for "help all" or "help <page>"
    if (sub === 'all' || /^\d+$/.test(sub)) {
      const page = /^\d+$/.test(sub) ? Math.max(1, parseInt(sub, 10)) : 1;
      const pageSize = 10;
      const totalPages = Math.max(1, Math.ceil(commands.length / pageSize));
      const safePage = Math.min(page, totalPages);
      const slice = commands.slice((safePage - 1) * pageSize, safePage * pageSize);

      const lines = [
        `ALL COMMANDS · PAGE ${safePage}/${totalPages}`,
        `────────────────────`,
        ...slice.map((c) => `${p}${c.name} (${c.category}, ${c.cooldown}s, R${c.role})\n  ${c.description}`),
        `────────────────────`,
        `Next: ${p}help ${safePage < totalPages ? safePage + 1 : 1} · Detail: ${p}help <cmd>`,
      ];
      return reply(lines.join('\n'));
    }

    // Default grouped overview
    const groups = new Map();
    for (const cmd of commands) {
      if (!groups.has(cmd.category)) groups.set(cmd.category, []);
      groups.get(cmd.category).push(cmd);
    }

    const lines = [
      `COMMAND MENU (${commands.length} Total)`,
      `Prefix: ${p ? `"${p}"` : 'No-Prefix Mode'} · Your Role: ${roleLabel(userRole)}`,
      `────────────────────`,
    ];

    for (const [category, list] of groups.entries()) {
      lines.push(`${category} (${list.length})`);
      lines.push(list.map((c) => `${p}${c.name}`).join(' · '));
      lines.push('');
    }

    lines.push(`────────────────────`);
    lines.push(`Inspect: ${p}help <command>`);
    lines.push(`Category: ${p}help <category>`);
    lines.push(`Search: ${p}help search <keyword>`);
    lines.push(`Pages: ${p}help 1`);

    return reply(lines.join('\n'));
  },
};
