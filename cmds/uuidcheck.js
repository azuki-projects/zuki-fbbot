import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'uuidcheck', aliases: ['isuuid'], usage: 'uuidcheck <uuid>', role: 0, category: 'Dev', cooldown: 2, description: 'Validate UUID format and detect its version.' },
  async execute({ args, displayPrefix, reply }) {
    const id = (args[0] || '').trim();
    if (!id) return reply(`Usage: ${displayPrefix}uuidcheck <uuid>`);
    const m = id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-([1-8])[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    return reply(buildCard({ title: `${m ? SYMBOLS.check : SYMBOLS.cross} ${toSansBold('UUID CHECK')}`, body: [m ? `Valid UUID (version ${m[1]}).` : 'Not a valid UUID.'] }));
  },
};
