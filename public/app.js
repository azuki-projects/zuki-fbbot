'use strict';

(function () {
  let authToken = '';
  let currentView = 'overview';
  let botStatus = 'stopped';
  let allCommands = [];
  let activeCategory = 'All';
  let allQuizzes = [];
  let activeQuizDifficulty = 'all';
  let quizSkeleton = {
    question: 'What is the capital city of Japan?',
    choices: ['Seoul', 'Tokyo', 'Bangkok', 'Manila'],
    answerIndex: 1,
    difficulty: 'easy',
    category: 'Geography',
  };
  let allLogs = [];
  let expandAllJson = false;
  const expandedLogIds = new Set();
  let currentAudioObjectUrl = '';
  let sseSource = null;
  let pollTimer = null;
  let toastTimer = null;

  const VIEW_TITLES = {
    overview: 'Overview',
    setup: 'Bot Setup',
    commands: 'Commands',
    events: 'Events',
    zuki: 'Zuki AI',
    quizzes: 'Quizzes',
    songtest: 'Song Test',
    bans: 'Ban List',
    economy: 'Economy & Groups',
    console: 'Live Console',
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function $(id) {
    return document.getElementById(id);
  }

  function showToast(message, type = 'info') {
    const toast = $('toast');
    toast.textContent = String(message || '');
    toast.className = `toast ${type}`;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.add('hidden');
    }, 3600);
  }

  function formatUptime(ms) {
    const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) return `${h}h ${m}m ${s}s`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  }

  function formatTime(iso) {
    if (!iso) return '--:--:--';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '--:--:--';
    return d.toLocaleTimeString([], { hour12: false });
  }

  const SUFFIXES = [
    '', 'K', 'M', 'B', 'T',
    'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No',
    'Dc', 'Ud', 'Dd', 'Td', 'Qad', 'Qid', 'Sxd', 'Spd', 'Ocd', 'Nod',
    'Vg', 'Uvg', 'Dvg', 'Tvg', 'Qavg', 'Qivg', 'Sxvg', 'Spvg', 'Ocvg', 'Novg',
    'Tg', 'Utg', 'Dtg', 'Ttg', 'Qatg', 'Qitg', 'Sxtg', 'Sptg', 'Octg', 'Notg',
    'Ce', 'Uce', 'Dce',
  ];

  function formatMoney(n) {
    const num = Number(n);
    if (!Number.isFinite(num)) return '₱0';
    const sign = num < 0 ? '-' : '';
    const abs = Math.abs(Math.floor(num));
    if (abs < 1000) return `₱${sign}${abs}`;
    const tier = Math.min(Math.floor(Math.log10(abs) / 3), SUFFIXES.length - 1);
    let scaled = abs / Math.pow(1000, tier);
    let finalTier = tier;
    if (Number(scaled.toFixed(2)) >= 1000 && finalTier < SUFFIXES.length - 1) {
      finalTier += 1;
      scaled = abs / Math.pow(1000, finalTier);
    }
    return `₱${sign}${scaled.toFixed(2).replace(/\.?0+$/, '')}${SUFFIXES[finalTier]}`;
  }

  function roleLabel(role) {
    if (Number(role) === 2) return 'Bot Admin';
    if (Number(role) === 1) return 'Group Admin';
    return 'User';
  }

  async function api(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    if (options.body && typeof options.body !== 'string') {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(options.body);
    }

    const res = await fetch(path, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && path !== '/api/auth/login') {
      authToken = '';
      stopStreams();
      await initAuth();
      throw new Error(data.error || 'Session expired.');
    }
    if (!res.ok) {
      throw new Error(data.error || data.message || `Request failed (${res.status})`);
    }
    return data;
  }

  function switchView(view) {
    if (!VIEW_TITLES[view]) return;
    currentView = view;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
    document.querySelectorAll('.view').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${view}`);
    });
    $('topbar-title').textContent = VIEW_TITLES[view];

    if (view === 'overview') loadOverview();
    if (view === 'setup') loadConfig();
    if (view === 'commands') loadCommands();
    if (view === 'events') loadEvents();
    if (view === 'zuki') loadAiConfig();
    if (view === 'quizzes') loadQuizzes();
    if (view === 'bans') loadBans();
    if (view === 'economy') loadEconomy();
    if (view === 'console') loadLogs();
  }

  function renderAuthScreen() {
    $('app-shell').classList.add('hidden');
    $('auth-screen').classList.remove('hidden');
    $('auth-error').classList.add('hidden');
    $('auth-passcode').value = '';
  }

  async function initAuth() {
    try {
      const state = await fetch('/api/auth/state', {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      }).then((r) => r.json());

      if (state.botVersion && $('auth-version')) {
        $('auth-version').textContent = `v${String(state.botVersion).replace(/^v/i, '')}`;
      }

      if (state.authenticated) {
        enterApp();
      } else {
        renderAuthScreen();
      }
    } catch {
      renderAuthScreen();
    }
  }

  function enterApp() {
    $('auth-screen').classList.add('hidden');
    $('app-shell').classList.remove('hidden');
    switchView(currentView);
    startStreams();
  }

  function stopStreams() {
    if (sseSource) {
      sseSource.close();
      sseSource = null;
    }
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  async function connectLogStream() {
    if (sseSource) {
      sseSource.close();
      sseSource = null;
    }
    try {
      const { ticket } = await api('/api/auth/sse-ticket', { method: 'POST' });
      sseSource = new EventSource(`/api/logs/stream?ticket=${encodeURIComponent(ticket)}`);
      sseSource.addEventListener('log', (event) => {
        try {
          const entry = JSON.parse(event.data);
          allLogs.push(entry);
          if (allLogs.length > 250) allLogs.shift();
          renderLogs();
        } catch {
          // Ignore malformed event
        }
      });
      sseSource.addEventListener('clear', () => {
        allLogs = [];
        expandedLogIds.clear();
        renderLogs();
      });
      sseSource.onerror = () => {
        // Reconnect gently later if still authenticated
        if (sseSource) {
          sseSource.close();
          sseSource = null;
        }
      };
    } catch {
      // Non-fatal
    }
  }

  function startStreams() {
    stopStreams();
    loadLogs();
    connectLogStream();
    pollTimer = setInterval(() => {
      if (currentView === 'overview') loadOverview();
      if (!sseSource && currentView === 'console') loadLogs();
    }, 4000);
  }

  function updateStatusControls(status) {
    botStatus = status || 'stopped';
    const labelMap = {
      running: 'Running',
      starting: 'Starting',
      stopped: 'Stopped',
      error: 'Error',
    };
    const topStatus = $('topbar-status');
    topStatus.textContent = labelMap[botStatus] || 'Stopped';
    topStatus.className = `status-text ${botStatus}`;

    const toggleBtn = $('header-toggle-btn');
    if (botStatus === 'running' || botStatus === 'starting') {
      toggleBtn.textContent = 'Stop Bot';
      toggleBtn.className = 'btn btn-danger';
    } else {
      toggleBtn.textContent = 'Start Bot';
      toggleBtn.className = 'btn btn-primary';
    }

    const stopBtn = $('ov-stop-btn');
    if (stopBtn) stopBtn.disabled = botStatus === 'stopped';
  }

  async function loadOverview() {
    try {
      const data = await api('/api/overview');
      const { bot, database, config, stats, recentCommands } = data;
      updateStatusControls(bot.status);

      $('sidebar-db-label').textContent = database.connected ? 'Database: MongoDB' : 'Database: Memory mode';

      const dbNotice = $('db-notice');
      if (!database.connected) {
        dbNotice.textContent = database.hasUri
          ? `MongoDB could not be reached (${database.error}). Using temporary memory storage until connection succeeds.`
          : 'Set the DBURI environment variable with your MongoDB URI to persist AppState, economy balances, groups, and bans across restarts.';
        dbNotice.classList.remove('hidden');
      } else {
        dbNotice.classList.add('hidden');
      }

      const errNotice = $('bot-error-notice');
      if (bot.lastError) {
        errNotice.textContent = `Last bot error: ${bot.lastError}`;
        errNotice.classList.remove('hidden');
      } else {
        errNotice.classList.add('hidden');
      }

      $('stat-bot-status').textContent = bot.status.charAt(0).toUpperCase() + bot.status.slice(1);
      $('stat-bot-sub').textContent = `Uptime: ${formatUptime(bot.uptimeMs)}`;
      $('stat-prefix-mode').textContent = config.noPrefix ? 'No-Prefix' : config.prefix || '!';
      $('stat-cmd-count').textContent = `${bot.commandsLoaded} commands loaded`;
      $('stat-users').textContent = String(stats.totalUsers || 0);
      $('stat-banned-users').textContent = `${stats.bannedUsers || 0} banned`;
      $('stat-threads').textContent = String(stats.totalThreads || 0);
      $('stat-banned-threads').textContent = `${stats.bannedThreads || 0} banned`;

      $('snap-uid').textContent = bot.botUid || config.botUid || 'Not signed in';
      $('snap-appstate').textContent = config.appStateSummary?.hasAppState
        ? `${config.appStateSummary.appStateCount} cookies saved`
        : 'Not configured';
      $('snap-nick').textContent = config.botNickname || 'Default';
      $('snap-admins').textContent = `${(config.adminUids || []).length} configured`;
      $('snap-messages').textContent = String(bot.messagesReceived || 0);
      $('snap-commands-run').textContent = String(stats.totalCommands || 0);

      const tbody = $('recent-commands-body');
      tbody.textContent = '';
      if (!recentCommands || recentCommands.length === 0) {
        const tr = el('tr');
        const td = el('td', 'empty-cell', 'No commands executed yet.');
        td.colSpan = 5;
        tr.appendChild(td);
        tbody.appendChild(tr);
      } else {
        for (const row of recentCommands) {
          const tr = el('tr');
          tr.appendChild(el('td', 'mono tabular', formatTime(row.createdAt)));
          tr.appendChild(el('td', 'mono cell-primary', row.command));
          tr.appendChild(el('td', '', row.senderName || row.senderID));
          tr.appendChild(el('td', 'mono', row.threadID));
          const statusClass = row.status === 'ok' ? 'text-ok' : row.status === 'error' ? 'text-err' : 'text-warn';
          tr.appendChild(el('td', statusClass, row.status));
          tbody.appendChild(tr);
        }
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function syncBoolLabel(checkbox) {
    const label = document.querySelector(`[data-bool-for="${checkbox.id}"]`);
    if (!label) return;
    const isChecked = Boolean(checkbox.checked);
    label.textContent = isChecked ? 'true' : 'false';
    label.classList.toggle('is-true', isChecked);
    label.classList.toggle('is-false', !isChecked);
  }

  async function loadConfig() {
    try {
      const { config } = await api('/api/config');
      $('cfg-bot-name').value = config.botName || '';
      $('cfg-prefix').value = config.prefix ?? '!';
      $('cfg-noprefix').checked = Boolean(config.noPrefix);
      $('cfg-admin-uids').value = (config.adminUids || []).join('\n');
      $('cfg-nickname').value = config.botNickname || '';
      $('cfg-welcome').value = config.welcomeMessage || '';
      $('cfg-appstate').value = '';

      document.querySelectorAll('[data-option-key]').forEach((checkbox) => {
        const key = checkbox.dataset.optionKey;
        checkbox.checked = Boolean(config[key]);
        syncBoolLabel(checkbox);
      });

      const sum = config.appStateSummary;
      if (sum && sum.hasAppState) {
        $('appstate-current-summary').textContent = `Saved AppState: ${sum.appStateCount} cookies${sum.cUser ? ` · Account UID ${sum.cUser}` : ''}${sum.hasRequiredCookies ? ' · c_user and xs detected.' : ' · Warning: missing c_user or xs cookie.'}`;
      } else {
        $('appstate-current-summary').textContent =
          'No AppState saved yet. Export cookies as JSON using CookieEditor or C3C FbState.';
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function saveConfiguration(restartAfter = false) {
    try {
      const payload = {
        botName: $('cfg-bot-name').value.trim(),
        prefix: $('cfg-prefix').value.trim(),
        noPrefix: $('cfg-noprefix').checked,
        adminUids: $('cfg-admin-uids').value,
        botNickname: $('cfg-nickname').value.trim(),
        welcomeMessage: $('cfg-welcome').value.trim(),
      };
      document.querySelectorAll('[data-option-key]').forEach((checkbox) => {
        payload[checkbox.dataset.optionKey] = Boolean(checkbox.checked);
      });
      const rawAppState = $('cfg-appstate').value.trim();
      if (rawAppState) payload.appState = rawAppState;

      await api('/api/config', { method: 'POST', body: payload });
      $('cfg-appstate').value = '';
      showToast('Configuration saved.', 'success');
      await loadConfig();

      if (restartAfter) {
        showToast('Restarting bot...', 'info');
        const res = await api('/api/bot/restart', { method: 'POST' });
        updateStatusControls(res.status?.status);
        showToast(res.message || 'Bot restarted.', 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function loadCommands() {
    try {
      const { commands } = await api('/api/commands');
      allCommands = commands || [];
      renderCategoryFilter();
      renderCommands();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderCategoryFilter() {
    const categories = ['All', ...new Set(allCommands.map((c) => c.category))];
    const bar = $('cmd-filter-bar');
    bar.textContent = '';
    for (const cat of categories) {
      const btn = el('button', `seg-btn${activeCategory === cat ? ' active' : ''}`, cat);
      btn.type = 'button';
      btn.addEventListener('click', () => {
        activeCategory = cat;
        renderCategoryFilter();
        renderCommands();
      });
      bar.appendChild(btn);
    }
  }

  function renderCommands() {
    const query = $('cmd-search').value.trim().toLowerCase();
    const filtered = allCommands.filter((c) => {
      if (activeCategory !== 'All' && c.category !== activeCategory) return false;
      if (!query) return true;
      return (
        c.name.toLowerCase().includes(query) ||
        c.category.toLowerCase().includes(query) ||
        c.description.toLowerCase().includes(query) ||
        c.usage.toLowerCase().includes(query)
      );
    });

    const tbody = $('commands-table-body');
    tbody.textContent = '';
    if (filtered.length === 0) {
      const tr = el('tr');
      const td = el('td', 'empty-cell', 'No commands match your filter.');
      td.colSpan = 7;
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    for (const cmd of filtered) {
      const tr = el('tr');
      tr.appendChild(el('td', 'mono cell-primary', cmd.name));
      tr.appendChild(el('td', '', cmd.category));
      tr.appendChild(el('td', 'mono', cmd.usage));
      tr.appendChild(el('td', '', roleLabel(cmd.role)));
      tr.appendChild(el('td', 'num mono', `${cmd.cooldown}s`));
      tr.appendChild(el('td', '', cmd.description));
      tr.appendChild(el('td', 'cell-sub', cmd.file));
      tbody.appendChild(tr);
    }
  }

  function renderQuizSkeleton() {
    const preview = $('quiz-skeleton-preview');
    if (preview) {
      preview.textContent = JSON.stringify(quizSkeleton, null, 2);
    }
    const mcpPreview = $('mcp-config-preview');
    if (mcpPreview) {
      mcpPreview.textContent = JSON.stringify(getMcpClientConfig(), null, 2);
    }
  }

  function getMcpClientConfig() {
    return {
      mcpServers: {
        'messenger-bot-quiz': {
          url: `${window.location.origin}/mcp`,
        },
      },
    };
  }

  function renderQuizStats(stats) {
    const s = stats || {};
    $('quiz-stat-total').textContent = String(s.total || 0);
    $('quiz-stat-easy').textContent = String(s.easy || 0);
    $('quiz-stat-medium').textContent = String(s.medium || 0);
    $('quiz-stat-hard').textContent = String((s.hard || 0) + (s.extreme || 0));
  }

  function renderQuizFilter() {
    const diffs = [
      { key: 'all', label: 'All' },
      { key: 'easy', label: 'Easy' },
      { key: 'medium', label: 'Medium' },
      { key: 'hard', label: 'Hard' },
      { key: 'extreme', label: 'Extreme' },
    ];
    const bar = $('quiz-filter-bar');
    bar.textContent = '';
    for (const d of diffs) {
      const btn = el('button', `seg-btn${activeQuizDifficulty === d.key ? ' active' : ''}`, d.label);
      btn.type = 'button';
      btn.addEventListener('click', () => {
        activeQuizDifficulty = d.key;
        renderQuizFilter();
        renderQuizzes();
      });
      bar.appendChild(btn);
    }
  }

  function renderQuizzes() {
    const query = $('quiz-search').value.trim().toLowerCase();
    const filtered = allQuizzes.filter((q) => {
      if (activeQuizDifficulty !== 'all' && q.difficulty !== activeQuizDifficulty) return false;
      if (!query) return true;
      return (
        q.question.toLowerCase().includes(query) ||
        (q.category || '').toLowerCase().includes(query) ||
        (q.choices || []).some((c) => String(c).toLowerCase().includes(query))
      );
    });

    const tbody = $('quizzes-table-body');
    tbody.textContent = '';
    if (filtered.length === 0) {
      const tr = el('tr');
      const td = el('td', 'empty-cell', 'No quizzes match your filter.');
      td.colSpan = 5;
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
    for (const q of filtered) {
      const tr = el('tr');
      const qCell = el('td');
      qCell.appendChild(el('div', 'cell-primary', q.question));
      const choiceText = (q.choices || [])
        .map((c, idx) => `${letters[idx] || idx + 1}) ${c}`)
        .join(' · ');
      qCell.appendChild(el('div', 'cell-sub', choiceText));
      tr.appendChild(qCell);

      tr.appendChild(el('td', 'mono', q.difficulty || 'easy'));
      tr.appendChild(el('td', '', q.category || 'General'));
      const ansLetter = letters[q.answerIndex] || String((q.answerIndex || 0) + 1);
      const ansText = (q.choices || [])[q.answerIndex] || '';
      tr.appendChild(el('td', 'text-ok', `${ansLetter}: ${ansText}`));

      const act = el('td', 'num');
      const delBtn = el('button', 'btn btn-danger-outline btn-sm', 'Delete');
      delBtn.type = 'button';
      delBtn.addEventListener('click', async () => {
        try {
          await api(`/api/quizzes/${encodeURIComponent(q._id)}`, { method: 'DELETE' });
          showToast('Quiz deleted.', 'success');
          loadQuizzes();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
      act.appendChild(delBtn);
      tr.appendChild(act);
      tbody.appendChild(tr);
    }
  }

  async function loadQuizzes() {
    try {
      const data = await api('/api/quizzes');
      allQuizzes = data.quizzes || [];
      if (data.skeleton) quizSkeleton = data.skeleton;
      renderQuizSkeleton();
      renderQuizStats(data.stats);
      renderQuizFilter();
      renderQuizzes();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function formatTrackTime(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  }

  async function previewSongTrack(track) {
    try {
      showToast(`Loading preview for "${track.title}"...`, 'info');
      const res = await fetch('/api/song/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({ track }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Preview failed (${res.status}).`);
      }
      const blob = await res.blob();
      if (currentAudioObjectUrl) URL.revokeObjectURL(currentAudioObjectUrl);
      currentAudioObjectUrl = URL.createObjectURL(blob);

      const audio = $('song-audio');
      audio.src = currentAudioObjectUrl;
      $('song-player-title').textContent = `${track.title} — ${track.artist}`;
      $('song-player-meta').textContent = `${track.label} · ${formatTrackTime(track.durationSec)}`;
      $('song-player-panel').classList.remove('hidden');
      audio.play().catch(() => {});
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function sendTestSong(track) {
    const threadID = $('song-thread-id').value.trim();
    if (!threadID) {
      showToast('Enter a GC Thread ID first to send a test song.', 'error');
      $('song-thread-id').focus();
      return;
    }
    try {
      showToast(`Sending "${track.title}" to ${threadID}...`, 'info');
      const res = await api('/api/song/send-test', {
        method: 'POST',
        body: { threadID, track },
      });
      const mb = ((res.sizeBytes || 0) / (1024 * 1024)).toFixed(2);
      showToast(`Sent "${track.title}" (${mb} MB) to ${threadID}.`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderSongResults(results) {
    $('song-result-count').textContent = String((results || []).length);
    const tbody = $('song-results-body');
    tbody.textContent = '';

    if (!results || results.length === 0) {
      const tr = el('tr');
      const td = el('td', 'empty-cell', 'No matching songs found.');
      td.colSpan = 4;
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    for (const track of results) {
      const tr = el('tr');
      const infoTd = el('td');
      const wrap = el('div', 'song-track-cell');
      if (track.artworkUrl) {
        const img = el('img', 'song-art');
        img.src = track.artworkUrl;
        img.alt = '';
        wrap.appendChild(img);
      }
      const meta = el('div');
      meta.appendChild(el('div', 'cell-primary', track.title));
      meta.appendChild(el('div', 'cell-sub', track.album ? `${track.artist} · ${track.album}` : track.artist));
      wrap.appendChild(meta);
      infoTd.appendChild(wrap);
      tr.appendChild(infoTd);

      tr.appendChild(el('td', 'mono', track.label || track.source));
      tr.appendChild(el('td', 'num mono', formatTrackTime(track.durationSec)));

      const actTd = el('td', 'num');
      const acts = el('div', 'song-actions');
      const playBtn = el('button', 'btn btn-secondary btn-sm', 'Preview');
      playBtn.type = 'button';
      playBtn.addEventListener('click', () => previewSongTrack(track));
      const sendBtn = el('button', 'btn btn-primary btn-sm', 'Send to GC');
      sendBtn.type = 'button';
      sendBtn.addEventListener('click', () => sendTestSong(track));
      acts.appendChild(playBtn);
      acts.appendChild(sendBtn);
      actTd.appendChild(acts);
      tr.appendChild(actTd);

      tbody.appendChild(tr);
    }
  }

  let eventPreviewCtx = { prefix: '!', botName: 'Mint Bot' };

  function fillEventPreview(template, vars) {
    let out = String(template || '');
    for (const [k, v] of Object.entries(vars)) {
      out = out.replace(new RegExp(`\\{${k}\\}`, 'gi'), String(v));
    }
    return out.trim() || '(empty message)';
  }

  function renderEventPreviews() {
    const vars = {
      names: 'Alex, Sam',
      name: 'Alex',
      actor: 'Jordan',
      group: 'Study Group',
      prefix: eventPreviewCtx.prefix,
      botName: eventPreviewCtx.botName,
      count: '12',
    };
    const wEl = $('ev-welcome-preview');
    const lEl = $('ev-leave-preview');
    const kEl = $('ev-kick-preview');
    if (wEl) wEl.textContent = fillEventPreview($('ev-welcome-msg').value, vars);
    if (lEl) lEl.textContent = fillEventPreview($('ev-leave-msg').value, vars);
    if (kEl) kEl.textContent = fillEventPreview($('ev-kick-msg').value, vars);
  }

  async function toggleThreadProtection(threadID, patch, label) {
    try {
      await api(`/api/threads/${encodeURIComponent(threadID)}/protections`, {
        method: 'POST',
        body: patch,
      });
      showToast(label, 'success');
      loadEvents();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderEventThreads(threads) {
    const list = Array.isArray(threads) ? threads : [];
    $('events-threads-count').textContent = String(list.length);
    const tbody = $('events-threads-body');
    tbody.textContent = '';

    if (list.length === 0) {
      const tr = el('tr');
      const td = el('td', 'empty-cell', 'No group chats recorded yet.');
      td.colSpan = 4;
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    for (const t of list) {
      const tr = el('tr');

      const nameTd = el('td');
      nameTd.appendChild(el('div', 'cell-primary', t.name || 'Group Chat'));
      nameTd.appendChild(el('div', 'cell-sub mono', t.threadID));
      tr.appendChild(nameTd);

      const ignoredCount = Array.isArray(t.antiLeaveIgnored) ? t.antiLeaveIgnored.length : 0;
      const alText = t.antiLeaveEnabled
        ? `On (${ignoredCount} ignored)`
        : 'Off';
      tr.appendChild(el('td', 'mono', alText));

      const lockedCount =
        t.lockedNicknames && typeof t.lockedNicknames === 'object'
          ? Object.keys(t.lockedNicknames).length
          : 0;
      const anText = t.antiNickEnabled
        ? `Locked (${lockedCount})`
        : 'Unlocked';
      tr.appendChild(el('td', 'mono', anText));

      const actTd = el('td', 'num');
      const acts = el('div', 'song-actions');

      const alBtn = el(
        'button',
        t.antiLeaveEnabled ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm',
        t.antiLeaveEnabled ? 'Disable anti-leave' : 'Enable anti-leave'
      );
      alBtn.type = 'button';
      alBtn.addEventListener('click', () =>
        toggleThreadProtection(
          t.threadID,
          { antiLeaveEnabled: !t.antiLeaveEnabled },
          `Anti-leave ${!t.antiLeaveEnabled ? 'enabled' : 'disabled'} for ${t.name || t.threadID}.`
        )
      );
      acts.appendChild(alBtn);

      if (t.antiNickEnabled) {
        const anBtn = el('button', 'btn btn-danger-outline btn-sm', 'Unlock nicks');
        anBtn.type = 'button';
        anBtn.addEventListener('click', () =>
          toggleThreadProtection(
            t.threadID,
            { antiNickEnabled: false },
            `Unlocked nicknames for ${t.name || t.threadID}.`
          )
        );
        acts.appendChild(anBtn);
      }

      actTd.appendChild(acts);
      tr.appendChild(actTd);
      tbody.appendChild(tr);
    }
  }

  async function loadEvents() {
    try {
      const [cfgData, thrData] = await Promise.all([api('/api/config'), api('/api/threads')]);
      const cfg = cfgData.config || {};
      eventPreviewCtx = {
        prefix: cfg.noPrefix ? '' : cfg.prefix || '!',
        botName: cfg.botName || 'Mint Bot',
      };
      $('ev-welcome-enabled').checked = cfg.memberWelcomeEnabled !== false;
      $('ev-welcome-msg').value =
        cfg.memberWelcomeMessage || 'Welcome to {group}, {names}! Use {prefix}help to see commands and games.';
      $('ev-leave-enabled').checked = cfg.memberLeaveEnabled !== false;
      $('ev-leave-msg').value = cfg.memberLeaveMessage || '{name} left {group}.';
      $('ev-kick-msg').value = cfg.memberKickMessage || '{name} was removed from {group} by {actor}.';
      $('ev-bot-welcome-msg').value = cfg.welcomeMessage || '';
      renderEventPreviews();
      renderEventThreads(thrData.threads || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function saveEvents(e) {
    if (e) e.preventDefault();
    try {
      await api('/api/config', {
        method: 'POST',
        body: {
          memberWelcomeEnabled: $('ev-welcome-enabled').checked,
          memberWelcomeMessage: $('ev-welcome-msg').value.trim(),
          memberLeaveEnabled: $('ev-leave-enabled').checked,
          memberLeaveMessage: $('ev-leave-msg').value.trim(),
          memberKickMessage: $('ev-kick-msg').value.trim(),
          welcomeMessage: $('ev-bot-welcome-msg').value.trim(),
        },
      });
      showToast('Event messages saved.', 'success');
      renderEventPreviews();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  let aiPresets = {};
  let currentVoiceObjectUrl = '';

  function populateAiVoices(voices, selectedId) {
    const select = $('ai-voice');
    if (!select) return;
    select.textContent = '';
    const list =
      Array.isArray(voices) && voices.length > 0
        ? voices
        : [{ id: 'ava', label: 'Ava (US Female — Warm & natural)' }];
    for (const v of list) {
      const opt = el('option', '', v.label || v.id);
      opt.value = v.id;
      if (v.id === selectedId) opt.selected = true;
      select.appendChild(opt);
    }
  }

  function populateAiModels(models, selectedId) {
    const select = $('ai-model');
    select.textContent = '';
    const list = Array.isArray(models) && models.length > 0 ? models : [];
    let found = false;
    for (const m of list) {
      const id = typeof m === 'string' ? m : m.id;
      const label = typeof m === 'string' ? m : m.label || m.id;
      const opt = el('option', '', label);
      opt.value = id;
      if (id === selectedId) {
        opt.selected = true;
        found = true;
      }
      select.appendChild(opt);
    }
    if (selectedId && !found) {
      const opt = el('option', '', selectedId);
      opt.value = selectedId;
      opt.selected = true;
      select.insertBefore(opt, select.firstChild);
    }
  }

  function applyAiState(ai) {
    if (!ai) return;
    $('ai-enabled').checked = ai.aiEnabled !== false;
    $('ai-name').value = ai.aiName || 'Zuki';
    $('ai-length').value = ai.aiReplyLength || 'short';
    $('ai-continuous-mode').value = 'reply';
    $('ai-temperature').value = String(ai.aiTemperature ?? 0.85);
    $('ai-personality').value = ai.aiPersonality || '';
    if ($('ai-voice') && ai.aiVoice) $('ai-voice').value = ai.aiVoice;
    $('ai-api-key').value = '';

    if (ai.hasAiApiKey) {
      $('ai-key-status').textContent = `Saved (${ai.aiApiKeyHint})`;
      $('ai-key-hint').textContent = `Key source: ${ai.aiApiKeySource === 'database' ? 'Database' : 'Environment'} (${ai.aiApiKeyHint}). Leave blank to keep it.`;
    } else {
      $('ai-key-status').textContent = 'Not configured';
      $('ai-key-hint').textContent = 'Enter a Groq API key (starts with gsk_) and click Save AI settings.';
    }
  }

  async function loadAiConfig() {
    try {
      const data = await api('/api/ai/config');
      aiPresets = data.presets || {};
      populateAiModels(data.models || [], data.ai?.aiModel || 'llama-3.3-70b-versatile');
      populateAiVoices(data.voices || [], data.ai?.aiVoice || 'ava');
      applyAiState(data.ai);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function saveAiConfig(e) {
    if (e) e.preventDefault();
    try {
      const payload = {
        aiEnabled: $('ai-enabled').checked,
        aiName: $('ai-name').value.trim() || 'Zuki',
        aiReplyLength: $('ai-length').value,
        aiContinuousMode: $('ai-continuous-mode').value,
        aiTemperature: Number($('ai-temperature').value),
        aiPersonality: $('ai-personality').value.trim(),
        aiModel: $('ai-model').value,
        aiVoice: $('ai-voice').value,
      };
      const typedKey = $('ai-api-key').value.trim();
      if (typedKey) payload.aiApiKey = typedKey;

      const res = await api('/api/ai/config', { method: 'POST', body: payload });
      applyAiState(res.ai);
      showToast('Zuki AI settings saved.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function refreshAiModels() {
    const btn = $('ai-refresh-models-btn');
    btn.disabled = true;
    btn.textContent = 'Loading...';
    try {
      const currentModel = $('ai-model').value;
      const typedKey = $('ai-api-key').value.trim();
      const res = await api('/api/ai/models', {
        method: 'POST',
        body: typedKey ? { apiKey: typedKey } : {},
      });
      populateAiModels(res.models || [], currentModel);
      showToast(`Loaded ${(res.models || []).length} Groq model(s).`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Refresh models';
    }
  }

  async function clearAiKey() {
    try {
      const res = await api('/api/ai/key', { method: 'DELETE' });
      applyAiState(res.ai);
      showToast('Saved Groq API key cleared.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function runAiTest(e) {
    e.preventDefault();
    const btn = $('ai-test-btn');
    btn.disabled = true;
    btn.textContent = 'Testing...';
    $('ai-test-meta').textContent = '';
    try {
      const payload = {
        aiName: $('ai-name').value.trim() || 'Zuki',
        aiPersonality: $('ai-personality').value.trim(),
        aiReplyLength: $('ai-length').value,
        aiModel: $('ai-model').value,
        aiTemperature: Number($('ai-temperature').value),
        speakerName: $('ai-test-speaker').value.trim() || 'Alex',
        prompt: $('ai-test-prompt').value.trim(),
      };
      const typedKey = $('ai-api-key').value.trim();
      if (typedKey) payload.apiKey = typedKey;

      const res = await api('/api/ai/test', { method: 'POST', body: payload });
      $('ai-test-output').textContent = res.text || '';
      $('ai-test-meta').textContent = `${res.model} · ${res.topic} · ${res.latencyMs}ms`;
      $('ai-test-output-box').classList.remove('hidden');
      showToast('Groq test succeeded.', 'success');
    } catch (err) {
      $('ai-test-output').textContent = `Error: ${err.message}`;
      $('ai-test-output-box').classList.remove('hidden');
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Test Zuki';
    }
  }

  async function testAiVoice() {
    const btn = $('ai-voice-test-btn');
    btn.disabled = true;
    btn.textContent = 'Generating...';
    try {
      const selectedVoice = $('ai-voice').value;
      const aiLabel = $('ai-name').value.trim() || 'Zuki';
      const isFilipinoBase = selectedVoice === 'blessica' || selectedVoice === 'angelo';
      const payload = {
        voice: selectedVoice,
        text: isFilipinoBase
          ? `Kumusta! Ako si ${aiLabel}. Handa na ang boses ko para sa Messenger.`
          : `Hey! I am ${aiLabel}. This voice is ready for Messenger.`,
      };

      const res = await fetch('/api/ai/voice-test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Voice test failed (${res.status}).`);
      }
      const detectedLang = res.headers.get('X-Zuki-Language') || 'en';
      const edgeVoice = res.headers.get('X-Zuki-Edge-Voice') || selectedVoice;
      const blob = await res.blob();
      if (currentVoiceObjectUrl) URL.revokeObjectURL(currentVoiceObjectUrl);
      currentVoiceObjectUrl = URL.createObjectURL(blob);
      const audio = $('ai-voice-audio');
      audio.src = currentVoiceObjectUrl;
      $('ai-voice-player-box').classList.remove('hidden');
      audio.play().catch(() => {});
      showToast(`Previewing ${edgeVoice} (auto-lang: ${detectedLang}).`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Test voice';
    }
  }

  async function loadBans() {
    try {
      const { users, threads } = await api('/api/bans');
      $('ban-user-count').textContent = String((users || []).length);
      $('ban-thread-count').textContent = String((threads || []).length);

      const uBody = $('banned-users-body');
      uBody.textContent = '';
      if (!users || users.length === 0) {
        const tr = el('tr');
        const td = el('td', 'empty-cell', 'No banned users.');
        td.colSpan = 3;
        tr.appendChild(td);
        uBody.appendChild(tr);
      } else {
        for (const u of users) {
          const tr = el('tr');
          const info = el('td');
          info.appendChild(el('div', 'cell-primary', u.name || 'User'));
          info.appendChild(el('div', 'cell-sub', u.uid));
          tr.appendChild(info);
          tr.appendChild(el('td', '', u.banReason || 'No reason'));
          const act = el('td', 'num');
          const btn = el('button', 'btn btn-secondary btn-sm', 'Unban');
          btn.type = 'button';
          btn.addEventListener('click', () => unban('user', u.uid));
          act.appendChild(btn);
          tr.appendChild(act);
          uBody.appendChild(tr);
        }
      }

      const tBody = $('banned-threads-body');
      tBody.textContent = '';
      if (!threads || threads.length === 0) {
        const tr = el('tr');
        const td = el('td', 'empty-cell', 'No banned group chats.');
        td.colSpan = 3;
        tr.appendChild(td);
        tBody.appendChild(tr);
      } else {
        for (const t of threads) {
          const tr = el('tr');
          const info = el('td');
          info.appendChild(el('div', 'cell-primary', t.name || 'Group Chat'));
          info.appendChild(el('div', 'cell-sub', t.threadID));
          tr.appendChild(info);
          tr.appendChild(el('td', '', t.banReason || 'No reason'));
          const act = el('td', 'num');
          const btn = el('button', 'btn btn-secondary btn-sm', 'Unban');
          btn.type = 'button';
          btn.addEventListener('click', () => unban('group', t.threadID));
          act.appendChild(btn);
          tr.appendChild(act);
          tBody.appendChild(tr);
        }
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function unban(type, id) {
    try {
      await api(`/api/bans/${encodeURIComponent(type)}/${encodeURIComponent(id)}`, { method: 'DELETE' });
      showToast(`Unbanned ${type} ${id}.`, 'success');
      loadBans();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function loadEconomy() {
    try {
      const sort = $('eco-sort').value || 'wealth';
      const [usersRes, threadsRes] = await Promise.all([
        api(`/api/users?sort=${encodeURIComponent(sort)}`),
        api('/api/threads'),
      ]);

      const uBody = $('users-table-body');
      uBody.textContent = '';
      const users = usersRes.users || [];
      if (users.length === 0) {
        const tr = el('tr');
        const td = el('td', 'empty-cell', 'No players tracked yet.');
        td.colSpan = 6;
        tr.appendChild(td);
        uBody.appendChild(tr);
      } else {
        for (const u of users) {
          const tr = el('tr');
          const nameCell = el('td');
          nameCell.appendChild(el('div', 'cell-primary', u.name || 'User'));
          nameCell.appendChild(el('div', 'cell-sub', u.uid));
          tr.appendChild(nameCell);
          tr.appendChild(el('td', 'num mono', `Lv.${u.level || 1}`));
          tr.appendChild(el('td', 'num mono', formatMoney(u.balance || 0)));
          tr.appendChild(el('td', 'num mono', formatMoney(u.bank || 0)));
          tr.appendChild(el('td', 'num mono', `${u.wins || 0} / ${u.losses || 0}`));

          const adj = el('td', 'num');
          const wrap = el('div', 'inline-edit');
          const input = el('input');
          input.type = 'number';
          input.min = '0';
          input.value = String(Math.floor(u.balance || 0));
          const btn = el('button', 'btn btn-secondary btn-sm', 'Set');
          btn.type = 'button';
          btn.addEventListener('click', async () => {
            try {
              await api(`/api/users/${encodeURIComponent(u.uid)}/balance`, {
                method: 'POST',
                body: { balance: Number(input.value) },
              });
              showToast(`Updated wallet for ${u.name}.`, 'success');
              loadEconomy();
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
          wrap.appendChild(input);
          wrap.appendChild(btn);
          adj.appendChild(wrap);
          tr.appendChild(adj);
          uBody.appendChild(tr);
        }
      }

      const tBody = $('threads-table-body');
      tBody.textContent = '';
      const threads = threadsRes.threads || [];
      if (threads.length === 0) {
        const tr = el('tr');
        const td = el('td', 'empty-cell', 'No group chats tracked yet.');
        td.colSpan = 6;
        tr.appendChild(td);
        tBody.appendChild(tr);
      } else {
        for (const t of threads) {
          const tr = el('tr');
          tr.appendChild(el('td', 'cell-primary', t.name || 'Group Chat'));
          tr.appendChild(el('td', 'mono', t.threadID));
          tr.appendChild(el('td', 'num mono', String(t.messageCount || 0)));
          tr.appendChild(el('td', t.autoNicknameSet ? 'text-ok' : '', t.autoNicknameSet ? 'Set' : 'Pending'));
          tr.appendChild(el('td', t.welcomeSent ? 'text-ok' : '', t.welcomeSent ? 'Sent' : 'No'));

          const pCell = el('td');
          const wrap = el('div', 'inline-edit');
          const input = el('input');
          input.type = 'text';
          input.maxLength = 6;
          input.placeholder = 'Default';
          input.value = t.prefixOverride || '';
          const btn = el('button', 'btn btn-secondary btn-sm', 'Save');
          btn.type = 'button';
          btn.addEventListener('click', async () => {
            try {
              await api(`/api/threads/${encodeURIComponent(t.threadID)}/prefix`, {
                method: 'POST',
                body: { prefixOverride: input.value.trim() },
              });
              showToast('Group prefix updated.', 'success');
              loadEconomy();
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
          wrap.appendChild(input);
          wrap.appendChild(btn);
          pCell.appendChild(wrap);
          tr.appendChild(pCell);
          tBody.appendChild(tr);
        }
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function loadLogs() {
    try {
      const { logs } = await api('/api/logs');
      allLogs = logs || [];
      renderLogs();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function matchesLogSource(entry, sourceFilter) {
    if (!sourceFilter || sourceFilter === 'all') return true;
    const src = String(entry.source || '').toLowerCase();
    if (sourceFilter === 'pm') {
      return src === 'pm' || entry.data?.chatType === 'pm' || entry.data?.isSingleUser === true;
    }
    if (sourceFilter === 'system') {
      return !['receive', 'sent', 'event', 'command'].includes(src);
    }
    return src === sourceFilter;
  }

  function renderLogs() {
    const level = $('log-filter')?.value || 'all';
    const sourceFilter = $('log-source-filter')?.value || 'all';
    const box = $('log-stream');
    const wasNearBottom =
      box.scrollHeight <= box.clientHeight + 20 ||
      box.scrollHeight - box.scrollTop - box.clientHeight < 60;
    box.textContent = '';

    const list = allLogs.filter(
      (entry) => (level === 'all' || entry.level === level) && matchesLogSource(entry, sourceFilter)
    );
    if (list.length === 0) {
      box.appendChild(el('div', 'log-msg', 'No log entries yet.'));
      return;
    }

    for (const entry of list) {
      const hasJson = entry.data !== undefined && entry.data !== null;
      const isExpanded = hasJson && (expandAllJson || expandedLogIds.has(entry.id));

      const wrapper = el('div', 'log-entry');
      const row = el('div', 'log-line');
      row.appendChild(el('span', 'log-time', formatTime(entry.timestamp)));
      row.appendChild(el('span', `log-level ${entry.level}`, String(entry.level || 'info').toUpperCase()));
      row.appendChild(el('span', `log-source source-${entry.source || 'system'}`, entry.source));

      const msgWrap = el('div', 'log-msg-wrap');
      msgWrap.appendChild(el('span', 'log-msg', entry.message));
      if (hasJson) {
        const actions = el('span', 'log-json-actions');
        const toggleBtn = el('button', 'log-mini-btn', isExpanded ? 'Hide JSON' : 'View JSON');
        toggleBtn.type = 'button';
        toggleBtn.addEventListener('click', () => {
          if (expandAllJson) {
            expandAllJson = false;
            $('log-json-toggle').textContent = 'Expand JSON: Off';
          }
          if (expandedLogIds.has(entry.id)) expandedLogIds.delete(entry.id);
          else expandedLogIds.add(entry.id);
          renderLogs();
        });
        const copyBtn = el('button', 'log-mini-btn', 'Copy JSON');
        copyBtn.type = 'button';
        copyBtn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(JSON.stringify(entry.data, null, 2));
            showToast('JSON copied to clipboard.', 'success');
          } catch {
            showToast('Could not copy JSON.', 'error');
          }
        });
        actions.appendChild(toggleBtn);
        actions.appendChild(copyBtn);
        msgWrap.appendChild(actions);
      }

      row.appendChild(msgWrap);
      wrapper.appendChild(row);

      if (isExpanded) {
        const pre = el('pre', 'log-json', JSON.stringify(entry.data, null, 2));
        wrapper.appendChild(pre);
      }
      box.appendChild(wrapper);
    }

    if (wasNearBottom) {
      box.scrollTop = box.scrollHeight;
    }
  }

  // Event bindings
  $('auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = $('auth-error');
    errEl.classList.add('hidden');
    const passcode = $('auth-passcode').value.trim();

    try {
      const data = await api('/api/auth/login', { method: 'POST', body: { passcode } });
      authToken = data.token;
      enterApp();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  });

  $('logout-btn').addEventListener('click', async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore
    }
    authToken = '';
    stopStreams();
    await initAuth();
  });

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  document.querySelectorAll('[data-jump]').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.jump));
  });

  document.querySelectorAll('[data-option-key]').forEach((checkbox) => {
    checkbox.addEventListener('change', () => syncBoolLabel(checkbox));
  });

  $('header-toggle-btn').addEventListener('click', async () => {
    const action = botStatus === 'running' || botStatus === 'starting' ? 'stop' : 'start';
    try {
      const res = await api(`/api/bot/${action}`, { method: 'POST' });
      updateStatusControls(res.status?.status);
      showToast(res.message || `Bot ${action}ed.`, 'success');
      if (currentView === 'overview') loadOverview();
    } catch (err) {
      showToast(err.message, 'error');
      loadOverview();
    }
  });

  $('header-restart-btn').addEventListener('click', async () => {
    try {
      showToast('Restarting bot...', 'info');
      const res = await api('/api/bot/restart', { method: 'POST' });
      updateStatusControls(res.status?.status);
      showToast(res.message || 'Bot restarted.', 'success');
      loadOverview();
    } catch (err) {
      showToast(err.message, 'error');
      loadOverview();
    }
  });

  $('ov-stop-btn').addEventListener('click', async () => {
    try {
      const res = await api('/api/bot/stop', { method: 'POST' });
      updateStatusControls(res.status?.status);
      showToast(res.message || 'Bot stopped.', 'success');
      loadOverview();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  $('ov-refresh-btn').addEventListener('click', loadOverview);
  $('quiz-refresh-btn').addEventListener('click', loadQuizzes);
  $('quiz-search').addEventListener('input', renderQuizzes);
  $('eco-refresh-btn').addEventListener('click', loadEconomy);
  $('eco-sort').addEventListener('change', loadEconomy);
  $('cmd-search').addEventListener('input', renderCommands);
  $('log-filter').addEventListener('change', renderLogs);
  $('log-source-filter').addEventListener('change', renderLogs);
  $('log-json-toggle').addEventListener('click', () => {
    expandAllJson = !expandAllJson;
    $('log-json-toggle').textContent = expandAllJson ? 'Expand JSON: On' : 'Expand JSON: Off';
    renderLogs();
  });

  $('quiz-copy-skeleton-btn').addEventListener('click', async () => {
    const text = JSON.stringify(quizSkeleton, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      showToast('Quiz JSON skeleton copied to clipboard.', 'success');
    } catch {
      $('quiz-json-input').value = text;
      $('quiz-json-input').focus();
      $('quiz-json-input').select();
      showToast('Skeleton inserted into the editor (copy manually).', 'info');
    }
  });

  $('mcp-copy-config-btn').addEventListener('click', async () => {
    const text = JSON.stringify(getMcpClientConfig(), null, 2);
    try {
      await navigator.clipboard.writeText(text);
      showToast('MCP client config copied to clipboard.', 'success');
    } catch {
      showToast('Copy the MCP config manually from the preview box.', 'info');
    }
  });

  $('quiz-file-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      $('quiz-json-input').value = text;
      $('quiz-import-note').textContent = `Loaded ${file.name}. Click Save quizzes to DB.`;
    } catch {
      showToast('Could not read JSON file.', 'error');
    }
  });

  $('quiz-import-btn').addEventListener('click', async () => {
    const rawJson = $('quiz-json-input').value.trim();
    if (!rawJson) {
      showToast('Paste quiz JSON or upload a .json file first.', 'error');
      return;
    }
    try {
      const res = await api('/api/quizzes/import', { method: 'POST', body: { rawJson } });
      const msg = `Saved ${res.inserted} quiz(zes)${res.skipped ? `, skipped ${res.skipped} duplicate(s)` : ''}${res.errors?.length ? `, ${res.errors.length} error(s)` : ''}.`;
      $('quiz-import-note').textContent = res.errors?.length ? `${msg} First error: ${res.errors[0]}` : msg;
      showToast(msg, res.inserted > 0 ? 'success' : 'info');
      if (res.inserted > 0) $('quiz-json-input').value = '';
      loadQuizzes();
    } catch (err) {
      $('quiz-import-note').textContent = err.message;
      showToast(err.message, 'error');
    }
  });

  $('reload-cmds-btn').addEventListener('click', async () => {
    try {
      const res = await api('/api/commands/reload', { method: 'POST' });
      allCommands = res.commands || [];
      renderCategoryFilter();
      renderCommands();
      showToast(`Reloaded ${res.count} commands.`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  $('config-form').addEventListener('submit', (e) => {
    e.preventDefault();
    saveConfiguration(false);
  });

  $('save-restart-btn').addEventListener('click', () => saveConfiguration(true));

  $('clear-appstate-btn').addEventListener('click', async () => {
    try {
      await api('/api/config/appstate', { method: 'DELETE' });
      showToast('Saved AppState cleared and bot stopped.', 'success');
      loadConfig();
      loadOverview();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  $('cfg-appstate-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      $('cfg-appstate').value = text;
      $('appstate-file-note').textContent = `Loaded ${file.name}. Click Save configuration to store it.`;
    } catch {
      showToast('Could not read file.', 'error');
    }
  });

  $('song-search-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const query = $('song-query').value.trim();
    const source = $('song-source').value;
    if (!query) return;
    const btn = $('song-search-btn');
    btn.disabled = true;
    btn.textContent = 'Searching...';
    try {
      const res = await api('/api/song/search', {
        method: 'POST',
        body: { query, source },
      });
      renderSongResults(res.results || []);
      showToast(`Found ${(res.results || []).length} track(s).`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Search';
    }
  });

  $('events-form').addEventListener('submit', saveEvents);
  $('events-save-top-btn').addEventListener('click', () => saveEvents());
  ['ev-welcome-msg', 'ev-leave-msg', 'ev-kick-msg'].forEach((id) => {
    $(id).addEventListener('input', renderEventPreviews);
  });

  $('ai-form').addEventListener('submit', saveAiConfig);
  $('ai-save-top-btn').addEventListener('click', () => saveAiConfig());
  $('ai-refresh-models-btn').addEventListener('click', refreshAiModels);
  $('ai-voice-test-btn').addEventListener('click', testAiVoice);
  $('ai-clear-key-btn').addEventListener('click', clearAiKey);
  $('ai-test-form').addEventListener('submit', runAiTest);
  document.querySelectorAll('[data-ai-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = aiPresets[btn.dataset.aiPreset];
      if (preset) {
        $('ai-personality').value = preset;
        showToast(`Applied ${btn.dataset.aiPreset} preset. Click Save to keep it.`, 'info');
      }
    });
  });

  $('ban-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const type = $('ban-type').value;
    const targetId = $('ban-target').value.trim();
    const reason = $('ban-reason').value.trim();
    try {
      await api('/api/bans', { method: 'POST', body: { type, targetId, reason } });
      $('ban-target').value = '';
      $('ban-reason').value = '';
      showToast(`Banned ${type} ${targetId}.`, 'success');
      loadBans();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  $('clear-logs-btn').addEventListener('click', async () => {
    try {
      await api('/api/logs', { method: 'DELETE' });
      allLogs = [];
      expandedLogIds.clear();
      renderLogs();
      showToast('Logs cleared.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Boot
  initAuth();
})();
