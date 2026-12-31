const store = new Map();

/**
 * Synchronously checks and reserves a cooldown slot in one atomic step
 * so rapid spam / concurrent messages cannot race past the check.
 */
export function tryConsumeCooldown(keyName, userId, cooldownSeconds) {
  const seconds = Math.max(0, Number(cooldownSeconds) || 0);
  if (seconds === 0) return { allowed: true, remaining: 0 };

  const key = `${keyName}:${userId}`;
  const now = Date.now();
  const expiresAt = store.get(key) || 0;

  if (expiresAt > now) {
    return {
      allowed: false,
      remaining: Math.ceil((expiresAt - now) / 1000),
    };
  }

  store.set(key, now + seconds * 1000);

  if (store.size > 5000) {
    for (const [entryKey, exp] of store.entries()) {
      if (exp <= now) store.delete(entryKey);
    }
  }

  return { allowed: true, remaining: 0 };
}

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
  store.set(key, Date.now() + seconds * 1000);
}

export function refundCooldown(keyName, userId) {
  store.delete(`${keyName}:${userId}`);
}

export function clearCooldowns() {
  store.clear();
}
