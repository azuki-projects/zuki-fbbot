import { EventEmitter } from 'node:events';

const MAX_LOGS = 250;
const logs = [];
export const logBus = new EventEmitter();
logBus.setMaxListeners(100);

function push(level, source, message) {
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    level,
    source: String(source || 'system').slice(0, 40),
    message: String(message ?? '').slice(0, 1200),
  };
  logs.push(entry);
  if (logs.length > MAX_LOGS) {
    logs.shift();
  }
  logBus.emit('log', entry);
  const tag = `[${entry.source}]`;
  if (level === 'error') console.error(tag, entry.message);
  else if (level === 'warn') console.warn(tag, entry.message);
  else console.log(tag, entry.message);
  return entry;
}

export const logger = {
  info: (source, message) => push('info', source, message),
  success: (source, message) => push('success', source, message),
  warn: (source, message) => push('warn', source, message),
  error: (source, message) => push('error', source, message),
  getAll: () => logs.slice(),
  clear: () => {
    logs.length = 0;
    logBus.emit('clear');
  },
};
