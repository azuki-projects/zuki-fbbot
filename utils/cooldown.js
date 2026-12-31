const store = new Map();

export function checkCooldown(commandName, userId, cooldownSeconds) {
  const seconds = Math.max(0, Number(cooldownSeconds) || 0);
  if (seconds === 0) return { allowed: true, remaining: 0 };

  const key = `${commandName}:${userId}`;
  const now = Date.now();
  const expiresAt = store.get(key) || 0;

  if (expiresAt > now) {
    return {
      allowed: false,
      remaining: Math.ceil((expiresAt - now) / 1000),
    };
  }

  return { allowed: true, remaining: 0 };
}

export function applyCooldown(commandName, userId, cooldownSeconds) {
  const seconds = Math.max(0, Number(cooldownSeconds) || 0);
  if (seconds === 0) return;
  const key = `${commandName}:${userId}`;
  const expiresAt = Date.now() + seconds * 1000;
  store.set(key, expiresAt);

  // Lazy cleanup when map grows large
  if (store.size > 5000) {
    const now = Date.now();
    for (const [entryKey, exp] of store.entries()) {
      if (exp <= now) store.delete(entryKey);
    }
  }
}

export function clearCooldowns() {
  store.clear();
}
