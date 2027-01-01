import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'bmi',
    aliases: ['bodymass'],
    usage: 'bmi <weightKg> <heightCm>',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Calculate Body Mass Index from weight (kg) and height (cm).',
  },
  async execute({ args, displayPrefix, reply }) {
    const kg = Number(args[0]);
    const cm = Number(args[1]);
    if (!Number.isFinite(kg) || !Number.isFinite(cm) || kg <= 0 || cm <= 0) {
      return reply(`Usage: ${displayPrefix}bmi <weightKg> <heightCm>`);
    }
    const m = cm / 100;
    const bmi = kg / (m * m);
    let cat = 'Normal weight';
    if (bmi < 18.5) cat = 'Underweight';
    else if (bmi >= 30) cat = 'Obese';
    else if (bmi >= 25) cat = 'Overweight';
    return reply(buildCard({ title: `⚖ ${toSansBold('BMI CALCULATOR')}`, body: [`BMI: ${toSansBold(bmi.toFixed(1))}`, `Category: ${cat}`] }));
  },
};
