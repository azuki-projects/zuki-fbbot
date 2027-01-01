import { userTodos } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'todo', aliases: ['tasks'], usage: 'todo <add|list|done|clear> [value]', role: 0, category: 'Lifestyle', cooldown: 1, description: 'Manage your quick personal to-do list.' },
  async execute({ args, user, reply }) {
    const uid = String(user.uid);
    const list = userTodos.get(uid) || [];
    const sub = (args[0] || 'list').toLowerCase();
    if (sub === 'add') {
      const task = args.slice(1).join(' ').trim().slice(0, 120);
      if (!task) return reply('Provide a task to add.');
      if (list.length >= 20) return reply('Max 20 todos reached.');
      list.push(task);
      userTodos.set(uid, list);
      return reply(`${SYMBOLS.check} Added: ${task}`);
    }
    if (sub === 'done' || sub === 'del') {
      const idx = parseInt(args[1], 10) - 1;
      if (!list[idx]) return reply('Invalid task number.');
      const [removed] = list.splice(idx, 1);
      userTodos.set(uid, list);
      return reply(`${SYMBOLS.check} Completed: ${removed}`);
    }
    if (sub === 'clear') {
      userTodos.delete(uid);
      return reply(`${SYMBOLS.check} Cleared your to-do list.`);
    }
    if (list.length === 0) return reply('Your to-do list is empty. Use todo add <task>.');
    return reply(buildCard({ title: `✅ ${toSansBold('YOUR TODOS')}`, body: list.map((t, i) => `${i + 1}. ${t}`) }));
  },
};
