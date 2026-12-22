import { WORLD_SIZE, RANKS, ACTIVITIES, BUILDINGS, BUILDING_CATEGORIES } from './data.js';
import {
  loadState,
  saveState,
  getRankForXp,
  getNextRank,
  getActivityLevel,
  isBuffActive,
  getGranaryCapacity,
  getUsedGranary,
  getStockpileCapacity,
  getUsedStockpile,
  getPopularity,
  getWorkerStats,
  canAffordBuilding,
  payBuildingCost,
  formatCost,
  hasClaimableQuest,
  isTileOccupied,
  canPlaceBuilding,
  tickProduction,
  getBuildingReadyCount,
  collectBuildingOutput,
  getTodayMinutes,
  getLast7DaysMinutes,
  getStreakDays,
  recordActivitySession
} from './state.js';
import { renderCastle, gridToScreen, screenToGrid } from './isoRenderer.js';
import { createModals } from './modals.js';

// === GLOBAL APP STATE ===
let state = loadState();
let activeView = 'tracker';
let selectedActivityId = ACTIVITIES[0].id;
let selectedBuildCategory = 'wirtschaft';
let buildDrawerOpen = false;

// Persistent timestamp-based timer (survives screen lock & reload)
const TIMER_KEY = 'burgchronik_timer_v1';
function loadTimer() {
  try {
    const raw = localStorage.getItem(TIMER_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { running: false, activityId: ACTIVITIES[0].id, accumulatedSec: 0, startedAt: null };
}
function saveTimer() {
  try { localStorage.setItem(TIMER_KEY, JSON.stringify(timer)); } catch {}
}
let timer = loadTimer();
if (timer.activityId) selectedActivityId = timer.activityId;

function getTimerElapsedSec() {
  if (!timer.running || !timer.startedAt) return timer.accumulatedSec || 0;
  return (timer.accumulatedSec || 0) + Math.max(0, Math.floor((Date.now() - timer.startedAt) / 1000));
}

// Castle camera & UI state
const cam = { x: 0, y: 0, zoom: 1.0, initialized: false };
const castleUi = {
  buildModeType: null,
  movingUid: null,
  selectedUid: null,
  preview: null,
  showLabels: false,
  quickMoveMode: false
};

// === DOM REFS ===
const els = {
  rankCrest: document.getElementById('rank-crest'),
  rankName: document.getElementById('rank-name'),
  rankMapSize: document.getElementById('rank-map-size'),
  topRankBtn: document.getElementById('top-rank-btn'),
  topBuffPill: document.getElementById('top-buff-pill'),
  resGold: document.querySelector('#res-gold span'),
  resGranary: document.querySelector('#res-granary span'),
  resGranaryBtn: document.getElementById('res-granary'),
  resStockpile: document.querySelector('#res-stockpile span'),
  resStockpileBtn: document.getElementById('res-stockpile'),
  toast: document.getElementById('toast'),

  // Tracker
  dailyGoalLabel: document.getElementById('daily-goal-label'),
  dailyGoalFill: document.getElementById('daily-goal-fill'),
  weekChart: document.getElementById('week-chart'),
  streakBadge: document.getElementById('streak-badge'),
  timerDisplay: document.getElementById('timer-display'),
  timerSub: document.getElementById('timer-sub'),
  activeActBadge: document.getElementById('active-act-badge'),
  btnTimerToggle: document.getElementById('btn-timer-toggle'),
  btnTimerFinish: document.getElementById('btn-timer-finish'),
  btnTimerReset: document.getElementById('btn-timer-reset'),
  btnManualLog: document.getElementById('btn-manual-log'),
  activityGrid: document.getElementById('activity-grid'),
  xpLabel: document.getElementById('xp-label'),
  nextRankInfo: document.getElementById('next-rank-info'),
  xpBarFill: document.getElementById('xp-bar-fill'),
  sessionList: document.getElementById('session-list'),
  btnOpenBackup: document.getElementById('btn-open-backup'),

  // Castle
  canvas: document.getElementById('castle-canvas'),
  buildBanner: document.getElementById('build-banner'),
  buildBannerText: document.getElementById('build-banner-text'),
  btnCancelBuild: document.getElementById('btn-cancel-build'),
  buildDrawer: document.getElementById('build-drawer'),
  catTabs: document.getElementById('cat-tabs'),
  buildStrip: document.getElementById('build-strip'),
  btnZoomIn: document.getElementById('btn-zoom-in'),
  btnZoomOut: document.getElementById('btn-zoom-out'),
  btnCenter: document.getElementById('btn-center'),
  btnQuickMove: document.getElementById('btn-quick-move'),
  btnLabels: document.getElementById('btn-labels'),
  btnQuests: document.getElementById('btn-quests'),
  badgeQuests: document.getElementById('badge-quests'),
  btnOverview: document.getElementById('btn-overview'),
  badgeOverview: document.getElementById('badge-overview'),
  btnToggleBuild: document.getElementById('btn-toggle-build'),
  scribeWidget: document.getElementById('scribe-widget'),
  scribeFace: document.getElementById('scribe-face'),
  scribePop: document.getElementById('scribe-pop'),
  scribeWorkers: document.getElementById('scribe-workers'),
  badgeScribe: document.getElementById('badge-scribe'),

  // Modal
  modalBackdrop: document.getElementById('modal-backdrop'),
  modalTitle: document.getElementById('modal-title'),
  modalBody: document.getElementById('modal-body'),
  btnCloseModal: document.getElementById('btn-close-modal')
};

const ctx = els.canvas.getContext('2d');

// === TOAST & MODAL SHELL ===
const GOLD_COIN_HTML = '<i class="gold-coin" aria-hidden="true"></i>';
function withGoldIcon(str) {
  return String(str).replaceAll('🪙', GOLD_COIN_HTML);
}
function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

let toastTimeout = null;
function showToast(msg, duration = 3200) {
  els.toast.innerHTML = withGoldIcon(escapeHtml(msg));
  els.toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => els.toast.classList.remove('show'), duration);
}

function openModal(title, html) {
  els.modalTitle.innerHTML = withGoldIcon(escapeHtml(title));
  els.modalBody.innerHTML = withGoldIcon(html);
  els.modalBackdrop.classList.add('open');
}

function closeModal() {
  els.modalBackdrop.classList.remove('open');
}

els.btnCloseModal.addEventListener('click', closeModal);
els.modalBackdrop.addEventListener('click', (e) => {
  if (e.target === els.modalBackdrop) closeModal();
});

// === MODALS MODULE ===
const modals = createModals({
  getState: () => state,
  setState: (next) => { state = next; },
  openModal,
  closeModal,
  showToast,
  refreshAll: () => {
    renderTracker();
    renderBuildBar();
    updateBadges();
  },
  startMoveBuilding: (b) => {
    const def = BUILDINGS[b.type];
    castleUi.buildModeType = null;
    castleUi.movingUid = b.uid;
    els.buildBannerText.textContent = `Neuen Platz für ${def.icon} ${def.name} antippen`;
    els.buildBanner.classList.add('visible');
  },
  completeDemoSession: (sec) => completeSession(sec)
});

// === NAVIGATION ===
document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const view = btn.dataset.view;
    if (view === 'castle' && timer.running) {
      timer.accumulatedSec = getTimerElapsedSec();
      timer.running = false;
      timer.startedAt = null;
      saveTimer();
      renderTracker();
      showToast('⏳ Stoppuhr pausiert beim Wechsel zur Burg.', 2400);
    }
    activeView = view;
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    document.getElementById(`view-${view}`).classList.add('active');
    if (view === 'castle') {
      resizeCanvas();
      if (!cam.initialized) centerCamera();
      renderBuildBar();
      updateBadges();
    }
  });
});

// Prevent double-tap zoom on mobile browsers
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

// === TOP BAR, BADGES & TRACKER ===
function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function updateBadges() {
  const now = Date.now();
  const questReady = hasClaimableQuest(state);
  els.badgeQuests.classList.toggle('visible', questReady);

  const anyReady = state.buildings.some((b) => getBuildingReadyCount(b) > 0) || Math.floor(state.taxBank || 0) >= 5;
  els.badgeOverview.classList.toggle('visible', anyReady);
  els.badgeScribe.classList.toggle('visible', anyReady);

  // Stronghold Scribe widget (Popularity + Free Workers)
  const popScore = getPopularity(state);
  const workers = getWorkerStats(state);
  els.scribePop.textContent = `${popScore}`;
  els.scribeFace.textContent = popScore >= 70 ? '😊' : (popScore >= 50 ? '😐' : '😠');
  if (workers.shortage > 0) {
    els.scribeWorkers.textContent = `⚠️ −${workers.shortage} Arb.`;
    els.scribeWorkers.classList.add('shortage');
  } else {
    els.scribeWorkers.textContent = `👷 ${workers.free} frei`;
    els.scribeWorkers.classList.remove('shortage');
  }

  const focusOn = isBuffActive(state, 'focusNextSession', now);
  const growthOn = isBuffActive(state, 'growthUntil', now);
  if (focusOn || growthOn) {
    const parts = [];
    if (focusOn) parts.push('🧪+25%');
    if (growthOn) parts.push(`⚗️${Math.ceil((state.buffs.growthUntil - now) / 60000)}m`);
    els.topBuffPill.textContent = parts.join(' ');
    els.topBuffPill.classList.add('visible');
  } else {
    els.topBuffPill.classList.remove('visible');
  }
}

function updateTopBar() {
  const rank = getRankForXp(state.xp);
  els.rankCrest.textContent = rank.crest;
  els.rankName.textContent = rank.name;
  els.rankMapSize.textContent = `${rank.mapSize}×${rank.mapSize}`;
  els.resGold.textContent = state.gold;
  els.resGranary.textContent = `${getUsedGranary(state)}/${getGranaryCapacity(state)}`;
  els.resStockpile.textContent = `${getUsedStockpile(state)}/${getStockpileCapacity(state)}`;
  updateBadges();
}

function renderTracker() {
  updateTopBar();
  const elapsed = getTimerElapsedSec();
  const act = ACTIVITIES.find((a) => a.id === selectedActivityId) || ACTIVITIES[0];

  // Daily goal & streak
  const goalMin = state.dailyGoalMinutes || 60;
  const todayMin = getTodayMinutes(state);
  const streak = getStreakDays(state);
  const goalPct = Math.min(100, Math.round((todayMin / goalMin) * 100));
  els.dailyGoalLabel.textContent = `🎯 Heute: ${todayMin} / ${goalMin} Min`;
  els.dailyGoalFill.style.width = `${goalPct}%`;
  els.streakBadge.textContent = `🔥 ${streak} ${streak === 1 ? 'Tag' : 'Tage'}`;

  // 7-day bar chart
  const week = getLast7DaysMinutes(state);
  const maxWeekMin = Math.max(goalMin, ...week.map((d) => d.minutes), 1);
  els.weekChart.innerHTML = week.map((d) => {
    const hPct = Math.max(8, Math.round((d.minutes / maxWeekMin) * 100));
    const col = d.isToday ? '#b8831f' : (d.minutes >= goalMin ? '#3c7a34' : '#a8926d');
    return `
      <div style="flex:1; display:flex; flex-direction:column; align-items:center; gap:2px; height:100%; justify-content:flex-end;">
        <div style="width:100%; max-width:22px; height:${hPct * 0.65}%; background:${col}; border-radius:3px 3px 0 0;" title="${d.minutes} Min"></div>
        <span style="font-size:0.65rem; font-weight:${d.isToday ? 'bold' : 'normal'}; color:#4a3622;">${d.label}</span>
      </div>
    `;
  }).join('');

  els.activeActBadge.textContent = `${act.icon} ${act.name}`;
  els.timerDisplay.textContent = formatTime(elapsed);
  els.timerSub.innerHTML = withGoldIcon(
    escapeHtml(
      timer.running
        ? `Läuft… levelt ${act.linkedLabel} auf`
        : `${act.name}: ~${act.goldPerMin} 🪙/Min · ${act.xpPerMin} XP/Min`
    )
  );

  els.btnTimerToggle.textContent = timer.running ? '⏸ Pause' : '▶ Start';
  els.btnTimerFinish.disabled = elapsed < 5;
  els.btnTimerReset.disabled = elapsed === 0 && !timer.running;

  els.activityGrid.innerHTML = ACTIVITIES.map((a) => {
    const mins = state.activityMinutes[a.id] || 0;
    const lvInfo = getActivityLevel(mins);
    const pct = Math.min(100, Math.round((lvInfo.currentInLevel / lvInfo.neededForNext) * 100));
    const sel = a.id === selectedActivityId ? 'selected' : '';
    return `
      <button class="activity-btn ${sel}" data-act="${a.id}">
        <div class="act-head">
          <span>${a.icon} ${a.name}</span>
          <span>Lv.${lvInfo.level}</span>
        </div>
        <div class="act-meta">🏰 ${a.linkedLabel} (${mins} Min)</div>
        <div class="mini-bar"><div style="width:${pct}%"></div></div>
      </button>
    `;
  }).join('');

  els.activityGrid.querySelectorAll('.activity-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (timer.running) {
        showToast('Bitte pausiere erst die laufende Zeit, mein Lord.');
        return;
      }
      selectedActivityId = btn.dataset.act;
      timer.activityId = selectedActivityId;
      saveTimer();
      renderTracker();
    });
  });

  const rank = getRankForXp(state.xp);
  const next = getNextRank(rank.id);
  if (next) {
    const into = state.xp - rank.minXp;
    const span = next.minXp - rank.minXp;
    const pct = Math.min(100, Math.round((into / span) * 100));
    els.xpLabel.textContent = `${state.xp} / ${next.minXp} XP`;
    els.nextRankInfo.textContent = `Nächster Rang: ${next.crest} ${next.name} (${next.mapSize}×${next.mapSize} Karte, bis ${next.maxPop} Einwohner)`;
    els.xpBarFill.style.width = `${pct}%`;
  } else {
    els.xpLabel.textContent = `${state.xp} XP (Kaiser)`;
    els.nextRankInfo.textContent = '⚜️ Ihr seid Kaiser – alle 44×44 Felder und Gebäude sind freigeschaltet!';
    els.xpBarFill.style.width = '100%';
  }

  if (state.sessions.length === 0) {
    els.sessionList.innerHTML = '<div style="font-size:0.82rem; color:#614b34;">Noch keine abgeschlossenen Aktivitäten.</div>';
  } else {
    els.sessionList.innerHTML = withGoldIcon(state.sessions.slice(0, 8).map((s) => {
      const a = ACTIVITIES.find((x) => x.id === s.activityId) || { icon: '⏳', name: s.activityId };
      return `
        <div class="session-item">
          <span>${a.icon} <strong>${a.name}</strong> (${s.minutes} Min)</span>
          <span style="color:#8a5a08; font-weight:bold;">+${s.goldEarned} 🪙 · +${s.xpEarned} XP</span>
        </div>
      `;
    }).join(''));
  }
}

// === TIMER CONTROLS (TIMESTAMP-BASED) ===
els.btnTimerToggle.addEventListener('click', () => {
  if (timer.running) {
    timer.accumulatedSec = getTimerElapsedSec();
    timer.running = false;
    timer.startedAt = null;
  } else {
    timer.running = true;
    timer.activityId = selectedActivityId;
    timer.startedAt = Date.now();
  }
  saveTimer();
  renderTracker();
});

els.btnTimerReset.addEventListener('click', () => {
  timer = { running: false, activityId: selectedActivityId, accumulatedSec: 0, startedAt: null };
  saveTimer();
  renderTracker();
});

function completeSession(seconds) {
  const res = recordActivitySession(state, selectedActivityId, seconds);
  const act = ACTIVITIES.find((a) => a.id === selectedActivityId);
  let msg = `+${res.goldEarned} Gold & +${res.xpEarned} XP für ${act.name}!`;
  if (res.leveledUp) msg += ` ${act.linkedLabel} ist jetzt Lv.${res.leveledUp}!`;
  if (res.rankedUp) msg = `👑 Beförderung! Ihr seid nun ${res.rankedUp.name} (${res.rankedUp.mapSize}×${res.rankedUp.mapSize})!`;
  showToast(msg, 4200);
  renderTracker();
  renderBuildBar();
}

els.btnTimerFinish.addEventListener('click', () => {
  const sec = getTimerElapsedSec();
  if (sec < 5) return;
  timer = { running: false, activityId: selectedActivityId, accumulatedSec: 0, startedAt: null };
  saveTimer();
  completeSession(sec);
});

// === ZEIT NACHTRAGEN ===
els.btnManualLog.addEventListener('click', () => {
  const act = ACTIVITIES.find((a) => a.id === selectedActivityId) || ACTIVITIES[0];
  openModal(
    `✍️ Zeit nachtragen (${act.icon} ${act.name})`,
    `
      <p style="font-size:0.84rem; margin-top:0; color:#4a3622;">
        Vergessen zu starten? Trage deine Minuten für <strong>${act.name}</strong> direkt nach:
      </p>
      <div class="btn-row" style="flex-wrap:wrap; margin-bottom:12px;">
        <button class="btn btn-gold btn-sm quick-log-btn" data-min="10">+10 Min</button>
        <button class="btn btn-gold btn-sm quick-log-btn" data-min="15">+15 Min</button>
        <button class="btn btn-gold btn-sm quick-log-btn" data-min="30">+30 Min</button>
        <button class="btn btn-gold btn-sm quick-log-btn" data-min="45">+45 Min</button>
        <button class="btn btn-gold btn-sm quick-log-btn" data-min="60">+60 Min</button>
      </div>
      <div style="display:flex; gap:8px; align-items:center;">
        <input type="number" id="custom-log-min" min="1" max="600" value="20" style="flex:1; padding:8px; border-radius:6px; border:1.5px solid #8b6a3e; font-family:inherit; font-size:0.95rem;" />
        <button class="btn btn-primary btn-sm" id="btn-custom-log">Eintragen</button>
      </div>
    `
  );

  document.querySelectorAll('.quick-log-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeModal();
      completeSession(Number(btn.dataset.min) * 60);
    });
  });

  document.getElementById('btn-custom-log')?.addEventListener('click', () => {
    const mins = Math.max(1, Math.min(600, Number(document.getElementById('custom-log-min').value) || 0));
    if (mins > 0) {
      closeModal();
      completeSession(mins * 60);
    }
  });
});

// === TAGESZIEL ÄNDERN ===
els.dailyGoalLabel.addEventListener('click', () => {
  const cur = state.dailyGoalMinutes || 60;
  openModal(
    '🎯 Tagesziel festlegen',
    `
      <p style="font-size:0.84rem; margin-top:0;">Wie viele Minuten möchtest du täglich tracken?</p>
      <div class="btn-row" style="flex-wrap:wrap;">
        ${[30, 45, 60, 90, 120].map((m) => `<button class="btn btn-sm ${cur === m ? 'btn-primary' : 'btn-secondary'} goal-pick-btn" data-min="${m}">${m} Min</button>`).join('')}
      </div>
    `
  );
  document.querySelectorAll('.goal-pick-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.dailyGoalMinutes = Number(btn.dataset.min);
      saveState(state);
      closeModal();
      renderTracker();
      showToast(`Tagesziel auf ${state.dailyGoalMinutes} Min gesetzt!`);
    });
  });
});

// === COLLAPSIBLE BUILD DRAWER ===
function setBuildDrawer(open) {
  buildDrawerOpen = open;
  els.buildDrawer.classList.toggle('open', open);
  document.getElementById('view-castle').classList.toggle('drawer-open', open);
  els.btnToggleBuild.textContent = open ? '✕ Schließen' : '🔨 Bauen';
  if (!open) cancelBuildMode();
  setTimeout(resizeCanvas, 0);
}

els.btnToggleBuild.addEventListener('click', () => setBuildDrawer(!buildDrawerOpen));

function cancelBuildMode() {
  castleUi.buildModeType = null;
  castleUi.movingUid = null;
  castleUi.preview = null;
  els.buildBanner.classList.remove('visible');
  renderBuildBar();
}

els.btnCancelBuild.addEventListener('click', cancelBuildMode);

function renderBuildBar() {
  const rank = getRankForXp(state.xp);

  els.catTabs.innerHTML = BUILDING_CATEGORIES.map((c) => `
    <button class="cat-tab ${c.id === selectedBuildCategory ? 'active' : ''}" data-cat="${c.id}">
      ${c.icon} ${c.label}
    </button>
  `).join('');

  els.catTabs.querySelectorAll('.cat-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedBuildCategory = btn.dataset.cat;
      renderBuildBar();
    });
  });

  const items = Object.values(BUILDINGS).filter(
    (b) => b.category === selectedBuildCategory && !b.unique
  );

  els.buildStrip.innerHTML = withGoldIcon(items.map((b) => {
    const locked = rank.id < b.minRank;
    const reqRank = RANKS[b.minRank]?.name || '';
    const isActive = castleUi.buildModeType === b.id;
    return `
      <div class="build-item ${locked ? 'locked' : ''} ${isActive ? 'active' : ''}" data-type="${b.id}">
        <span class="b-icon">${b.icon}</span>
        <span class="b-name">${b.name}</span>
        <span class="b-cost">${locked ? `🔒 ${reqRank}` : formatCost(b.cost)}</span>
      </div>
    `;
  }).join(''));

  els.buildStrip.querySelectorAll('.build-item').forEach((el) => {
    el.addEventListener('click', () => {
      const type = el.dataset.type;
      const def = BUILDINGS[type];
      if (rank.id < def.minRank) {
        showToast(`Wird mit Rang „${RANKS[def.minRank].name}“ freigeschaltet, mein Lord.`);
        return;
      }
      if (castleUi.buildModeType === type) {
        cancelBuildMode();
        return;
      }
      castleUi.movingUid = null;
      castleUi.selectedUid = null;
      castleUi.buildModeType = type;
      els.buildBannerText.innerHTML = withGoldIcon(escapeHtml(`Bauen: ${def.icon} ${def.name} (${formatCost(def.cost)})`));
      els.buildBanner.classList.add('visible');
      renderBuildBar();
    });
  });
}

// === BUTTON WIRING ===
els.resGranaryBtn.addEventListener('click', () => modals.openGranaryModal(null));
els.resStockpileBtn.addEventListener('click', () => modals.openStockpileModal(null));
els.btnQuests.addEventListener('click', () => modals.openQuestsModal());
els.topRankBtn.addEventListener('click', () => modals.openQuestsModal());
els.btnOverview.addEventListener('click', () => modals.openOverviewModal('status'));
els.scribeWidget.addEventListener('click', () => modals.openOverviewModal('status'));
els.btnOpenBackup.addEventListener('click', () => modals.openBackupModal());

els.btnLabels.addEventListener('click', () => {
  castleUi.showLabels = !castleUi.showLabels;
  els.btnLabels.classList.toggle('active', castleUi.showLabels);
  showToast(castleUi.showLabels ? 'Gebäudenamen & 💤-Status eingeblendet' : 'Gebäudenamen ausgeblendet', 1800);
});

els.btnQuickMove.addEventListener('click', () => {
  castleUi.quickMoveMode = !castleUi.quickMoveMode;
  els.btnQuickMove.classList.toggle('active', castleUi.quickMoveMode);
  if (castleUi.quickMoveMode) {
    castleUi.buildModeType = null;
    els.buildBannerText.textContent = '↔ Schnell-Versetzen: Tippe ein Gebäude an, dann den neuen Platz';
    els.buildBanner.classList.add('visible');
  } else {
    cancelBuildMode();
  }
});

// === CANVAS RESIZE & CAMERA ===
function resizeCanvas() {
  const rect = els.canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  els.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  els.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function centerCamera() {
  const rect = els.canvas.getBoundingClientRect();
  const center = Math.floor(WORLD_SIZE / 2);
  cam.zoom = 0.95;
  cam.x = 0;
  cam.y = 0;
  const p = gridToScreen(center, center, cam);
  cam.x = rect.width / 2 - p.x;
  cam.y = rect.height / 2 - p.y;
  cam.initialized = true;
}

window.addEventListener('resize', () => {
  if (activeView === 'castle') resizeCanvas();
});

els.btnZoomIn.addEventListener('click', () => { cam.zoom = Math.min(2.0, cam.zoom * 1.2); });
els.btnZoomOut.addEventListener('click', () => { cam.zoom = Math.max(0.45, cam.zoom / 1.2); });
els.btnCenter.addEventListener('click', centerCamera);

// === POINTER / TOUCH INTERACTION (PAN + 2-FINGER PINCH-TO-ZOOM) ===
const activePointers = new Map();
let dragging = false;
let wasPinching = false;
let lastPinchDist = 0;
let movedDist = 0;
let lastPointer = { x: 0, y: 0 };

function getCanvasPos(clientX, clientY) {
  const rect = els.canvas.getBoundingClientRect();
  return { x: clientX - rect.left, y: clientY - rect.top };
}

function getPinchMetrics() {
  const pts = Array.from(activePointers.values());
  const dx = pts[0].x - pts[1].x;
  const dy = pts[0].y - pts[1].y;
  return {
    dist: Math.hypot(dx, dy),
    midX: (pts[0].x + pts[1].x) / 2,
    midY: (pts[0].y + pts[1].y) / 2
  };
}

function handleCanvasTap(sx, sy) {
  const grid = screenToGrid(sx, sy, cam);

  if (castleUi.buildModeType) {
    const def = BUILDINGS[castleUi.buildModeType];
    if (!canAffordBuilding(state, castleUi.buildModeType)) {
      showToast(`Nicht genug Rohstoffe (${formatCost(def.cost)}), mein Lord!`);
      return;
    }
    if (!canPlaceBuilding(state, castleUi.buildModeType, grid.x, grid.y)) {
      showToast('Hier kann nicht gebaut werden (belegt oder außerhalb Eures Landes).');
      return;
    }
    payBuildingCost(state, castleUi.buildModeType);
    state.buildings.push({
      uid: state.nextBuildingUid++,
      type: castleUi.buildModeType,
      x: grid.x,
      y: grid.y,
      placedAt: Date.now(),
      prodStart: def.productionMode === 'auto' ? Date.now() : null,
      queue: def.productionMode === 'queue' ? [] : undefined,
      readyItems: def.productionMode === 'queue' ? [] : undefined,
      readyCount: 0
    });
    tickProduction(state);
    saveState(state);
    updateTopBar();
    if (castleUi.buildModeType !== 'mauer' && castleUi.buildModeType !== 'palisade' && castleUi.buildModeType !== 'weg') {
      cancelBuildMode();
    }
    return;
  }

  if (castleUi.movingUid) {
    const b = state.buildings.find((item) => item.uid === castleUi.movingUid);
    if (b && canPlaceBuilding(state, b.type, grid.x, grid.y, b.uid)) {
      b.x = grid.x;
      b.y = grid.y;
      saveState(state);
      if (castleUi.quickMoveMode) {
        castleUi.movingUid = null;
        castleUi.preview = null;
        els.buildBannerText.textContent = '↔ Schnell-Versetzen: Nächstes Gebäude antippen';
      } else {
        cancelBuildMode();
      }
      showToast('Gebäude versetzt!', 1400);
    } else {
      showToast('Dort ist kein Platz, mein Lord.');
    }
    return;
  }

  const hit = isTileOccupied(state, grid.x, grid.y);
  if (hit) {
    if (castleUi.quickMoveMode) {
      castleUi.movingUid = hit.uid;
      els.buildBannerText.textContent = `Neuen Platz für ${BUILDINGS[hit.type].icon} ${BUILDINGS[hit.type].name} antippen`;
      return;
    }
    castleUi.selectedUid = hit.uid;
    if (getBuildingReadyCount(hit) > 0) {
      const res = collectBuildingOutput(state, hit.uid);
      if (res.ok) {
        showToast(`+${res.amount}× ${res.good.icon} ${res.good.name} eingelagert!`);
        updateTopBar();
      } else if (res.reason === 'granary_full') {
        showToast('Der Kornspeicher ist voll, mein Lord!');
      } else if (res.reason === 'stockpile_full') {
        showToast('Das Vorratslager ist voll, mein Lord!');
      } else if (res.reason === 'armory_full') {
        showToast('Die Waffenkammer ist voll, mein Lord!');
      }
      return;
    }
    modals.openBuildingModal(hit);
  } else {
    castleUi.selectedUid = null;
  }
}

els.canvas.addEventListener('pointerdown', (e) => {
  const pos = getCanvasPos(e.clientX, e.clientY);
  activePointers.set(e.pointerId, pos);
  els.canvas.setPointerCapture(e.pointerId);

  if (activePointers.size === 2) {
    wasPinching = true;
    dragging = false;
    lastPinchDist = getPinchMetrics().dist;
  } else if (activePointers.size === 1) {
    wasPinching = false;
    dragging = true;
    movedDist = 0;
    lastPointer = { x: e.clientX, y: e.clientY };
  }
});

els.canvas.addEventListener('pointermove', (e) => {
  const pos = getCanvasPos(e.clientX, e.clientY);
  if (activePointers.has(e.pointerId)) {
    activePointers.set(e.pointerId, pos);
  }

  if (activePointers.size === 2) {
    const { dist, midX, midY } = getPinchMetrics();
    if (lastPinchDist > 0 && dist > 0) {
      const ratio = dist / lastPinchDist;
      const newZoom = Math.max(0.45, Math.min(2.0, cam.zoom * ratio));
      const scale = newZoom / cam.zoom;
      cam.x = midX - (midX - cam.x) * scale;
      cam.y = midY - (midY - cam.y) * scale;
      cam.zoom = newZoom;
    }
    lastPinchDist = dist;
    return;
  }

  if (castleUi.buildModeType || castleUi.movingUid) {
    const g = screenToGrid(pos.x, pos.y, cam);
    const type = castleUi.buildModeType || state.buildings.find((b) => b.uid === castleUi.movingUid)?.type;
    castleUi.preview = {
      x: g.x,
      y: g.y,
      valid: canPlaceBuilding(state, type, g.x, g.y, castleUi.movingUid)
    };
  }
  if (!dragging) return;
  const dx = e.clientX - lastPointer.x;
  const dy = e.clientY - lastPointer.y;
  movedDist += Math.hypot(dx, dy);
  cam.x += dx;
  cam.y += dy;
  lastPointer = { x: e.clientX, y: e.clientY };
});

function handlePointerEnd(e) {
  activePointers.delete(e.pointerId);
  if (activePointers.size < 2) lastPinchDist = 0;
  if (!dragging) return;
  dragging = false;
  if (!wasPinching && movedDist < 8) {
    const pos = getCanvasPos(e.clientX, e.clientY);
    handleCanvasTap(pos.x, pos.y);
  }
}

els.canvas.addEventListener('pointerup', handlePointerEnd);
els.canvas.addEventListener('pointercancel', handlePointerEnd);

els.canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const factor = e.deltaY < 0 ? 1.1 : 0.9;
  cam.zoom = Math.max(0.45, Math.min(2.0, cam.zoom * factor));
}, { passive: false });

// === MAIN LOOP ===
let lastProdTick = 0;
function loop(now) {
  if (now - lastProdTick > 1000) {
    lastProdTick = now;
    if (tickProduction(state, Date.now())) {
      saveState(state);
    }
    updateBadges();
    if (timer.running) {
      const el = getTimerElapsedSec();
      els.timerDisplay.textContent = formatTime(el);
      if (el >= 5) els.btnTimerFinish.disabled = false;
    }
  }

  if (activeView === 'castle') {
    const rect = els.canvas.getBoundingClientRect();
    renderCastle(ctx, rect.width, rect.height, state, cam, castleUi, now);
  }
  requestAnimationFrame(loop);
}

// === INIT ===
tickProduction(state);
renderTracker();
renderBuildBar();
requestAnimationFrame(loop);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
