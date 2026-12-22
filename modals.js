import { BUILDINGS, GOODS, QUESTS, RESEARCHES, TROOPS, CLERGY } from './data.js';
import {
  saveState,
  createInitialState,
  getBuildingLevel,
  getUpgradeCost,
  upgradeBuilding,
  getQueueMaxSlots,
  getMaxBuildingStack,
  hasResearch,
  isBuffActive,
  getProductionDurationMs,
  getGranaryCapacity,
  getUsedGranary,
  getStockpileCapacity,
  getUsedStockpile,
  getArmoryCapacity,
  getUsedArmory,
  getPopulation,
  getWorkerStats,
  isBuildingStaffed,
  getSecurityStats,
  getClergyStats,
  getWirtshausStats,
  canAffordCost,
  getEffectiveResearchCost,
  buyResearch,
  recruitTroop,
  recruitClergy,
  formatCost,
  getPopularity,
  getPopularityBreakdown,
  feedVillagers,
  collectTaxes,
  activatePotion,
  canFulfillOrder,
  fulfillOrder,
  getQuestStatus,
  claimQuest,
  enqueueProduction,
  getBuildingReadyCount,
  collectBuildingOutput,
  collectAllReady,
  sellGood
} from './state.js';

export function createModals(ctxApi) {
  const { getState, setState, openModal, closeModal, showToast, refreshAll, startMoveBuilding, completeDemoSession } = ctxApi;

  function renderBuildingActionsHtml(b) {
    if (!b) return '';
    const state = getState();
    const def = BUILDINGS[b.type];
    const refundGold = Math.floor((def.cost?.gold || 0) * 0.5);
    const upgCost = getUpgradeCost(b);
    const upgHtml = upgCost
      ? `<button class="btn btn-gold btn-sm" id="btn-b-upgrade" ${canAffordCost(state, upgCost) ? '' : 'disabled'}>⬆️ Lv.${(b.customLevel || 1) + 1} (${formatCost(upgCost)})</button>`
      : (def.upgradeable ? `<span style="font-size:0.75rem; color:#275422; font-weight:bold; align-self:center;">★ Max Lv.4</span>` : '');

    return `
      <div class="btn-row" style="flex-wrap:wrap; margin-top:14px; padding-top:10px; border-top:1px solid rgba(139,106,62,0.35);">
        ${upgHtml}
        <button class="btn btn-secondary btn-sm" id="btn-b-move">↔ Versetzen</button>
        ${!def.unique ? `<button class="btn btn-crimson btn-sm" id="btn-b-delete">🗑️ Abriss (+${refundGold} 🪙)</button>` : ''}
      </div>
    `;
  }

  function bindBuildingActions(b) {
    if (!b) return;
    const state = getState();
    const def = BUILDINGS[b.type];
    const refundGold = Math.floor((def.cost?.gold || 0) * 0.5);

    document.getElementById('btn-b-upgrade')?.addEventListener('click', () => {
      const res = upgradeBuilding(state, b.uid);
      if (res.ok) {
        refreshAll();
        showToast(`⬆️ ${def.name} auf Level ${res.newLevel} ausgebaut!`);
        openBuildingModal(b);
      }
    });

    document.getElementById('btn-b-move')?.addEventListener('click', () => {
      closeModal();
      startMoveBuilding(b);
    });

    document.getElementById('btn-b-delete')?.addEventListener('click', () => {
      state.buildings = state.buildings.filter((item) => item.uid !== b.uid);
      state.gold += refundGold;
      saveState(state);
      refreshAll();
      closeModal();
      showToast(`${def.name} abgerissen (+${refundGold} Gold).`);
    });
  }

  // === 📊 SCHREIBER-ÜBERSICHT & 📖 PRODUKTIONSKETTEN ===
  function openOverviewModal(tab = 'status') {
    const state = getState();
    const readyBuildings = state.buildings.filter((b) => getBuildingReadyCount(b) > 0);
    const queueBuildings = state.buildings.filter((b) => BUILDINGS[b.type]?.productionMode === 'queue');
    const pop = getPopulation(state);
    const popularity = getPopularity(state);
    const taxBank = Math.floor(state.taxBank || 0);
    const now = Date.now();
    const focusMin = isBuffActive(state, 'focusUntil', now) ? Math.ceil((state.buffs.focusUntil - now) / 60000) : 0;
    const growthMin = isBuffActive(state, 'growthUntil', now) ? Math.ceil((state.buffs.growthUntil - now) / 60000) : 0;

    const tabsHtml = `
      <div class="btn-row" style="margin-bottom:12px;">
        <button class="btn btn-sm ${tab === 'status' ? 'btn-primary' : 'btn-secondary'}" id="ov-tab-status">📊 Übersicht</button>
        <button class="btn btn-sm ${tab === 'chains' ? 'btn-primary' : 'btn-secondary'}" id="ov-tab-chains">📖 Rezeptbuch</button>
      </div>
    `;

    if (tab === 'chains') {
      const chainsHtml = `
        <div style="display:flex; flex-direction:column; gap:8px; font-size:0.83rem;">
          <div style="background:#f8eed8; border:1px solid #bda174; border-radius:8px; padding:8px;">
            <strong>🍞 Brot-Kette:</strong><br/>🌾 Weizenfarm → 🌬️ Mühle (Mehl) → 🥖 Bäckerei (Brot)
          </div>
          <div style="background:#f8eed8; border:1px solid #bda174; border-radius:8px; padding:8px;">
            <strong>🧀 Käse-Kette:</strong><br/>🐄 Kuhweide (Milch) → 🧀 Käserei (Käse)
          </div>
          <div style="background:#f8eed8; border:1px solid #bda174; border-radius:8px; padding:8px;">
            <strong>🍖 Fleisch & Obst:</strong><br/>🐷 Schweinefarm (Schinken) · 🍎 Obstgarten (Äpfel) · 🐝 Imkerei (Honig)
          </div>
          <div style="background:#f8eed8; border:1px solid #bda174; border-radius:8px; padding:8px;">
            <strong>🍺 Schenke & 🍷 Weinbau:</strong><br/>🌿 Hopfenfeld → 🍺 Schenke (Bier & Met)<br/>🍇 Weinberg → 🍷 Wirtshaus (Edler Wein)
          </div>
          <div style="background:#f8eed8; border:1px solid #bda174; border-radius:8px; padding:8px;">
            <strong>🧪 Druiden-Alchemie:</strong><br/>🪴 Kräuter + 🍯 Honig → 🧪 Fokus-Elixier (+25 % Gold/XP)<br/>🪴 Kräuter + 🍎 Äpfel → ⚗️ Wachstumstrank (2× Tempo)
          </div>
          <div style="background:#f8eed8; border:1px solid #bda174; border-radius:8px; padding:8px;">
            <strong>⚒️ Handwerk & Bau:</strong><br/>🪵 Holzfäller → Holz · 🪨 Steinbruch → Stein<br/>⛏️ Eisenmine + 🪵 Holz → ⚒️ Schmiede (Werkzeug) / ⚔️ Waffenschmied (Schwert)<br/>🪵 Holz → 🏹 Bogner (Langbogen)
          </div>
        </div>
      `;
      openModal('📊 Schreiber & Rezeptbuch', tabsHtml + chainsHtml);
      document.getElementById('ov-tab-status')?.addEventListener('click', () => openOverviewModal('status'));
      document.getElementById('ov-tab-chains')?.addEventListener('click', () => openOverviewModal('chains'));
      return;
    }

    const queueRows = queueBuildings.map((b) => {
      const def = BUILDINGS[b.type];
      const running = (b.queue || []).length;
      const ready = (b.readyItems || []).length;
      const max = getQueueMaxSlots(state, b.type);
      const status = ready > 0 ? `✅ ${ready} fertig` : (running > 0 ? `⏳ ${running}/${max} läuft` : '💤 Leer');
      return `
        <div class="goods-row">
          <span>${def.icon} <strong>${def.name}</strong> <span style="font-size:0.76rem; color:#614b34;">(${status})</span></span>
          <button class="btn btn-secondary btn-sm ov-open-b" data-uid="${b.uid}">Öffnen</button>
        </div>
      `;
    }).join('') || '<div style="font-size:0.82rem; color:#614b34;">Noch keine Verarbeitungsgebäude gebaut.</div>';

    const workers = getWorkerStats(state);
    const sec = getSecurityStats(state);
    const statusHtml = `
      <div style="background:#f8eed8; border:1.5px solid #bda174; border-radius:8px; padding:10px; margin-bottom:10px; font-size:0.84rem;">
        <div style="display:flex; justify-content:space-between;">
          <span>😊 Beliebtheit: <strong>${popularity}/100</strong></span>
          <span>🛡️ Sicherheit: <strong>+${sec.popBonus}</strong></span>
        </div>
        <div style="display:flex; justify-content:space-between; margin-top:4px;">
          <span>👥 Einwohner: <strong>${pop.current}/${pop.max}</strong></span>
          <span>👷 Frei: <strong>${workers.free}</strong> ${workers.shortage > 0 ? `<span style="color:#8f2424;">(−${workers.shortage} fehlen!)</span>` : ''}</span>
        </div>
        ${state.starving ? '<div style="color:#8f2424; font-weight:bold; margin-top:4px;">⚠️ Kornspeicher leer – Volk hungert!</div>' : ''}
        ${(focusMin || growthMin) ? `<div style="margin-top:4px; color:#8a5a08;">✨ Buffs: ${focusMin ? `🧪 Fokus (${focusMin}m) ` : ''}${growthMin ? `⚗️ Wachstum (${growthMin}m)` : ''}</div>` : ''}
      </div>

      <div class="btn-row" style="margin-bottom:12px;">
        <button class="btn btn-gold btn-sm" id="ov-collect-all" ${readyBuildings.length === 0 ? 'disabled' : ''}>
          🌾 Alles einsammeln (${readyBuildings.length})
        </button>
        <button class="btn btn-primary btn-sm" id="ov-collect-tax" ${taxBank <= 0 ? 'disabled' : ''}>
          🪙 Steuern (${taxBank} 🪙)
        </button>
      </div>

      <h4 style="margin:6px 0 4px;">🏭 Produktions-Warteschlangen</h4>
      ${queueRows}
    `;

    openModal('📊 Schreiber-Übersicht', tabsHtml + statusHtml);
    document.getElementById('ov-tab-status')?.addEventListener('click', () => openOverviewModal('status'));
    document.getElementById('ov-tab-chains')?.addEventListener('click', () => openOverviewModal('chains'));

    document.getElementById('ov-collect-all')?.addEventListener('click', () => {
      const res = collectAllReady(state);
      refreshAll();
      if (res.collectedBuildings > 0) {
        showToast(`🌾 ${res.totalItems} Waren aus ${res.collectedBuildings} Gebäuden eingesammelt!`);
      }
      if (res.fullWarning) {
        showToast('Einige Lager sind voll, mein Lord!');
      }
      openOverviewModal('status');
    });

    document.getElementById('ov-collect-tax')?.addEventListener('click', () => {
      const amt = collectTaxes(state);
      if (amt > 0) {
        refreshAll();
        showToast(`🪙 ${amt} Gold Steuern eingetrieben!`);
        openOverviewModal('status');
      }
    });

    document.querySelectorAll('.ov-open-b').forEach((btn) => {
      btn.addEventListener('click', () => {
        const b = state.buildings.find((item) => item.uid === Number(btn.dataset.uid));
        if (b) openQueueBuildingModal(b);
      });
    });
  }

  // === 1. KORNSPEICHER ===
  function openGranaryModal(building = null) {
    const state = getState();
    const cap = getGranaryCapacity(state);
    const used = getUsedGranary(state);
    const upgradeCost = 60 + (state.granaryExtraLevel || 0) * 45;
    const granaryGoods = Object.values(GOODS).filter((g) => g.storage === 'granary');

    const rows = granaryGoods.map((g) => {
      const qty = state.inventory[g.id] || 0;
      let actionHtml = `<span style="font-size:0.74rem; color:#614b34;">Zutat / Rohware</span>`;
      if (g.potion) {
        actionHtml = `<button class="btn btn-gold btn-sm potion-btn" data-good="${g.id}" ${qty <= 0 ? 'disabled' : ''}>✨ Aktivieren</button>`;
      } else if (g.food) {
        actionHtml = `<button class="btn btn-primary btn-sm feed-btn" data-good="${g.id}" ${qty <= 0 ? 'disabled' : ''}>🍽️ Bewirten</button>`;
      }
      return `
        <div class="goods-row">
          <span>${g.icon} <strong>${g.name}</strong>: ${qty}</span>
          ${actionHtml}
        </div>
      `;
    }).join('');

    openModal(
      `🌾 Kornspeicher (${used}/${cap})`,
      `
        <p style="font-size:0.83rem; margin-top:0; color:#4a3622;">
          Agrarwaren, Nahrung & Zaubertränke. Bewirtet Euer Volk oder aktiviert gebraute Tränke!
        </p>
        ${rows}
        <div style="margin-top:12px; display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:0.82rem;">Speicher +20 Platz</span>
          <button class="btn btn-gold btn-sm" id="btn-upgrade-granary" ${state.gold < upgradeCost ? 'disabled' : ''}>
            Ausbauen (${upgradeCost} 🪙)
          </button>
        </div>
        ${renderBuildingActionsHtml(building)}
      `
    );

    document.querySelectorAll('.feed-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = feedVillagers(state, btn.dataset.good);
        if (res.ok) {
          refreshAll();
          showToast(`Euer Volk genießt ${res.good.icon} ${res.good.name}! (+${res.taxGold} 🪙 Steuern)`);
          openGranaryModal(building);
        }
      });
    });

    document.querySelectorAll('.potion-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = activatePotion(state, btn.dataset.good);
        if (res.ok) {
          refreshAll();
          showToast(`✨ ${res.good.icon} ${res.good.name} aktiv! ${res.good.desc}`, 4000);
          openGranaryModal(building);
        }
      });
    });

    document.getElementById('btn-upgrade-granary')?.addEventListener('click', () => {
      if (state.gold < upgradeCost) return;
      state.gold -= upgradeCost;
      state.granaryExtraLevel = (state.granaryExtraLevel || 0) + 1;
      saveState(state);
      refreshAll();
      showToast('Kornspeicher erweitert, mein Lord!');
      openGranaryModal(building);
    });

    bindBuildingActions(building);
  }

  // === 2. VORRATSLAGER ===
  function openStockpileModal(building = null) {
    const state = getState();
    const cap = getStockpileCapacity(state);
    const used = getUsedStockpile(state);
    const upgradeCost = 60 + (state.stockpileExtraLevel || 0) * 45;
    const stockGoods = Object.values(GOODS).filter((g) => g.storage === 'stockpile');

    const rows = stockGoods.map((g) => `
      <div class="goods-row">
        <span>${g.icon} <strong>${g.name}</strong></span>
        <span style="font-weight:bold;">${state.inventory[g.id] || 0} auf Lager</span>
      </div>
    `).join('');

    openModal(
      `📦 Vorratslager (${used}/${cap})`,
      `
        <p style="font-size:0.83rem; margin-top:0; color:#4a3622;">
          Baumaterialien & Handwerkswaren für Eure Mauern, Gebäude und Händler-Aufträge.
        </p>
        ${rows}
        <div style="margin-top:12px; display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:0.82rem;">Lager +25 Platz</span>
          <button class="btn btn-gold btn-sm" id="btn-upgrade-stockpile" ${state.gold < upgradeCost ? 'disabled' : ''}>
            Ausbauen (${upgradeCost} 🪙)
          </button>
        </div>
        ${renderBuildingActionsHtml(building)}
      `
    );

    document.getElementById('btn-upgrade-stockpile')?.addEventListener('click', () => {
      if (state.gold < upgradeCost) return;
      state.gold -= upgradeCost;
      state.stockpileExtraLevel = (state.stockpileExtraLevel || 0) + 1;
      saveState(state);
      refreshAll();
      showToast('Vorratslager erweitert, mein Lord!');
      openStockpileModal(building);
    });

    bindBuildingActions(building);
  }

  // === 2B. WAFFENKAMMER ===
  function openArmoryModal(building = null) {
    const state = getState();
    const cap = getArmoryCapacity(state);
    const used = getUsedArmory(state);
    const upgradeCost = 70 + (state.armoryExtraLevel || 0) * 50;
    const armoryGoods = Object.values(GOODS).filter((g) => g.storage === 'armory');

    const rows = armoryGoods.map((g) => `
      <div class="goods-row">
        <span>${g.icon} <strong>${g.name}</strong></span>
        <span style="font-weight:bold;">${state.inventory[g.id] || 0} auf Lager</span>
      </div>
    `).join('');

    openModal(
      `⚔️ Waffenkammer (${used}/${cap})`,
      `
        <p style="font-size:0.83rem; margin-top:0; color:#4a3622;">
          Hier lagern Eure Werkzeuge, Langbögen und Ritterschwerter für Bau & Kaserne.
        </p>
        ${rows}
        <div style="margin-top:12px; display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:0.82rem;">Waffenkammer +20 Platz</span>
          <button class="btn btn-gold btn-sm" id="btn-upgrade-armory" ${state.gold < upgradeCost ? 'disabled' : ''}>
            Ausbauen (${upgradeCost} 🪙)
          </button>
        </div>
        ${renderBuildingActionsHtml(building)}
      `
    );

    document.getElementById('btn-upgrade-armory')?.addEventListener('click', () => {
      if (state.gold < upgradeCost) return;
      state.gold -= upgradeCost;
      state.armoryExtraLevel = (state.armoryExtraLevel || 0) + 1;
      saveState(state);
      refreshAll();
      showToast('Waffenkammer erweitert, mein Lord!');
      openArmoryModal(building);
    });

    bindBuildingActions(building);
  }

  // === 3. MARKTSTAND ===
  function openMarketModal(building = null) {
    const state = getState();
    const ordersHtml = state.orders.map((o) => {
      const ok = canFulfillOrder(state, o);
      const reqText = Object.entries(o.req)
        .map(([id, qty]) => `${qty}× ${GOODS[id].icon} ${GOODS[id].name} (${state.inventory[id] || 0})`)
        .join(' + ');
      return `
        <div style="background:#f8eed8; border:1.5px solid #bda174; border-radius:8px; padding:8px; margin-bottom:8px;">
          <div style="display:flex; justify-content:space-between; font-weight:bold; font-size:0.86rem;">
            <span>📜 ${o.title}</span>
            <span style="color:#8a5a08;">+${o.gold} 🪙 · +${o.xp} XP</span>
          </div>
          <div style="font-size:0.78rem; color:#4a3622; margin:4px 0 6px;">${reqText}</div>
          <button class="btn btn-primary btn-sm fulfill-order-btn" data-id="${o.id}" ${ok ? '' : 'disabled'}>✓ Auftrag liefern</button>
        </div>
      `;
    }).join('');

    const sellRows = Object.values(GOODS)
      .filter((g) => (state.inventory[g.id] || 0) > 0)
      .map((g) => `
        <div class="goods-row">
          <span>${g.icon} ${g.name} (${state.inventory[g.id]})</span>
          <div style="display:flex; gap:4px;">
            <button class="btn btn-gold btn-sm sell-one-btn" data-good="${g.id}">1× (+${g.sellGold}🪙)</button>
            <button class="btn btn-secondary btn-sm sell-all-btn" data-good="${g.id}">Alle</button>
          </div>
        </div>
      `).join('') || '<div style="font-size:0.82rem; color:#614b34;">Keine Waren zum Verkaufen auf Lager.</div>';

    openModal(
      '⚖️ Marktstand & Händler-Aufträge',
      `
        <h4 style="margin:0 0 8px;">📜 Händler- & Dorf-Aufträge</h4>
        ${ordersHtml}
        <h4 style="margin:12px 0 6px;">🪙 Waren direkt verkaufen</h4>
        ${sellRows}
        ${renderBuildingActionsHtml(building)}
      `
    );

    document.querySelectorAll('.fulfill-order-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = fulfillOrder(state, Number(btn.dataset.id));
        if (res.ok) {
          refreshAll();
          showToast(`Auftrag erfüllt! +${res.gold} Gold & +${res.xp} XP!`);
          openMarketModal(building);
        }
      });
    });

    document.querySelectorAll('.sell-one-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (sellGood(state, btn.dataset.good, 1) > 0) {
          refreshAll();
          openMarketModal(building);
        }
      });
    });

    document.querySelectorAll('.sell-all-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const earned = sellGood(state, btn.dataset.good, state.inventory[btn.dataset.good] || 0);
        if (earned > 0) {
          refreshAll();
          showToast(`Alle verkauft (+${earned} Gold)!`);
          openMarketModal(building);
        }
      });
    });

    bindBuildingActions(building);
  }

  // === 4. BERGFRIED ===
  function openKeepModal(building) {
    const state = getState();
    const pop = getPopulation(state);
    const popBreakdown = getPopularityBreakdown(state);
    const popularity = popBreakdown.total;
    const lv = getBuildingLevel(state, 'bergfried');
    const taxBank = Math.floor(state.taxBank || 0);

    let quote = 'Das Volk ist zufrieden, mein Lord.';
    if (state.starving) quote = 'Die Kornspeicher sind leer! Das Volk hungert, mein Lord!';
    else if (popularity >= 75) quote = 'Das Volk liebt Euch, mein Lord! Neue Siedler strömen herbei.';
    else if (popularity < 45) quote = 'Die Stimmung sinkt – sorgt für mehr Nahrung oder niedrigere Steuern.';

    const breakdownHtml = popBreakdown.lines.map((l) => {
      const sign = l.value > 0 && l.label !== 'Basiswert' ? '+' : '';
      const col = l.label === 'Basiswert' ? '#4a3622' : (l.value >= 0 ? '#275422' : '#8f2424');
      return `<div style="display:flex; justify-content:space-between; font-size:0.76rem; padding:1px 0;"><span>${l.label}</span><strong style="color:${col};">${sign}${l.value}</strong></div>`;
    }).join('');

    const rationBtn = (val, label) =>
      `<button class="btn btn-sm ${state.rationLevel === val ? 'btn-primary' : 'btn-secondary'} ration-btn" data-val="${val}">${label}</button>`;
    const taxBtn = (val, label) =>
      `<button class="btn btn-sm ${state.taxLevel === val ? 'btn-gold' : 'btn-secondary'} tax-btn" data-val="${val}">${label}</button>`;

    openModal(
      `🏰 Bergfried (Lv.${lv})`,
      `
        <div style="background:#f8eed8; border:1.5px solid #bda174; border-radius:8px; padding:10px; margin-bottom:10px;">
          <div style="display:flex; justify-content:space-between; font-weight:bold;">
            <span>😊 Beliebtheit</span>
            <span>${popularity} / 100</span>
          </div>
          <div class="xp-bar-wrap" style="margin:6px 0;"><div class="xp-bar-fill" style="width:${popularity}%"></div></div>
          <div style="font-size:0.78rem; color:#4a3622; font-style:italic; margin-bottom:6px;">„${quote}“</div>
          <div style="border-top:1px dashed rgba(139,106,62,0.35); padding-top:5px;">${breakdownHtml}</div>
        </div>
        <div class="goods-row"><span>👥 Einwohner</span><strong>${pop.current} / ${pop.max}</strong></div>
        <div class="goods-row">
          <span>🪙 Steuern in der Kasse: <strong>${taxBank} 🪙</strong></span>
          <button class="btn btn-gold btn-sm" id="btn-collect-tax" ${taxBank <= 0 ? 'disabled' : ''}>Eintreiben</button>
        </div>
        <div style="margin-top:10px; font-size:0.82rem;"><strong>🍽️ Rationen:</strong></div>
        <div class="btn-row" style="margin:5px 0 8px;">
          ${rationBtn('half', 'Halbe (-6)')}
          ${rationBtn('normal', 'Normal (0)')}
          ${rationBtn('double', 'Doppelt (+8)')}
        </div>
        <div style="font-size:0.82rem;"><strong>💰 Steuern:</strong></div>
        <div class="btn-row" style="margin:5px 0 10px;">
          ${taxBtn('none', 'Keine (+4)')}
          ${taxBtn('low', 'Niedrig (-2)')}
          ${taxBtn('normal', 'Normal (-8)')}
        </div>
        <div class="btn-row">
          <button class="btn btn-primary btn-sm" id="btn-keep-quests">📜 Quests</button>
          <button class="btn btn-secondary btn-sm" id="btn-keep-ov">📊 Übersicht</button>
        </div>
        ${renderBuildingActionsHtml(building)}
      `
    );

    document.getElementById('btn-collect-tax')?.addEventListener('click', () => {
      const amt = collectTaxes(state);
      if (amt > 0) {
        refreshAll();
        showToast(`🪙 ${amt} Gold Steuern eingetrieben!`);
        openKeepModal(building);
      }
    });

    document.querySelectorAll('.ration-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.rationLevel = btn.dataset.val;
        saveState(state);
        openKeepModal(building);
      });
    });

    document.querySelectorAll('.tax-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.taxLevel = btn.dataset.val;
        saveState(state);
        openKeepModal(building);
      });
    });

    document.getElementById('btn-keep-quests')?.addEventListener('click', openQuestsModal);
    document.getElementById('btn-keep-ov')?.addEventListener('click', () => openOverviewModal('status'));
    bindBuildingActions(building);
  }

  // === 5. QUESTS ===
  function openQuestsModal() {
    const state = getState();
    const rows = QUESTS.map((q) => {
      const st = getQuestStatus(state, q.id);
      return `
        <div style="background:#f8eed8; border:1.5px solid ${st.claimed ? '#8b6a3e' : (st.done ? '#3c7a34' : '#bda174')}; border-radius:8px; padding:9px; margin-bottom:8px; opacity:${st.claimed ? 0.65 : 1};">
          <div style="display:flex; justify-content:space-between; font-weight:bold; font-size:0.86rem;">
            <span>${st.claimed ? '✅' : (st.done ? '🌟' : '📜')} ${q.title}</span>
            <span style="color:#8a5a08;">+${q.rewardGold} 🪙 · +${q.rewardXp} XP</span>
          </div>
          <div style="font-size:0.78rem; color:#4a3622; margin:4px 0 6px;">${q.desc}</div>
          ${st.claimed
            ? '<span style="font-size:0.75rem; color:#275422; font-weight:bold;">Abgeschlossen</span>'
            : `<button class="btn btn-primary btn-sm claim-quest-btn" data-qid="${q.id}" ${st.done ? '' : 'disabled'}>${st.done ? 'Belohnung abholen' : 'Noch offen'}</button>`
          }
        </div>
      `;
    }).join('');

    openModal('📜 Königliche Chronik-Quests', rows);

    document.querySelectorAll('.claim-quest-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = claimQuest(state, btn.dataset.qid);
        if (res.ok) {
          refreshAll();
          showToast(`🌟 Quest „${res.quest.title}“ abgeschlossen! +${res.quest.rewardGold} 🪙 & +${res.quest.rewardXp} XP!`);
          openQuestsModal();
        }
      });
    });
  }

  // === 6. HAY-DAY WARTESCHLANGE ===
  function openQueueBuildingModal(b) {
    const state = getState();
    const def = BUILDINGS[b.type];
    const lv = getBuildingLevel(state, b.type);
    const maxSlots = getQueueMaxSlots(state, b.type);
    const recipes = def.recipes || [def.production];
    const queue = b.queue || [];
    const readyItems = b.readyItems || [];

    const slotsHtml = Array.from({ length: maxSlots }, (_, i) => {
      if (i < readyItems.length) {
        const g = GOODS[readyItems[i].output];
        return `<div style="flex:1; padding:7px 2px; text-align:center; background:#fff3c4; border:2px solid #c88d22; border-radius:8px;">${g.icon}<div style="font-size:0.64rem;">Fertig</div></div>`;
      }
      const qIdx = i - readyItems.length;
      if (qIdx < queue.length) {
        const g = GOODS[queue[qIdx].output];
        return `<div style="flex:1; padding:7px 2px; text-align:center; background:#efe2c6; border:2px solid #8b6a3e; border-radius:8px;">${g.icon}<div style="font-size:0.64rem;">${qIdx === 0 ? 'Läuft' : 'Wartet'}</div></div>`;
      }
      return `<div style="flex:1; padding:7px 2px; text-align:center; background:rgba(139,106,62,0.12); border:1.5px dashed #9c7a49; border-radius:8px; color:#7a6244;">+<div style="font-size:0.64rem;">Frei</div></div>`;
    }).join('');

    const canAdd = queue.length + readyItems.length < maxSlots;

    const recipesHtml = recipes.map((rec, idx) => {
      const outGood = GOODS[rec.output];
      const durSec = Math.round(getProductionDurationMs(state, b.type, rec.baseSeconds) / 1000);
      const inputParts = Object.entries(rec.input || {}).map(([id, qty]) => {
        const have = state.inventory[id] || 0;
        const ok = have >= qty;
        return `<span style="color:${ok ? '#275422' : '#8f2424'}; font-weight:bold;">${qty}× ${GOODS[id].icon} ${GOODS[id].name} (${have})</span>`;
      }).join(' + ');
      return `
        <div style="background:#f8eed8; border:1.5px solid #bda174; border-radius:8px; padding:8px; margin-bottom:8px; font-size:0.82rem;">
          <div><strong>${rec.amount}× ${outGood.icon} ${outGood.name}</strong> <span style="color:#614b34;">(${durSec} Sek)</span></div>
          ${outGood.desc ? `<div style="font-size:0.74rem; color:#4a3622; margin-top:2px;">${outGood.desc}</div>` : ''}
          <div style="margin:4px 0 6px;">Zutaten: ${inputParts}</div>
          <button class="btn btn-primary btn-sm enqueue-recipe-btn" data-idx="${idx}" ${canAdd ? '' : 'disabled'}>+ In Warteschlange</button>
        </div>
      `;
    }).join('');

    openModal(
      `${def.icon} ${def.name} (Lv.${lv} · ${maxSlots} Slots)`,
      `
        <p style="font-size:0.82rem; margin-top:0; color:#4a3622;">${def.desc}</p>
        <div style="display:flex; gap:5px; margin-bottom:10px;">${slotsHtml}</div>
        ${recipesHtml}
        ${readyItems.length > 0 ? `<div class="btn-row"><button class="btn btn-gold" id="btn-q-collect">🌾 Alle einsammeln (${readyItems.length})</button></div>` : ''}
        ${renderBuildingActionsHtml(b)}
      `
    );

    document.querySelectorAll('.enqueue-recipe-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = enqueueProduction(state, b.uid, Number(btn.dataset.idx));
        if (res.ok) {
          refreshAll();
          openQueueBuildingModal(b);
        } else if (res.reason === 'missing_input') {
          showToast(`Es fehlt ${res.missing.icon} ${res.missing.name} im Lager, mein Lord!`);
        } else if (res.reason === 'queue_full') {
          showToast('Alle Produktions-Slots sind belegt.');
        }
      });
    });

    document.getElementById('btn-q-collect')?.addEventListener('click', () => {
      const res = collectBuildingOutput(state, b.uid);
      if (res.ok) {
        refreshAll();
        showToast(`+${res.amount}× ${res.good.icon} ${res.good.name} eingelagert!`);
        openQueueBuildingModal(b);
      } else {
        showToast('Das Lager ist voll, mein Lord!');
      }
    });

    bindBuildingActions(b);
  }

  // === 6B. BIBLIOTHEK (FORSCHUNGS-TIERS LV.1-4 DURCH LESEN) ===
  function openLibraryModal(building) {
    const state = getState();
    const lv = getBuildingLevel(state, 'bibliothek');
    const monkDisc = getClergyStats(state).hasMonkDiscount;

    const rows = RESEARCHES.map((r) => {
      const owned = hasResearch(state, r.id);
      const locked = lv < r.minLibLevel;
      const effCost = getEffectiveResearchCost(state, r);
      const afford = !locked && canAffordCost(state, effCost);
      return `
        <div style="background:#f8eed8; border:1.5px solid ${owned ? '#3c7a34' : '#bda174'}; border-radius:8px; padding:9px; margin-bottom:8px; opacity:${locked ? 0.6 : 1};">
          <div style="display:flex; justify-content:space-between; font-weight:bold; font-size:0.86rem;">
            <span>${r.icon} ${r.name}</span>
            <span style="color:#8a5a08;">${owned ? '✅ Erforscht' : (locked ? `🔒 Bibliothek Lv.${r.minLibLevel}` : formatCost(effCost))}</span>
          </div>
          <div style="font-size:0.78rem; color:#4a3622; margin:4px 0 6px;">${r.desc}</div>
          ${owned ? '' : `<button class="btn btn-primary btn-sm buy-research-btn" data-rid="${r.id}" ${afford ? '' : 'disabled'}>${locked ? `Lese mehr für Lv.${r.minLibLevel}` : '📖 Erforschen'}</button>`}
        </div>
      `;
    }).join('');

    openModal(
      `📚 Bibliothek (Lv.${lv}/4) – Forschungen`,
      `
        <p style="font-size:0.82rem; margin-top:0; color:#4a3622;">
          📖 Lesen erhöht das Bibliotheks-Level (1–4) und schaltet neue Forschungs-Stufen frei.
          ${monkDisc ? '<br/>🕯️ <strong>Mönch-Bonus aktiv:</strong> −15 % Goldkosten!' : ''}
        </p>
        ${rows}
        ${renderBuildingActionsHtml(building)}
      `
    );

    document.querySelectorAll('.buy-research-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = buyResearch(state, btn.dataset.rid);
        if (res.ok) {
          refreshAll();
          showToast(`📖 Forschung „${res.research.name}“ abgeschlossen!`);
          openLibraryModal(building);
        }
      });
    });

    bindBuildingActions(building);
  }

  // === 6C. KASERNE (TRUPPEN, MAUER-STELLPLÄTZE & AUSBILDUNGS-SLOTS) ===
  function openBarracksModal(building) {
    const state = getState();
    const sec = getSecurityStats(state);
    const workers = getWorkerStats(state);
    const troops = state.troops || { wache: 0, bogenschuetze: 0, ritter: 0 };
    const queue = state.barracksQueue || [];
    const maxSlots = 3;
    const now = Date.now();

    const slotsHtml = Array.from({ length: maxSlots }, (_, i) => {
      if (i < queue.length) {
        const q = queue[i];
        const t = TROOPS.find((item) => item.id === q.troopId) || { icon: '🛡️' };
        let sub = 'Wartet';
        if (i === 0 && q.startedAt) {
          const remSec = Math.max(0, Math.ceil((q.durationMs - (now - q.startedAt)) / 1000));
          const d = Math.floor(remSec / 86400);
          const h = Math.floor((remSec % 86400) / 3600);
          const m = Math.floor((remSec % 3600) / 60);
          if (d > 0) sub = `${d}T ${h}h`;
          else if (h > 0) sub = `${h}h ${m}m`;
          else sub = `${m}:${String(remSec % 60).padStart(2, '0')}`;
        }
        return `<div style="flex:1; padding:7px 2px; text-align:center; background:#efe2c6; border:2px solid #8b6a3e; border-radius:8px;">${t.icon}<div style="font-size:0.66rem; font-weight:bold;">${sub}</div></div>`;
      }
      return `<div style="flex:1; padding:7px 2px; text-align:center; background:rgba(139,106,62,0.12); border:1.5px dashed #9c7a49; border-radius:8px; color:#7a6244;">+<div style="font-size:0.64rem;">Frei</div></div>`;
    }).join('');

    const queueHasSpace = queue.length < maxSlots;

    const rows = TROOPS.map((t) => {
      const count = troops[t.id] || 0;
      const canRecruit = queueHasSpace && workers.free >= t.workers && canAffordCost(state, t.cost);
      return `
        <div style="background:#f8eed8; border:1.5px solid #bda174; border-radius:8px; padding:9px; margin-bottom:8px;">
          <div style="display:flex; justify-content:space-between; font-weight:bold; font-size:0.86rem;">
            <span>${t.icon} ${t.name} (${count} aktiv)</span>
            <span style="color:#8a5a08;">${formatCost(t.cost)} · ${t.workers}👷</span>
          </div>
          <div style="font-size:0.78rem; color:#4a3622; margin:4px 0 6px;">${t.desc}</div>
          <button class="btn btn-primary btn-sm recruit-btn" data-tid="${t.id}" ${canRecruit ? '' : 'disabled'}>Ausbilden</button>
        </div>
      `;
    }).join('');

    openModal(
      `🛡️ Kaserne (Lv.${building.customLevel || 1}/4 · 3 Slots)`,
      `
        <div style="background:#f8eed8; border:1.5px solid #bda174; border-radius:8px; padding:9px; margin-bottom:10px; font-size:0.82rem;">
          <div>🛡️ Sicherheit: <strong>+${sec.popBonus} Beliebtheit</strong> (max +20)</div>
          <div style="margin-top:3px;">🧱 Mauer-/Turm-Plätze: <strong>${sec.stationedKnights + sec.stationedArchers} / ${sec.wallCap}</strong> belegt</div>
          <div style="margin-top:3px;">👷 Freie Dorfbewohner: <strong>${workers.free}</strong></div>
        </div>
        <div style="display:flex; gap:6px; margin-bottom:10px;">${slotsHtml}</div>
        ${rows}
        ${renderBuildingActionsHtml(building)}
      `
    );

    document.querySelectorAll('.recruit-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = recruitTroop(state, btn.dataset.tid);
        if (res.ok) {
          refreshAll();
          showToast(`${res.troop.icon} ${res.troop.name} in Ausbildung!`);
          openBarracksModal(building);
        } else if (res.reason === 'no_free_worker') {
          showToast('Nicht genug freie Dorfbewohner! Baut mehr Wohnhütten.');
        } else if (res.reason === 'queue_full') {
          showToast('Alle 3 Ausbildungs-Slots der Kaserne sind belegt.');
        }
      });
    });

    bindBuildingActions(building);
  }

  // === 6D. KLOSTER (MÖNCH -> PRIESTER -> BISCHOF -> KARDINAL) ===
  function openKlosterModal(building) {
    const state = getState();
    const lv = getBuildingLevel(state, 'kloster');
    const cStats = getClergyStats(state);
    const workers = getWorkerStats(state);
    const queue = state.clergyQueue || [];
    const now = Date.now();

    const slotsHtml = Array.from({ length: 2 }, (_, i) => {
      if (i < queue.length) {
        const q = queue[i];
        const c = CLERGY.find((item) => item.id === q.clergyId) || { icon: '⛪' };
        let sub = 'Wartet';
        if (i === 0 && q.startedAt) {
          const remSec = Math.max(0, Math.ceil((q.durationMs - (now - q.startedAt)) / 1000));
          const d = Math.floor(remSec / 86400);
          const h = Math.floor((remSec % 86400) / 3600);
          sub = d > 0 ? `${d}T ${h}h` : `${h}h ${Math.floor((remSec % 3600) / 60)}m`;
        }
        return `<div style="flex:1; padding:7px 2px; text-align:center; background:#efe2c6; border:2px solid #8b6a3e; border-radius:8px;">${c.icon}<div style="font-size:0.66rem; font-weight:bold;">${sub}</div></div>`;
      }
      return `<div style="flex:1; padding:7px 2px; text-align:center; background:rgba(139,106,62,0.12); border:1.5px dashed #9c7a49; border-radius:8px; color:#7a6244;">+<div style="font-size:0.64rem;">Frei</div></div>`;
    }).join('');

    const rows = CLERGY.map((c) => {
      const cnt = cStats.clergy[c.id] || 0;
      const locked = lv < c.minKlosterLevel;
      const canTrain = !locked && queue.length < 2 && workers.free >= c.workers && canAffordCost(state, c.cost);
      return `
        <div style="background:#f8eed8; border:1.5px solid #bda174; border-radius:8px; padding:9px; margin-bottom:8px; opacity:${locked ? 0.6 : 1};">
          <div style="display:flex; justify-content:space-between; font-weight:bold; font-size:0.86rem;">
            <span>${c.icon} ${c.name} (${cnt} aktiv)</span>
            <span style="color:#8a5a08;">${locked ? `🔒 Kloster Lv.${c.minKlosterLevel}` : `${formatCost(c.cost)} · 1👷`}</span>
          </div>
          <div style="font-size:0.78rem; color:#4a3622; margin:4px 0 6px;">${c.desc}</div>
          <button class="btn btn-primary btn-sm clergy-btn" data-cid="${c.id}" ${canTrain ? '' : 'disabled'}>${locked ? `Lese mehr für Lv.${c.minKlosterLevel}` : 'Ausbilden'}</button>
        </div>
      `;
    }).join('');

    openModal(
      `⛪ Kloster (Lv.${lv}/4 · 2 Slots)`,
      `
        <div style="background:#f8eed8; border:1.5px solid #bda174; border-radius:8px; padding:9px; margin-bottom:10px; font-size:0.82rem;">
          <div>⛪ Geistlichen-Bonus: <strong>+${cStats.religionBonus} Beliebtheit</strong> (max +15)</div>
          <div style="margin-top:3px;">📖 Lesen levelt das Kloster auf (Lv.1–4) · Freie Arbeiter: <strong>${workers.free}</strong></div>
        </div>
        <div style="display:flex; gap:6px; margin-bottom:10px;">${slotsHtml}</div>
        ${rows}
        ${renderBuildingActionsHtml(building)}
      `
    );

    document.querySelectorAll('.clergy-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = recruitClergy(state, btn.dataset.cid);
        if (res.ok) {
          refreshAll();
          showToast(`${res.clergy.icon} ${res.clergy.name} in Ausbildung!`);
          openKlosterModal(building);
        }
      });
    });

    bindBuildingActions(building);
  }

  // === 6E. WIRTSHAUS (LV.1-4 DURCH KREATIV) ===
  function openWirtshausModal(building) {
    const state = getState();
    const wirt = getWirtshausStats(state);
    const tiers = [
      { lv: 1, label: '🍺 Bier', bonus: '+3', have: state.inventory.bier || 0 },
      { lv: 2, label: '🏺 Met',  bonus: '+4', have: state.inventory.met || 0 },
      { lv: 3, label: '🍷 Edler Wein', bonus: '+5', have: state.inventory.wein || 0 },
      { lv: 4, label: '🍖 Warme Mahlzeiten (Brot/Schinken)', bonus: '+4', have: (state.inventory.brot || 0) + (state.inventory.fleisch || 0) }
    ];

    const rows = tiers.map((t) => {
      const unlocked = wirt.level >= t.lv;
      const active = unlocked && t.have > 0;
      return `
        <div class="goods-row" style="opacity:${unlocked ? 1 : 0.55};">
          <span>${t.label} <span style="font-size:0.74rem; color:#614b34;">(Lv.${t.lv})</span></span>
          <strong style="color:${active ? '#275422' : '#8f2424'};">${unlocked ? (active ? `${t.bonus} aktiv (${t.have})` : 'Leer (0)') : `🔒 Lv.${t.lv}`}</strong>
        </div>
      `;
    }).join('');

    openModal(
      `🍷 Wirtshaus (Lv.${wirt.level}/4)`,
      `
        <p style="font-size:0.82rem; margin-top:0; color:#4a3622;">
          Aktiver Beliebtheits-Bonus: <strong>+${wirt.bonus}</strong>.<br/>
          🎨 <strong>Kreativ</strong>-Minuten leveln das Wirtshaus (Lv.1–4) und schalten neue Sorten frei!
        </p>
        ${rows}
        ${renderBuildingActionsHtml(building)}
      `
    );
    bindBuildingActions(building);
  }

  // === 7. ALLGEMEINES GEBÄUDE ===
  function openBuildingModal(b) {
    if (b.type === 'kornspeicher') return openGranaryModal(b);
    if (b.type === 'vorratslager') return openStockpileModal(b);
    if (b.type === 'waffenkammer') return openArmoryModal(b);
    if (b.type === 'marktstand') return openMarketModal(b);
    if (b.type === 'bergfried') return openKeepModal(b);
    if (b.type === 'bibliothek') return openLibraryModal(b);
    if (b.type === 'kaserne') return openBarracksModal(b);
    if (b.type === 'kloster') return openKlosterModal(b);
    if (b.type === 'wirtshaus') return openWirtshausModal(b);

    const state = getState();
    const def = BUILDINGS[b.type];
    if (def.productionMode === 'queue') return openQueueBuildingModal(b);

    const lv = getBuildingLevel(state, b.type);
    const staffed = isBuildingStaffed(state, b.uid);
    const maxStack = getMaxBuildingStack(state);
    let prodHtml = '';
    if (def.production) {
      const outGood = GOODS[def.production.output];
      const durSec = Math.round(getProductionDurationMs(state, b.type) / 1000);
      prodHtml = `
        <div style="background:#f8eed8; border:1px solid #bda174; border-radius:8px; padding:8px; margin:10px 0; font-size:0.84rem;">
          <div><strong>Erzeugt:</strong> ${def.production.amount}× ${outGood.icon} ${outGood.name} (alle ${durSec} Sek)</div>
          <div style="margin-top:4px;"><strong>Stapel im Gebäude:</strong> ${b.readyCount || 0} / ${maxStack} Ernten</div>
          <div style="margin-top:4px; color:${staffed ? '#614b34' : '#8f2424'}; font-weight:${staffed ? 'normal' : 'bold'};">
            ${staffed ? (b.readyCount > 0 ? '✅ Bereit zum Einsammeln!' : '⏳ Produziert in Echtzeit…') : '⚠️ Kein freier Arbeiter! Baue mehr Wohnhütten.'}
          </div>
        </div>
      `;
    }

    openModal(
      `${def.icon} ${def.name} (Lv.${lv})`,
      `
        <p style="font-size:0.86rem; margin-top:0;">${def.desc}</p>
        ${prodHtml}
        ${b.readyCount > 0 ? `<div class="btn-row"><button class="btn btn-gold" id="btn-b-collect">🌾 Einsammeln</button></div>` : ''}
        ${renderBuildingActionsHtml(b)}
      `
    );

    document.getElementById('btn-b-collect')?.addEventListener('click', () => {
      const res = collectBuildingOutput(state, b.uid);
      if (res.ok) {
        showToast(`+${res.amount}× ${res.good.icon} ${res.good.name} eingelagert!`);
        refreshAll();
        closeModal();
      } else {
        showToast('Das Lager ist voll, mein Lord!');
      }
    });

    bindBuildingActions(b);
  }

  // === 8. BACKUP & TEST ===
  function openBackupModal() {
    const state = getState();
    openModal(
      '💾 Backup & Test-Werkzeuge',
      `
        <p style="font-size:0.84rem; margin-top:0;">
          Dein Spielstand wird lokal gespeichert. Im Testmodus startest du direkt als Kaiser (44×44).
        </p>
        <div style="display:flex; flex-direction:column; gap:8px;">
          <button class="btn btn-gold" id="btn-demo-30">⚡ +30 Min Demo testen (Gold, XP & Level)</button>
          <button class="btn btn-secondary" id="btn-export-json">📤 Spielstand als JSON exportieren</button>
          <label class="btn btn-secondary" style="text-align:center;">
            📥 JSON-Backup importieren
            <input type="file" id="input-import-json" accept=".json" style="display:none;" />
          </label>
          <button class="btn btn-secondary btn-sm" id="btn-reset-kaiser" style="margin-top:6px;">⚜️ Neu starten (Kaiser-Testmodus)</button>
          <button class="btn btn-crimson btn-sm" id="btn-reset-baron">🛡️ Neu starten (Normal ab Baron)</button>
        </div>
      `
    );

    document.getElementById('btn-demo-30')?.addEventListener('click', () => {
      closeModal();
      completeDemoSession(30 * 60);
    });

    document.getElementById('btn-export-json')?.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `burgchronik-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup heruntergeladen!');
    });

    document.getElementById('input-import-json')?.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!parsed || !Array.isArray(parsed.buildings)) throw new Error();
          setState(parsed);
          saveState(parsed);
          refreshAll();
          closeModal();
          showToast('Spielstand geladen, mein Lord!');
        } catch {
          showToast('Ungültige Backup-Datei.');
        }
      };
      reader.readAsText(file);
    });

    document.getElementById('btn-reset-kaiser')?.addEventListener('click', () => {
      const fresh = createInitialState(true);
      setState(fresh);
      saveState(fresh);
      refreshAll();
      closeModal();
      showToast('Kaiser-Testversion neu gestartet!');
    });

    document.getElementById('btn-reset-baron')?.addEventListener('click', () => {
      const fresh = createInitialState(false);
      setState(fresh);
      saveState(fresh);
      refreshAll();
      closeModal();
      showToast('Neue Grafschaft ab Rang Baron gestartet!');
    });
  }

  return {
    openOverviewModal,
    openGranaryModal,
    openStockpileModal,
    openMarketModal,
    openKeepModal,
    openQuestsModal,
    openQueueBuildingModal,
    openBuildingModal,
    openBackupModal
  };
}
