import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

export const TTS_VOICES = [
  { id: 'ava', edgeVoice: 'en-US-AvaNeural', lang: 'en', gender: 'female', label: 'Ava (US Female — Auto language)' },
  { id: 'aria', edgeVoice: 'en-US-AriaNeural', lang: 'en', gender: 'female', label: 'Aria (US Female — Auto language)' },
  { id: 'jenny', edgeVoice: 'en-US-JennyNeural', lang: 'en', gender: 'female', label: 'Jenny (US Female — Auto language)' },
  { id: 'guy', edgeVoice: 'en-US-GuyNeural', lang: 'en', gender: 'male', label: 'Guy (US Male — Auto language)' },
  { id: 'andrew', edgeVoice: 'en-US-AndrewNeural', lang: 'en', gender: 'male', label: 'Andrew (US Male — Auto language)' },
  { id: 'sonia', edgeVoice: 'en-GB-SoniaNeural', lang: 'en', gender: 'female', label: 'Sonia (UK Female — Auto language)' },
  { id: 'ryan', edgeVoice: 'en-GB-RyanNeural', lang: 'en', gender: 'male', label: 'Ryan (UK Male — Auto language)' },
  { id: 'blessica', edgeVoice: 'fil-PH-BlessicaNeural', lang: 'fil', gender: 'female', label: 'Blessica (Filipino Female — Auto language)' },
  { id: 'angelo', edgeVoice: 'fil-PH-AngeloNeural', lang: 'fil', gender: 'male', label: 'Angelo (Filipino Male — Auto language)' },
];

export const AUTO_LANGUAGE_VOICES = {
  en: { female: 'en-US-AvaNeural', male: 'en-US-GuyNeural' },
  fil: { female: 'fil-PH-BlessicaNeural', male: 'fil-PH-AngeloNeural' },
  es: { female: 'es-ES-ElviraNeural', male: 'es-ES-AlvaroNeural' },
  ja: { female: 'ja-JP-NanamiNeural', male: 'ja-JP-KeitaNeural' },
  ko: { female: 'ko-KR-SunHiNeural', male: 'ko-KR-InJoonNeural' },
  zh: { female: 'zh-CN-XiaoxiaoNeural', male: 'zh-CN-YunxiNeural' },
  id: { female: 'id-ID-GadisNeural', male: 'id-ID-ArdiNeural' },
  vi: { female: 'vi-VN-HoaiMyNeural', male: 'vi-VN-NamMinhNeural' },
  fr: { female: 'fr-FR-DeniseNeural', male: 'fr-FR-HenriNeural' },
  de: { female: 'de-DE-KatjaNeural', male: 'de-DE-ConradNeural' },
  pt: { female: 'pt-BR-FranciscaNeural', male: 'pt-BR-AntonioNeural' },
  it: { female: 'it-IT-ElsaNeural', male: 'it-IT-DiegoNeural' },
  th: { female: 'th-TH-PremwadeeNeural', male: 'th-TH-NiwatNeural' },
  ar: { female: 'ar-SA-ZariyahNeural', male: 'ar-SA-HamedNeural' },
  hi: { female: 'hi-IN-SwaraNeural', male: 'hi-IN-MadhurNeural' },
  ru: { female: 'ru-RU-SvetlanaNeural', male: 'ru-RU-DmitryNeural' },
};

const DEFAULT_VOICE = TTS_VOICES[0];
const TTS_TIMEOUT_MS = 20000;

const LANG_STOPWORDS = {
  fil: new Set([
    'ako', 'ikaw', 'ka', 'ko', 'mo', 'niya', 'namin', 'natin', 'kami', 'tayo', 'kayo', 'sila',
    'ang', 'ng', 'mga', 'po', 'opo', 'hindi', 'oo', 'wala', 'meron', 'mayroon', 'kaya', 'kasi',
    'naman', 'talaga', 'lang', 'salamat', 'kamusta', 'kumusta', 'maganda', 'mabuti', 'ayos', 'sige',
    'ano', 'sino', 'saan', 'kailan', 'bakit', 'paano', 'ito', 'iyan', 'iyon', 'dito', 'diyan', 'doon',
    'yung', 'ung', 'wag', 'huwag', 'gusto', 'mahal', 'sobra', 'grabe', 'parang', 'tapos', 'ganun',
    'ganon', 'diba', 'charot', 'lods', 'bes', 'beh', 'teh', 'kuya', 'ate', 'tara', 'punta', 'kain',
    'tulog', 'uwi', 'bukas', 'ngayon', 'kanina', 'mamaya', 'kahapon', 'masaya', 'malungkot', 'pagod',
    'gutom', 'basta', 'ewan', 'siguro', 'palagi', 'minsan', 'lahat', 'marami', 'konti', 'pwede',
    'puwede', 'kailangan', 'tulong', 'ingat', 'mahirap', 'madali', 'tama', 'mali', 'sabihin', 'tingin',
    'alam', 'naku', 'hala', 'nako', 'uy', 'medyo', 'pala', 'daw', 'raw', 'din', 'rin', 'muna',
    'nakita', 'sabi', 'ganyan', 'ganito', 'habang', 'kapag', 'dahil', 'kundi', 'pero', 'para', 'sa', 'na', 'pa', 'ba',
  ]),
  es: new Set([
    'hola', 'gracias', 'que', 'qué', 'como', 'cómo', 'está', 'estoy', 'estás', 'muy', 'porque',
    'también', 'todo', 'nada', 'bueno', 'buenas', 'buenos', 'días', 'tardes', 'noches', 'amigo',
    'amiga', 'claro', 'puede', 'puedes', 'quiero', 'tiene', 'tienes', 'aquí', 'ahora', 'después',
    'donde', 'dónde', 'quién', 'este', 'esta', 'esos', 'unas', 'unos', 'los', 'las', 'del', 'con',
    'sin', 'sobre', 'siempre', 'nunca', 'mucho', 'poco', 'bien', 'pero', 'para', 'por',
  ]),
  id: new Set([
    'aku', 'kamu', 'saya', 'anda', 'kita', 'mereka', 'yang', 'dan', 'dengan', 'untuk', 'tidak',
    'bukan', 'bisa', 'sudah', 'belum', 'akan', 'kalau', 'karena', 'tapi', 'juga', 'sangat', 'banget',
    'terima', 'kasih', 'selamat', 'pagi', 'siang', 'malam', 'apa', 'siapa', 'dimana', 'kapan',
    'kenapa', 'bagaimana', 'gini', 'gitu', 'sama', 'dari', 'lagi', 'dong', 'nih', 'sih',
  ]),
  fr: new Set([
    'bonjour', 'merci', 'salut', 'oui', 'non', 'je', 'tu', 'nous', 'vous', 'avec', 'pour', 'dans',
    'mais', 'parce', 'très', 'bien', 'être', 'avoir', 'suis', 'sont', 'comment', 'pourquoi',
    'aussi', 'toujours', 'jamais', 'tout', 'rien', 'demain', 'aujourd',
  ]),
  de: new Set([
    'hallo', 'danke', 'bitte', 'ich', 'du', 'wir', 'ihr', 'sie', 'und', 'oder', 'aber', 'nicht',
    'ist', 'sind', 'war', 'haben', 'kann', 'wie', 'was', 'warum', 'wo', 'wann', 'sehr', 'gut',
    'schön', 'heute', 'morgen', 'mit', 'für', 'von', 'dass', 'schon',
  ]),
  pt: new Set([
    'olá', 'oi', 'obrigado', 'obrigada', 'você', 'voce', 'não', 'sim', 'com', 'para', 'mas',
    'porque', 'também', 'muito', 'bem', 'está', 'estou', 'bom', 'dia', 'boa', 'noite', 'tarde',
    'tudo', 'nada', 'aqui', 'agora', 'como', 'onde', 'quando',
  ]),
  it: new Set([
    'ciao', 'grazie', 'prego', 'sono', 'sei', 'siamo', 'non', 'che', 'con', 'per', 'ma', 'perché',
    'molto', 'bene', 'tutto', 'niente', 'oggi', 'domani', 'come', 'dove', 'quando',
  ]),
  en: new Set([
    'the', 'is', 'are', 'was', 'were', 'you', 'your', 'i', 'im', 'we', 'they', 'this', 'that',
    'what', 'when', 'where', 'why', 'how', 'with', 'from', 'for', 'and', 'but', 'not', 'have',
    'has', 'had', 'just', 'like', 'know', 'good', 'great', 'yeah', 'yes', 'okay', 'ok', 'hey',
    'hi', 'hello', 'thanks', 'thank', 'really', 'very', 'about', 'can', 'will', 'would', 'should',
  ]),
};

const WEAK_SHARED_WORDS = new Set(['para', 'pero', 'sa', 'na', 'pa', 'ba', 'con', 'non', 'como', 'com', 'ok', 'okay', 'hi', 'no']);

export function detectSpeechLanguage(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return 'en';

  // Non-Latin scripts (unambiguous & fast)
  if (/[\u3040-\u30FF]/.test(text)) return 'ja';
  if (/[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/.test(text)) return 'ko';
  if (/[\u4E00-\u9FFF]/.test(text)) return 'zh';
  if (/[\u0E00-\u0E7F]/.test(text)) return 'th';
  if (/[\u0600-\u06FF]/.test(text)) return 'ar';
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  if (/[\u0400-\u04FF]/.test(text)) return 'ru';

  // Vietnamese distinctive diacritics (exclude â/ê/ô which also appear in French/Portuguese)
  if (/[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(text)) return 'vi';

  const tokens = text
    .toLowerCase()
    .replace(/['’]/g, '')
    .match(/[\p{L}]+/gu) || [];

  if (tokens.length === 0) return 'en';

  const scores = { fil: 0, es: 0, id: 0, fr: 0, de: 0, pt: 0, it: 0, en: 0 };

  // Strong punctuation/diacritic signals
  if (/[¿¡ñ]/i.test(text)) scores.es += 3;
  if (/[ãõç]/i.test(text)) scores.pt += 2.5;
  if (/[ßäöü]/i.test(text)) scores.de += 2.5;
  if (/[àâæçéèêëîïôœùûüÿ]/i.test(text)) scores.fr += 0.5;

  for (const token of tokens) {
    for (const [lang, wordSet] of Object.entries(LANG_STOPWORDS)) {
      if (wordSet.has(token)) {
        scores[lang] += WEAK_SHARED_WORDS.has(token) ? 0.6 : 1.5;
      }
    }
  }

  // Pick strongest non-English match if it clearly signals that language
  let bestNonEn = '';
  let bestNonEnScore = 0;
  for (const lang of ['fil', 'es', 'id', 'fr', 'de', 'pt', 'it']) {
    if (scores[lang] > bestNonEnScore) {
      bestNonEnScore = scores[lang];
      bestNonEn = lang;
    }
  }

  // Favor Tagalog/Taglish even with mixed English words (e.g. "Okay lang ako today")
  if (scores.fil >= 2.2 && scores.fil >= bestNonEnScore && scores.fil >= scores.en * 0.4) {
    return 'fil';
  }
  if (bestNonEn && bestNonEnScore >= 2.5 && bestNonEnScore > scores.en * 0.75) {
    return bestNonEn;
  }
  return 'en';
}

export function getVoiceEntry(voiceInput) {
  const raw = String(voiceInput || '').trim().toLowerCase();
  if (!raw) return DEFAULT_VOICE;
  const byId = TTS_VOICES.find((v) => v.id === raw);
  if (byId) return byId;
  const byEdge = TTS_VOICES.find((v) => v.edgeVoice.toLowerCase() === raw);
  if (byEdge) return byEdge;
  return DEFAULT_VOICE;
}

export function normalizeTtsVoice(voiceInput) {
  return getVoiceEntry(voiceInput).id;
}

export function resolveAutoVoice(text, selectedVoiceId = 'ava') {
  const baseEntry = getVoiceEntry(selectedVoiceId);
  const language = detectSpeechLanguage(text);

  if (language === 'en' && baseEntry.lang === 'en') {
    return { language: 'en', voice: baseEntry.id, edgeVoice: baseEntry.edgeVoice, gender: baseEntry.gender };
  }

  const pair = AUTO_LANGUAGE_VOICES[language] || AUTO_LANGUAGE_VOICES.en;
  const edgeVoice = pair[baseEntry.gender] || pair.female;
  return { language, voice: baseEntry.id, edgeVoice, gender: baseEntry.gender };
}

function sanitizeTextForSsml(rawText) {
  return String(rawText || '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/[*_`~#]+/g, '')
    .replace(/&/g, ' and ')
    .replace(/[<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function generateVoiceMp3(text, voice = 'ava') {
  const cleanText = sanitizeTextForSsml(text);
  if (!cleanText) {
    throw new Error('Nothing to speak.');
  }
  const resolved = resolveAutoVoice(cleanText, voice);
  const startedAt = Date.now();
  const tts = new MsEdgeTTS();

  try {
    await tts.setMetadata(resolved.edgeVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);

    const buffer = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('Voice synthesis timed out.'));
      }, TTS_TIMEOUT_MS);

      const { audioStream } = tts.toStream(cleanText);
      const chunks = [];

      audioStream.on('data', (chunk) => {
        chunks.push(chunk);
      });
      audioStream.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
      audioStream.on('close', () => {
        clearTimeout(timer);
        const buf = Buffer.concat(chunks);
        if (buf.length < 100) {
          reject(new Error('Generated voice audio was empty.'));
          return;
        }
        resolve(buf);
      });
    });

    return {
      buffer,
      contentType: 'audio/mpeg',
      ext: 'mp3',
      voice: resolved.voice,
      edgeVoice: resolved.edgeVoice,
      language: resolved.language,
      text: cleanText,
      latencyMs: Date.now() - startedAt,
    };
  } finally {
    try {
      tts.close?.();
    } catch {
      // Ignore close errors
    }
  }
}

export async function synthesizeVoiceToTemp(text, voice = 'ava') {
  const speech = await generateVoiceMp3(text, voice);
  const filePath = path.join(
    os.tmpdir(),
    `mintbot_tts_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.mp3`
  );
  await fs.promises.writeFile(filePath, speech.buffer);

  return {
    filePath,
    sizeBytes: speech.buffer.length,
    voice: speech.voice,
    edgeVoice: speech.edgeVoice,
    language: speech.language,
    text: speech.text,
    latencyMs: speech.latencyMs,
    cleanup: () => fs.promises.unlink(filePath).catch(() => {}),
  };
}
