import crypto from 'node:crypto';
import { toBold, toDoubleStruck, toItalic, toMono, toSansBold, toSmallCaps } from './fonts.js';
import { formatMoney, addXp } from './economy.js';
import { saveUser } from './db.js';
import { resolveTargetUid, getStrictUserName } from './users.js';
import { buildCard, ARROWS, SYMBOLS } from './symbols.js';

export const MORSE_MAP = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..',
  0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-',
  5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', '!': '-.-.--', '/': '-..-.',
  '-': '-....-', '(': '-.--.', ')': '-.--.-', ' ': '/',
};

export const REVERSE_MORSE_MAP = Object.fromEntries(
  Object.entries(MORSE_MAP).map(([k, v]) => [v, k])
);

const LEET_MAP = { a: '4', e: '3', g: '6', i: '1', o: '0', s: '5', t: '7', b: '8', z: '2' };

export const TEXT_TRANSFORMS = {
  bold: (s) => toBold(s),
  italic: (s) => toItalic(s),
  sansbold: (s) => toSansBold(s),
  mono: (s) => toMono(s),
  smallcaps: (s) => toSmallCaps(s),
  double: (s) => toDoubleStruck(s),
  uppercase: (s) => s.toUpperCase(),
  lowercase: (s) => s.toLowerCase(),
  titlecase: (s) =>
    s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()),
  mock: (s) => {
    let idx = 0;
    return [...s]
      .map((ch) => {
        if (!/[a-z]/i.test(ch)) return ch;
        idx += 1;
        return idx % 2 === 0 ? ch.toUpperCase() : ch.toLowerCase();
      })
      .join('');
  },
  reverse: (s) => [...s].reverse().join(''),
  revwords: (s) => s.split(/\s+/).reverse().join(' '),
  clap: (s) => s.split(/\s+/).filter(Boolean).join(' 👏 '),
  vaporwave: (s) =>
    [...s]
      .map((ch) => {
        const code = ch.charCodeAt(0);
        if (code === 32) return '  ';
        if (code >= 33 && code <= 126) return String.fromCharCode(code + 0xfee0);
        return ch;
      })
      .join(''),
  zalgo: (s) => {
    const marks = ['\u0300', '\u0301', '\u0302', '\u0303', '\u0308', '\u0316', '\u0317', '\u0323', '\u0324', '\u0336'];
    return [...s.slice(0, 120)]
      .map((ch) => {
        if (/\s/.test(ch)) return ch;
        const count = 2 + (Math.random() > 0.5 ? 1 : 0);
        let out = ch;
        for (let i = 0; i < count; i += 1) {
          out += marks[Math.floor(Math.random() * marks.length)];
        }
        return out;
      })
      .join('');
  },
  leet: (s) => [...s].map((ch) => LEET_MAP[ch.toLowerCase()] || ch).join(''),
  morse: (s) =>
    [...s.toUpperCase()]
      .map((ch) => MORSE_MAP[ch] || '')
      .filter(Boolean)
      .join(' '),
  unmorse: (s) =>
    s
      .trim()
      .split(/\s+/)
      .map((code) => (code === '/' ? ' ' : REVERSE_MORSE_MAP[code] || ''))
      .join(''),
  rot13: (s) => caesarShift(s, 13),
  base64enc: (s) => Buffer.from(s, 'utf8').toString('base64'),
  base64dec: (s) => {
    const clean = s.replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/=_-]+$/.test(clean)) throw new Error('Invalid Base64 string.');
    return Buffer.from(clean, 'base64').toString('utf8');
  },
  binary: (s) =>
    [...Buffer.from(s, 'utf8')]
      .map((b) => b.toString(2).padStart(8, '0'))
      .join(' '),
  unbinary: (s) => {
    const parts = s.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0 || parts.some((p) => !/^[01]{1,8}$/.test(p))) {
      throw new Error('Provide space-separated 8-bit binary groups (e.g. 01001000 01101001).');
    }
    return Buffer.from(parts.map((p) => parseInt(p, 2))).toString('utf8');
  },
  hexenc: (s) =>
    [...Buffer.from(s, 'utf8')]
      .map((b) => b.toString(16).padStart(2, '0'))
      .join(' '),
  slugify: (s) =>
    s
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, ''),
  camelcase: (s) => {
    const words = s.match(/[a-zA-Z0-9]+/g) || [];
    return words
      .map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase()))
      .join('');
  },
  snakecase: (s) => (s.match(/[a-zA-Z0-9]+/g) || []).map((w) => w.toLowerCase()).join('_'),
  kebabcase: (s) => (s.match(/[a-zA-Z0-9]+/g) || []).map((w) => w.toLowerCase()).join('-'),
  pascalcase: (s) =>
    (s.match(/[a-zA-Z0-9]+/g) || []).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(''),
  urlenc: (s) => encodeURIComponent(s),
  urldec: (s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      throw new Error('Invalid URL-encoded string.');
    }
  },
  htmlenc: (s) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;'),
};

export function caesarShift(text, shift = 3) {
  const n = ((Number(shift) || 0) % 26 + 26) % 26;
  return [...String(text || '')]
    .map((ch) => {
      const code = ch.charCodeAt(0);
      if (code >= 65 && code <= 90) return String.fromCharCode(((code - 65 + n) % 26) + 65);
      if (code >= 97 && code <= 122) return String.fromCharCode(((code - 97 + n) % 26) + 97);
      return ch;
    })
    .join('');
}

/**
 * Safe recursive-descent math expression evaluator (supports +, -, *, /, %, ^, parentheses).
 * Never uses eval() or new Function().
 */
export function safeEvaluateMath(rawExpr) {
  const expr = String(rawExpr || '').replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/');
  if (!expr || expr.length > 160) throw new Error('Expression is empty or too long.');
  if (!/^[0-9+\-*/%^().]+$/.test(expr)) {
    throw new Error('Only numbers and + - * / % ^ ( ) are allowed.');
  }

  let pos = 0;

  function peek() {
    return expr[pos];
  }

  function parseNumber() {
    const start = pos;
    let dots = 0;
    while (pos < expr.length && (/[0-9.]/.test(expr[pos]))) {
      if (expr[pos] === '.') dots += 1;
      if (dots > 1) throw new Error('Invalid number format.');
      pos += 1;
    }
    if (pos === start) throw new Error(`Unexpected token at position ${pos + 1}.`);
    const val = parseFloat(expr.slice(start, pos));
    if (!Number.isFinite(val)) throw new Error('Invalid number.');
    return val;
  }

  function parseFactor() {
    if (peek() === '+') {
      pos += 1;
      return parseFactor();
    }
    if (peek() === '-') {
      pos += 1;
      return -parseFactor();
    }
    if (peek() === '(') {
      pos += 1;
      const val = parseExpr();
      if (peek() !== ')') throw new Error('Unmatched parenthesis.');
      pos += 1;
      return val;
    }
    return parseNumber();
  }

  function parsePower() {
    let base = parseFactor();
    if (peek() === '^') {
      pos += 1;
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseTerm() {
    let left = parsePower();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = expr[pos];
      pos += 1;
      const right = parsePower();
      if ((op === '/' || op === '%') && right === 0) throw new Error('Division by zero.');
      if (op === '*') left *= right;
      else if (op === '/') left /= right;
      else left %= right;
    }
    return left;
  }

  function parseExpr() {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = expr[pos];
      pos += 1;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  const result = parseExpr();
  if (pos !== expr.length) throw new Error('Unexpected trailing characters.');
  if (!Number.isFinite(result)) throw new Error('Result is out of range.');
  return result;
}

export function formatNum(n, digits = 6) {
  const val = Number(n);
  if (!Number.isFinite(val)) return 'N/A';
  if (Number.isInteger(val)) return val.toLocaleString('en-US');
  return Number(val.toFixed(digits)).toString();
}

export function convertLinearUnit(value, fromUnit, toUnit, table) {
  const fromKey = String(fromUnit || '').toLowerCase();
  const toKey = String(toUnit || '').toLowerCase();
  const fromFactor = table[fromKey];
  const toFactor = table[toKey];
  if (!fromFactor || !toFactor) {
    throw new Error(`Unsupported unit. Available: ${Object.keys(table).join(', ')}`);
  }
  return (value * fromFactor) / toFactor;
}

export function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

export function deterministicPercent(seedText) {
  const digest = crypto.createHash('sha256').update(String(seedText || '')).digest();
  return digest[0] % 101;
}

export function parseNumberList(args) {
  return args
    .join(' ')
    .split(/[\s,;]+/)
    .map((s) => Number(s))
    .filter((n) => Number.isFinite(n));
}

export function gcdTwo(a, b) {
  let x = Math.abs(Math.floor(a));
  let y = Math.abs(Math.floor(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

export function lcmTwo(a, b) {
  const x = Math.abs(Math.floor(a));
  const y = Math.abs(Math.floor(b));
  if (x === 0 || y === 0) return 0;
  return (x / gcdTwo(x, y)) * y;
}

export function isPrimeNumber(n) {
  const num = Math.floor(Number(n));
  if (!Number.isFinite(num) || num < 2) return false;
  if (num === 2 || num === 3) return true;
  if (num % 2 === 0 || num % 3 === 0) return false;
  for (let i = 5; i * i <= num; i += 6) {
    if (num % i === 0 || num % (i + 2) === 0) return false;
  }
  return true;
}

export function getDivisors(n) {
  const num = Math.abs(Math.floor(Number(n)));
  if (!Number.isFinite(num) || num === 0 || num > 1e9) return [];
  const low = [];
  const high = [];
  for (let i = 1; i * i <= num; i += 1) {
    if (num % i === 0) {
      low.push(i);
      if (i !== num / i) high.push(num / i);
    }
  }
  return [...low, ...high.reverse()];
}

export function toRomanNumeral(num) {
  const n = Math.floor(Number(num));
  if (!Number.isFinite(n) || n < 1 || n > 3999) {
    throw new Error('Enter a whole number between 1 and 3999.');
  }
  const map = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
    [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
    [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ];
  let rem = n;
  let out = '';
  for (const [val, sym] of map) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

export function fromRomanNumeral(raw) {
  const s = String(raw || '').toUpperCase().trim();
  if (!/^[IVXLCDM]+$/.test(s)) throw new Error('Enter valid Roman numerals (I, V, X, L, C, D, M).');
  const map = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let i = 0; i < s.length; i += 1) {
    const curr = map[s[i]];
    const next = map[s[i + 1]] || 0;
    total += curr < next ? -curr : curr;
  }
  if (total < 1 || total > 3999 || toRomanNumeral(total) !== s) {
    throw new Error('Invalid Roman numeral sequence.');
  }
  return total;
}

export function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function hslToRgb(h, s, l) {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = Math.min(Math.max(s, 0), 100) / 100;
  const ln = Math.min(Math.max(l, 0), 100) / 100;
  if (sn === 0) {
    const v = Math.round(ln * 255);
    return { r: v, g: v, b: v };
  }
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const hue2rgb = (t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return {
    r: Math.round(hue2rgb(hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(hn) * 255),
    b: Math.round(hue2rgb(hn - 1 / 3) * 255),
  };
}

export async function resolveActorAndTarget({ api, event, args, user }) {
  const actorName = await getStrictUserName(api, user.uid, { mentionName: user?.name });
  const mentionEntries = Object.entries(event?.mentions || {});
  const targetUid = resolveTargetUid({ event, args, fallbackToSender: false });
  let targetName = '';
  if (targetUid) {
    const mentionName = mentionEntries.find(([id]) => String(id) === String(targetUid))?.[1];
    targetName = await getStrictUserName(api, targetUid, { mentionName });
  } else {
    const raw = args.join(' ').replace(/^@/, '').trim();
    if (raw) targetName = raw.slice(0, 40);
  }
  return { actorName, targetName, targetUid };
}

export async function runSocialAction({ api, event, args, user, reply, title, emoji, templates, selfTemplates }) {
  const { actorName, targetName, targetUid } = await resolveActorAndTarget({ api, event, args, user });
  const isSelf = !targetName || (targetUid && String(targetUid) === String(user.uid));
  const line = isSelf
    ? pickRandom(selfTemplates || [`${actorName} ${title.toLowerCase()}s themselves!`]).replaceAll('{actor}', actorName)
    : pickRandom(templates).replaceAll('{actor}', actorName).replaceAll('{target}', targetName);
  return reply(
    buildCard({
      title: `${emoji} ${toSansBold(title.toUpperCase())}`,
      body: [line],
    })
  );
}

export async function runGatherCommand({ user, reply, title, emoji, lootTable, minGain, maxGain, xpGain = 15, missChance = 0.08 }) {
  if (Math.random() < missChance) {
    return reply(
      buildCard({
        title: `${emoji} ${toSansBold(title.toUpperCase())}`,
        body: [`Nothing turned up this time. Try again in a bit!`],
      })
    );
  }
  const loot = pickRandom(lootTable);
  const baseGain = Math.floor(minGain + Math.random() * (maxGain - minGain + 1));
  const finalGain = Math.max(10, Math.round(baseGain * (loot.mult || 1)));
  const xpRes = addXp(user, xpGain);
  const nextWallet = (user.wallet || 0) + finalGain + (xpRes.bonus || 0);
  await saveUser(user.uid, {
    wallet: nextWallet,
    xp: xpRes.xp,
    level: xpRes.level,
    totalEarned: (user.totalEarned || 0) + finalGain,
  });
  const body = [
    `${SYMBOLS.spark} Found: ${toSansBold(loot.name)}`,
    `${SYMBOLS.money} Earned: ${toSansBold(formatMoney(finalGain))} ${ARROWS.rightThin} Wallet: ${formatMoney(nextWallet)}`,
    `${SYMBOLS.star} XP: +${xpGain}${xpRes.leveledUp ? ` (${SYMBOLS.trophy} Level ${xpRes.level}! +${formatMoney(xpRes.bonus)})` : ''}`,
  ];
  return reply(
    buildCard({
      title: `${emoji} ${toSansBold(title.toUpperCase())}`,
      body,
    })
  );
}

// Per-user lightweight in-memory stores for todo, notes, stopwatch, timers
export const userTodos = new Map();
export const userNotes = new Map();
export const userStopwatches = new Map();
export const activeReminders = new Map();

export const UNIT_TABLES = {
  length: { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344 },
  weight: { mg: 0.001, g: 1, kg: 1000, oz: 28.349523, lb: 453.59237, lbs: 453.59237, ton: 907184.74, t: 1000000 },
  speed: { mps: 1, kph: 1 / 3.6, kmh: 1 / 3.6, mph: 0.44704, knot: 0.514444, knots: 0.514444, kn: 0.514444 },
  volume: { ml: 0.001, l: 1, cup: 0.236588, pt: 0.473176, qt: 0.946353, gal: 3.78541, floz: 0.0295735 },
  dataunit: { b: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3, tb: 1024 ** 4, pb: 1024 ** 5 },
  area: { sqm: 1, m2: 1, sqft: 0.092903, ft2: 0.092903, sqkm: 1e6, km2: 1e6, acre: 4046.856, ha: 10000, hectare: 10000 },
  timeconv: { ms: 0.001, s: 1, sec: 1, m: 60, min: 60, h: 3600, hr: 3600, d: 86400, day: 86400, w: 604800, wk: 604800, mo: 2592000, y: 31536000, yr: 31536000 },
};

export function getZodiacSign(month, day) {
  const md = month * 100 + day;
  if (md >= 120 && md <= 218) return 'Aquarius';
  if (md >= 219 && md <= 320) return 'Pisces';
  if (md >= 321 && md <= 419) return 'Aries';
  if (md >= 420 && md <= 520) return 'Taurus';
  if (md >= 521 && md <= 620) return 'Gemini';
  if (md >= 621 && md <= 722) return 'Cancer';
  if (md >= 723 && md <= 822) return 'Leo';
  if (md >= 823 && md <= 922) return 'Virgo';
  if (md >= 923 && md <= 1022) return 'Libra';
  if (md >= 1023 && md <= 1121) return 'Scorpio';
  if (md >= 1122 && md <= 1221) return 'Sagittarius';
  return 'Capricorn';
}

export function getChineseZodiac(year) {
  const animals = ['Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig'];
  const idx = ((year - 1900) % 12 + 12) % 12;
  return animals[idx];
}

export function generateSecurePassword(length = 16) {
  const safeLen = Math.min(Math.max(Number(length) || 16, 6), 64);
  const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*_-';
  const bytes = crypto.randomBytes(safeLen);
  let out = '';
  for (let i = 0; i < safeLen; i += 1) {
    out += charset[bytes[i] % charset.length];
  }
  return out;
}
