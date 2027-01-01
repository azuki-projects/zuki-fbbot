import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
const REQUEST_TIMEOUT_MS = 25000;
const MAX_THREADS = 300;
const MAX_HISTORY_MESSAGES = 16;
const SESSION_TTL_MS = 20 * 60 * 1000;

export const GROQ_TTS_MODEL = 'canopylabs/orpheus-v1-english';
export const GROQ_TTS_MAX_CHARS = 195;

export const GROQ_TTS_VOICES = [
  { id: 'hannah', label: 'Hannah (Female)' },
  { id: 'autumn', label: 'Autumn (Female)' },
  { id: 'diana', label: 'Diana (Female)' },
  { id: 'austin', label: 'Austin (Male)' },
  { id: 'daniel', label: 'Daniel (Male)' },
  { id: 'troy', label: 'Troy (Male)' },
];

export const GROQ_DEFAULT_MODELS = [
  { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile (Recommended)' },
  { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant (Fastest)' },
  { id: 'qwen/qwen3-32b', label: 'Qwen 3 32B (Analytical & smart)' },
  { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B (Deep reasoning)' },
  { id: 'openai/gpt-oss-20b', label: 'GPT-OSS 20B (Fast open-weights)' },
  { id: 'meta-llama/llama-4-scout-17b-16e-instruct', label: 'Llama 4 Scout 17B' },
];

export const AI_PERSONALITY_PRESETS = {
  friendly:
    'Warm, witty, down-to-earth friend in a group chat. Speaks naturally like a real person using everyday phrasing, remembers who said what, picks up on the topic and mood, and never sounds robotic or overly formal.',
  funny:
    'Playful, cheeky, quick-witted friend who loves light banter, clever comebacks, and relatable humor without ever being mean. Keeps things fun and natural like texting a close friend.',
  chill:
    'Super laid-back, calm, easygoing friend who gives relaxed, empathetic takes. Uses casual natural sentences, listens closely, and matches the vibe of the conversation.',
  helpful:
    'Smart, sharp, supportive friend who explains things clearly in plain everyday words. Breaks down topics naturally without lecturing or sounding like a textbook.',
};

const TOPIC_RULES = [
  { topic: 'music & songs', words: /\b(song|music|playlist|album|singer|lyrics|spotify|artist|beat|concert|track)\b/i },
  { topic: 'gaming', words: /\b(game|gaming|valorant|ml|mlbb|minecraft|roblox|genshin|steam|rank|lobby|clutch|pc|console)\b/i },
  { topic: 'school & studying', words: /\b(exam|quiz|homework|assignment|school|college|class|study|teacher|thesis|grade|module)\b/i },
  { topic: 'coding & tech', words: /\b(code|coding|js|javascript|python|node|api|bug|error|server|app|website|github|database|ai|groq)\b/i },
  { topic: 'love & relationships', words: /\b(crush|love|bf|gf|ex|relationship|dating|heartbreak|miss you|kilig|date|feelings)\b/i },
  { topic: 'food & cravings', words: /\b(food|eat|hungry|lunch|dinner|breakfast|coffee|milktea|ramen|pizza|cook|snack|craving)\b/i },
  { topic: 'movies & shows', words: /\b(movie|film|anime|series|netflix|episode|manga|kdrama|watch|trailer|character)\b/i },
  { topic: 'jokes & banter', words: /\b(lol|lmao|haha|hahaha|roast|joke|meme|bruh|bro|fr|ong|wild|funny)\b/i },
  { topic: 'mood & venting', words: /\b(tired|stress|stressed|sad|happy|bored|sleepy|anxious|exhausted|rant|vent|advice)\b/i },
];

const threadSessions = new Map();

export function resolveGroqApiKey(config = {}) {
  const dbKey = typeof config?.aiApiKey === 'string' ? config.aiApiKey.trim() : '';
  if (dbKey) return dbKey;
  return typeof process.env.GROQ_API_KEY === 'string' ? process.env.GROQ_API_KEY.trim() : '';
}

export function maskApiKey(rawKey) {
  const clean = String(rawKey || '').trim();
  if (!clean) return '';
  if (clean.length <= 8) return '••••' + clean.slice(-2);
  const prefix = clean.startsWith('gsk_') ? 'gsk_' : '';
  return `${prefix}••••${clean.slice(-4)}`;
}

export function getLengthConfig(mode) {
  const m = String(mode || 'short').toLowerCase();
  if (m === 'long') {
    return {
      mode: 'long',
      maxTokens: 900,
      rule: 'Give a thoughtful, natural, detailed reply (1-3 short paragraphs max, never a wall of text).',
    };
  }
  if (m === 'balanced' || m === 'medium') {
    return {
      mode: 'balanced',
      maxTokens: 380,
      rule: 'Reply in 2-4 natural conversational sentences.',
    };
  }
  return {
    mode: 'short',
    maxTokens: 180,
    rule: 'Keep it short and natural — usually 1-2 casual sentences, just like real texting.',
  };
}

export function detectTopic(history = [], currentText = '') {
  const combined = [
    ...history.slice(-6).map((m) => m.content || ''),
    String(currentText || ''),
  ].join(' ');
  const matches = [];
  for (const rule of TOPIC_RULES) {
    if (rule.words.test(combined)) matches.push(rule.topic);
  }
  if (matches.length === 0) return 'general casual chat';
  return matches.slice(0, 2).join(' & ');
}

function getOrCreateSession(threadID) {
  const id = String(threadID || 'global');
  let session = threadSessions.get(id);
  if (!session) {
    if (threadSessions.size >= MAX_THREADS) {
      const oldest = threadSessions.keys().next().value;
      threadSessions.delete(oldest);
    }
    session = { messages: [], active: false, lastActiveAt: 0, lastTopic: 'general casual chat' };
    threadSessions.set(id, session);
  }
  return session;
}

export function isZukiSessionActive(threadID) {
  const session = threadSessions.get(String(threadID || ''));
  if (!session || !session.active) return false;
  if (Date.now() - session.lastActiveAt > SESSION_TTL_MS) {
    session.active = false;
    return false;
  }
  return true;
}

export function resetZukiMemory(threadID) {
  threadSessions.delete(String(threadID || ''));
}

export function getZukiSessionStats(threadID) {
  const session = threadSessions.get(String(threadID || ''));
  if (!session) return { turns: 0, active: false, topic: 'none' };
  const active = session.active && Date.now() - session.lastActiveAt <= SESSION_TTL_MS;
  return {
    turns: session.messages.length,
    active,
    topic: session.lastTopic || 'general casual chat',
  };
}

function stripReasoningBlocks(text) {
  return String(text || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^["']|["']$/g, '')
    .trim();
}

export function normalizeVoiceId(voiceId) {
  const clean = String(voiceId || '').trim().toLowerCase();
  const valid = GROQ_TTS_VOICES.some((v) => v.id === clean);
  return valid ? clean : 'hannah';
}

export function trimToVoiceSentences(rawText, maxSentences = 3, maxChars = GROQ_TTS_MAX_CHARS) {
  // Strip emojis, markdown formatting, and extra whitespace for clean spoken TTS
  let clean = stripReasoningBlocks(rawText)
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/[*_`~#]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!clean) return '';

  const sentences = clean.match(/[^.!?]+[.!?]*/g) || [clean];
  const kept = sentences
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, maxSentences);

  let out = kept.join(' ').trim();
  if (out.length <= maxChars) return out;

  // Prefer keeping whole sentences within the 200-char Groq Orpheus limit
  let fit = '';
  for (const s of kept) {
    const candidate = fit ? `${fit} ${s}` : s;
    if (candidate.length <= maxChars) fit = candidate;
    else break;
  }
  if (fit) return fit;

  // Fallback: cut cleanly at a word boundary
  const slice = out.slice(0, maxChars - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const trimmed = (lastSpace > 40 ? slice.slice(0, lastSpace) : slice).replace(/[,;:\s]+$/, '');
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

export function buildZukiSystemPrompt({
  config,
  speakerName,
  topic,
  participants = [],
  isGroup = true,
  voiceMode = false,
}) {
  const aiName = String(config?.aiName || 'Zuki').trim() || 'Zuki';
  const personality =
    String(config?.aiPersonality || AI_PERSONALITY_PRESETS.friendly).trim() ||
    AI_PERSONALITY_PRESETS.friendly;
  const lengthCfg = getLengthConfig(config?.aiReplyLength);

  const lines = [
    `You are ${aiName}, chatting inside a ${isGroup ? 'group chat' : 'direct message'} on Messenger.`,
    `Personality: ${personality}`,
    `You are currently replying to: ${speakerName || 'a friend'}.`,
  ];

  if (participants.length > 1) {
    lines.push(`People recently in this chat: ${participants.join(', ')}.`);
  }
  if (topic) {
    lines.push(`Detected topic right now: ${topic}.`);
  }

  lines.push(
    '',
    'How to talk:',
    '- Sound genuinely human, natural, and conversational — use contractions, natural rhythm, and casual warmth.',
    '- Address people by their real name when it feels natural (do not spam their name in every sentence).',
    '- Pay attention to who said what in the conversation history and analyze the real meaning/mood/topic behind their message.',
    '- Never say "As an AI", "I am a language model", or robotic assistant phrases.',
    `- Never prefix your reply with "${aiName}:" or "[${aiName}]:". Just send what you would say.`,
    voiceMode
      ? '- VOICE MESSAGE RULE: Reply in strictly 1 to 3 short spoken English sentences, UNDER 180 characters total. Plain spoken words only—NO emojis, NO markdown, NO lists.'
      : `- ${lengthCfg.rule}`,
    voiceMode
      ? '- Write naturally as if speaking aloud to a friend.'
      : '- Match the user language/slang naturally (e.g., English, Taglish, casual chat) if they use it.'
  );

  return lines.join('\n');
}

export async function callGroqChat({
  apiKey,
  model = 'llama-3.3-70b-versatile',
  messages,
  maxTokens = 220,
  temperature = 0.85,
}) {
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) {
    throw new Error('Groq API key is not configured yet. Add it in the Zuki AI dashboard tab.');
  }
  const cleanModel = String(model || 'llama-3.3-70b-versatile').trim();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const startedAt = Date.now();
  try {
    const res = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cleanKey}`,
      },
      body: JSON.stringify({
        model: cleanModel,
        messages,
        max_tokens: Math.min(Math.max(Number(maxTokens) || 220, 64), 1500),
        temperature: Math.min(Math.max(Number(temperature ?? 0.85), 0), 1.5),
      }),
      signal: controller.signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const apiMsg = data?.error?.message || `Groq API error (${res.status}).`;
      if (res.status === 401) throw new Error('Invalid Groq API key (401). Check your key in the Zuki AI tab.');
      if (res.status === 429) throw new Error('Groq rate limit reached (429). Wait a few seconds and try again.');
      throw new Error(apiMsg);
    }

    const rawText = data?.choices?.[0]?.message?.content || '';
    const text = stripReasoningBlocks(rawText);
    if (!text) {
      throw new Error('Groq returned an empty reply.');
    }

    return {
      text,
      model: data?.model || cleanModel,
      latencyMs: Date.now() - startedAt,
      usage: data?.usage || null,
    };
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Groq request timed out. Try again or pick a faster model.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchGroqModels(apiKey) {
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) {
    throw new Error('Enter or save a Groq API key first to load available models.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${GROQ_BASE_URL}/models`, {
      headers: { Authorization: `Bearer ${cleanKey}` },
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error?.message || `Could not fetch Groq models (${res.status}).`);
    }

    const items = Array.isArray(data?.data) ? data.data : [];
    const skip = /(whisper|tts|playai|orpheus|guard|embedding|distil-whisper|audio|prompt-guard)/i;
    return items
      .filter((m) => m && typeof m.id === 'string' && !skip.test(m.id))
      .map((m) => ({
        id: m.id,
        label: m.id,
        ownedBy: m.owned_by || '',
      }))
      .sort((a, b) => a.id.localeCompare(b.id));
  } finally {
    clearTimeout(timer);
  }
}

export async function generateZukiSpeech({ apiKey, text, voice = 'hannah' }) {
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) {
    throw new Error('Groq API key is not configured yet. Add it in the Zuki AI dashboard tab.');
  }
  const spokenText = trimToVoiceSentences(text, 3, GROQ_TTS_MAX_CHARS);
  if (!spokenText) {
    throw new Error('Nothing to speak.');
  }
  const chosenVoice = normalizeVoiceId(voice);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const startedAt = Date.now();
  try {
    const res = await fetch(`${GROQ_BASE_URL}/audio/speech`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cleanKey}`,
      },
      body: JSON.stringify({
        model: GROQ_TTS_MODEL,
        input: spokenText,
        voice: chosenVoice,
        response_format: 'wav',
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const msg = errData?.error?.message || `Groq voice error (${res.status}).`;
      if (res.status === 401) throw new Error('Invalid Groq API key (401).');
      if (res.status === 429) throw new Error('Groq rate limit reached (429). Wait a moment and try again.');
      throw new Error(msg);
    }

    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length < 100) {
      throw new Error('Groq returned empty audio.');
    }

    return {
      buffer,
      contentType: 'audio/wav',
      ext: 'wav',
      voice: chosenVoice,
      text: spokenText,
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Groq voice generation timed out.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function synthesizeZukiVoiceToTemp({ config, text, voice = '', apiKeyOverride = '' }) {
  const apiKey = String(apiKeyOverride || '').trim() || resolveGroqApiKey(config);
  const chosenVoice = normalizeVoiceId(voice || config?.aiVoice || 'hannah');
  const speech = await generateZukiSpeech({ apiKey, text, voice: chosenVoice });

  const filePath = path.join(os.tmpdir(), `mintbot_vzuki_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.wav`);
  await fs.promises.writeFile(filePath, speech.buffer);

  return {
    filePath,
    sizeBytes: speech.buffer.length,
    voice: speech.voice,
    text: speech.text,
    latencyMs: speech.latencyMs,
    cleanup: () => fs.promises.unlink(filePath).catch(() => {}),
  };
}

export async function generateZukiReply({
  config,
  threadID,
  speakerName = 'Friend',
  userMessage,
  isGroup = true,
  saveToMemory = true,
  voiceMode = false,
  apiKeyOverride = '',
}) {
  const apiKey = String(apiKeyOverride || '').trim() || resolveGroqApiKey(config);
  if (!apiKey) {
    throw new Error('Groq API key is missing. Set it in the Zuki AI dashboard tab.');
  }

  const cleanText = String(userMessage || '').trim();
  if (!cleanText) {
    throw new Error('Message cannot be empty.');
  }

  const session = saveToMemory ? getOrCreateSession(threadID) : { messages: [] };
  const history = session.messages.slice(-MAX_HISTORY_MESSAGES);
  const topic = detectTopic(history, cleanText);

  const participantSet = new Set();
  for (const msg of history) {
    if (msg.role === 'user' && msg.speaker) participantSet.add(msg.speaker);
  }
  if (speakerName) participantSet.add(speakerName);

  const systemPrompt = buildZukiSystemPrompt({
    config,
    speakerName,
    topic,
    participants: [...participantSet].slice(-8),
    isGroup,
    voiceMode,
  });

  const lengthCfg = getLengthConfig(config?.aiReplyLength);
  const apiMessages = [
    { role: 'system', content: systemPrompt },
    ...history.map((m) => ({
      role: m.role,
      content: m.role === 'user' && m.speaker ? `${m.speaker}: ${m.content}` : m.content,
    })),
    {
      role: 'user',
      content: isGroup ? `${speakerName}: ${cleanText}` : cleanText,
    },
  ];

  const result = await callGroqChat({
    apiKey,
    model: config?.aiModel || 'llama-3.3-70b-versatile',
    messages: apiMessages,
    maxTokens: voiceMode ? 110 : lengthCfg.maxTokens,
    temperature: config?.aiTemperature ?? 0.85,
  });

  const finalText = voiceMode ? trimToVoiceSentences(result.text, 3, GROQ_TTS_MAX_CHARS) : result.text;

  if (saveToMemory) {
    session.messages.push(
      { role: 'user', speaker: speakerName, content: cleanText, ts: Date.now() },
      { role: 'assistant', speaker: config?.aiName || 'Zuki', content: finalText, ts: Date.now() }
    );
    if (session.messages.length > MAX_HISTORY_MESSAGES) {
      session.messages = session.messages.slice(-MAX_HISTORY_MESSAGES);
    }
    session.active = true;
    session.lastActiveAt = Date.now();
    session.lastTopic = topic;
  }

  return {
    ...result,
    text: finalText,
    topic,
  };
}
