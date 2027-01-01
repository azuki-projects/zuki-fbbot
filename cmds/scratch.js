import { saveUser } from '../utils/db.js';
import { formatMoney } from '../utils/economy.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'scratch', aliases: ['lotto'], usage: 'scratch', role: 0, category: 'Games', cooldown: 30, description: 'Scratch a free card for a small coin prize.' },
  async execute({ user, reply }) {
    const prizes = [0, 25, 50, 100, 150, 300, 750];
    const amt = prizes[Math.floor(Math.random() * prizes.length)];
    if (amt > 0) await saveUser(user.uid, { wallet: (user.wallet || 0) + amt, totalEarned: (user.totalEarned || 0) + amt });
    return reply(buildCard({ title: `🎫 ${toSansBold('SCRATCH CARD')}`, body: [amt > 0 ? `You won ${toSansBold(formatMoney(amt))}!` : 'Better luck next scratch!'] }));
  },
};
