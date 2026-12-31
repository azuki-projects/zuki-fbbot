function mapChars(text, ranges) {
  const input = String(text ?? '');
  let out = '';
  for (const char of input) {
    const code = char.codePointAt(0);
    let mapped = char;
    if (code >= 65 && code <= 90 && ranges.upper) {
      mapped = String.fromCodePoint(ranges.upper + (code - 65));
    } else if (code >= 97 && code <= 122 && ranges.lower) {
      mapped = String.fromCodePoint(ranges.lower + (code - 97));
    } else if (code >= 48 && code <= 57 && ranges.digit) {
      mapped = String.fromCodePoint(ranges.digit + (code - 48));
    }
    out += mapped;
  }
  return out;
}

const SMALL_CAPS_MAP = {
  a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ',
  j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ',
  s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ',
};

export function toBold(text) {
  return mapChars(text, { upper: 0x1d400, lower: 0x1d41a, digit: 0x1d7ce });
}

export function toSansBold(text) {
  return mapChars(text, { upper: 0x1d5d4, lower: 0x1d5ee, digit: 0x1d7ec });
}

export function toItalic(text) {
  const input = String(text ?? '');
  let out = '';
  for (const char of input) {
    if (char === 'h') {
      out += 'ℎ';
      continue;
    }
    out += mapChars(char, { upper: 0x1d434, lower: 0x1d44e });
  }
  return out;
}

export function toSansItalic(text) {
  return mapChars(text, { upper: 0x1d608, lower: 0x1d622 });
}

export function toBoldItalic(text) {
  return mapChars(text, { upper: 0x1d468, lower: 0x1d482 });
}

export function toMono(text) {
  return mapChars(text, { upper: 0x1d670, lower: 0x1d68a, digit: 0x1d7f6 });
}

export function toDoubleStruck(text) {
  const exceptions = { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' };
  let out = '';
  for (const char of String(text ?? '')) {
    if (exceptions[char]) {
      out += exceptions[char];
      continue;
    }
    out += mapChars(char, { upper: 0x1d538, lower: 0x1d552, digit: 0x1d7d8 });
  }
  return out;
}

export function toSmallCaps(text) {
  let out = '';
  for (const char of String(text ?? '')) {
    const low = char.toLowerCase();
    out += SMALL_CAPS_MAP[low] || char;
  }
  return out;
}

export const fonts = {
  bold: toBold,
  sansBold: toSansBold,
  italic: toItalic,
  sansItalic: toSansItalic,
  boldItalic: toBoldItalic,
  mono: toMono,
  doubleStruck: toDoubleStruck,
  smallCaps: toSmallCaps,
};

export function styleText(text, style = 'sansBold') {
  const fn = fonts[style];
  return typeof fn === 'function' ? fn(text) : String(text ?? '');
}
