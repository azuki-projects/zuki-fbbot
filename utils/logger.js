import { EventEmitter } from 'node:events';

const MAX_LOGS = 250;
const MAX_JSON_DEPTH = 4;
const MAX_ARRAY_ITEMS = 20;
const MAX_OBJECT_KEYS = 30;
const MAX_STRING_LEN = 600;
const SENSITIVE_KEY_RE = /^(appstate|password|passcode|token|secret|apikey|api_key|cookie|cookies|authorization)$/i;

const logs = [];
export const logBus = new EventEmitter();
logBus.setMaxListeners(100);

function isStreamLike(val) {
  if (!val || typeof val !== 'object') return false;
  return typeof val.pipe === 'function' || typeof val.read === 'function';
}

export function sanitizeLogData(value, depth = 0, seen = new WeakSet()) {
  if (value === undefined) return undefined;
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
  if (typeof value === 'bigint') return String(value);
  if (typeof value === 'string') {
    return value.length > MAX_STRING_LEN ? `${value.slice(0, MAX_STRING_LEN)}… [truncated]` : value;
  }
  if (typeof value === 'function') return `[Function ${value.name || 'anonymous'}]`;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString();
  if (Buffer.isBuffer(value) || ArrayBuffer.isView(value)) {
    return { type: value.constructor?.name || 'Buffer', byteLength: value.byteLength };
  }
  if (value instanceof Error) {
    return {
      name: value.name || 'Error',
      message: sanitizeLogData(value.message || String(value), depth + 1, seen),
      ...(value.code !== undefined ? { code: value.code } : {}),
    };
  }
  if (isStreamLike(value)) {
    return {
      type: value.constructor?.name || 'Stream',
      ...(typeof value.path === 'string' ? { path: value.path } : {}),
    };
  }

  if (typeof value === 'object') {
    if (seen.has(value)) return '[Circular]';
    if (depth >= MAX_JSON_DEPTH) return Array.isArray(value) ? `[Array(${value.length})]` : '[Object]';

    seen.add(value);
    if (Array.isArray(value)) {
      const sliced = value.slice(0, MAX_ARRAY_ITEMS).map((item) => sanitizeLogData(item, depth + 1, seen));
      if (value.length > MAX_ARRAY_ITEMS) {
        sliced.push(`… +${value.length - MAX_ARRAY_ITEMS} more`);
      }
      return sliced;
    }

    const out = {};
    const keys = Object.keys(value);
    for (let i = 0; i < Math.min(keys.length, MAX_OBJECT_KEYS); i += 1) {
      const key = keys[i];
      if (SENSITIVE_KEY_RE.test(key)) {
        out[key] = '[REDACTED]';
        continue;
      }
      const cleanVal = sanitizeLogData(value[key], depth + 1, seen);
      if (cleanVal !== undefined) {
        out[key] = cleanVal;
      }
    }
    if (keys.length > MAX_OBJECT_KEYS) {
      out.__truncatedKeys = keys.length - MAX_OBJECT_KEYS;
    }
    return out;
  }

  return String(value);
}

function push(level, source, message, data) {
  const sanitizedData = data !== undefined ? sanitizeLogData(data) : undefined;
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    level,
    source: String(source || 'system').slice(0, 40),
    message: String(message ?? '').slice(0, 1200),
    ...(sanitizedData !== undefined ? { data: sanitizedData } : {}),
  };
  logs.push(entry);
  if (logs.length > MAX_LOGS) {
    logs.shift();
  }
  logBus.emit('log', entry);
  const tag = `[${entry.source}]`;
  const jsonText = entry.data !== undefined ? JSON.stringify(entry.data) : '';
  if (level === 'error') {
    if (jsonText) console.error(tag, entry.message, jsonText);
    else console.error(tag, entry.message);
  } else if (level === 'warn') {
    if (jsonText) console.warn(tag, entry.message, jsonText);
    else console.warn(tag, entry.message);
  } else {
    if (jsonText) console.log(tag, entry.message, jsonText);
    else console.log(tag, entry.message);
  }
  return entry;
}

export const logger = {
  info: (source, message, data) => push('info', source, message, data),
  success: (source, message, data) => push('success', source, message, data),
  warn: (source, message, data) => push('warn', source, message, data),
  error: (source, message, data) => push('error', source, message, data),
  getAll: () => logs.slice(),
  clear: () => {
    logs.length = 0;
    logBus.emit('clear');
  },
};
