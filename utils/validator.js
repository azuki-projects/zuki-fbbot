export function isValidUid(value) {
  return typeof value === 'string' && /^\d{5,25}$/.test(value.trim());
}

export function cleanString(value, maxLen = 200) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

export function parseAdminUids(input) {
  if (Array.isArray(input)) {
    return [...new Set(input.map((item) => String(item).trim()).filter(isValidUid))];
  }
  if (typeof input === 'string') {
    return [
      ...new Set(
        input
          .split(/[\s,;\n]+/)
          .map((item) => item.trim())
          .filter(isValidUid)
      ),
    ];
  }
  return [];
}

export function parseAppState(input) {
  let parsed = input;
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) {
      throw new Error('AppState JSON is empty.');
    }
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('AppState must be valid JSON.');
    }
  }

  // Some exporters wrap cookies inside { appState: [...] } or { cookies: [...] }
  if (parsed && !Array.isArray(parsed) && typeof parsed === 'object') {
    if (Array.isArray(parsed.appState)) parsed = parsed.appState;
    else if (Array.isArray(parsed.cookies)) parsed = parsed.cookies;
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('AppState must be a non-empty JSON array of Facebook cookies.');
  }

  const sanitized = [];
  for (const cookie of parsed) {
    if (!cookie || typeof cookie !== 'object') continue;
    const key = typeof cookie.key === 'string' ? cookie.key : typeof cookie.name === 'string' ? cookie.name : '';
    const value = cookie.value !== undefined && cookie.value !== null ? String(cookie.value) : '';
    if (!key || key.startsWith('$') || key.includes('.')) continue;

    const cleanCookie = {
      key: key.slice(0, 128),
      value: value.slice(0, 4096),
      domain: typeof cookie.domain === 'string' ? cookie.domain.slice(0, 128) : 'facebook.com',
      path: typeof cookie.path === 'string' ? cookie.path.slice(0, 128) : '/',
      hostOnly: Boolean(cookie.hostOnly),
      creation: typeof cookie.creation === 'string' ? cookie.creation : new Date().toISOString(),
      lastAccessed: typeof cookie.lastAccessed === 'string' ? cookie.lastAccessed : new Date().toISOString(),
    };
    if (typeof cookie.secure === 'boolean') cleanCookie.secure = cookie.secure;
    if (typeof cookie.httpOnly === 'boolean') cleanCookie.httpOnly = cookie.httpOnly;
    if (typeof cookie.expires === 'string' || typeof cookie.expires === 'number') {
      cleanCookie.expires = cookie.expires;
    }
    if (typeof cookie.expirationDate === 'number') {
      cleanCookie.expirationDate = cookie.expirationDate;
    }
    sanitized.push(cleanCookie);
  }

  if (sanitized.length === 0) {
    throw new Error('No valid cookie objects with key/value fields were found.');
  }

  return sanitized;
}

export function summarizeAppState(appState) {
  if (!Array.isArray(appState) || appState.length === 0) {
    return {
      hasAppState: false,
      appStateCount: 0,
      cookieKeys: [],
      cUser: '',
    };
  }
  const cUserEntry = appState.find((c) => c && (c.key === 'c_user' || c.name === 'c_user'));
  const hasXs = appState.some((c) => c && (c.key === 'xs' || c.name === 'xs'));
  return {
    hasAppState: true,
    appStateCount: appState.length,
    hasRequiredCookies: Boolean(cUserEntry && hasXs),
    cookieKeys: appState.map((c) => c?.key || c?.name).filter(Boolean).slice(0, 20),
    cUser: cUserEntry ? String(cUserEntry.value || '') : '',
  };
}

export function hasNoSqlKeys(obj) {
  if (!obj || typeof obj !== 'object') return false;
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) return true;
    if (hasNoSqlKeys(obj[key])) return true;
  }
  return false;
}
