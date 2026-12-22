import { WORLD_SIZE, TEST_START_KAISER, RANKS, ACTIVITIES, BUILDINGS, GOODS, QUESTS, RESEARCHES, TROOPS, CLERGY } from './data.js';

const STORAGE_KEY = 'burgchronik_save_v5';

export function getRankForXp(xp) {
  let current = RANKS[0];
  for (const r of RANKS) {
    if (xp >= r.minXp) current = r;
  }
  return current;
}

export function getNextRank(rankId) {
  return RANKS[rankId + 1] || null;
}

export function getUnlockedBounds(rank) {
  const half = Math.floor(rank.mapSize / 2);
  const center = Math.floor(WORLD_SIZE / 2);
  const min = center - half;
  const max = min + rank.mapSize - 1;
  return { min, max, size: rank.mapSize };
}

// Level 1-4 durch Tracking-Minuten (Lv.2: 30m, Lv.3: 90m, Lv.4: 180m)
export function getActivityLevel(minutes) {
  const thresholds = [0, 30, 90, 180];
  let level = 1;
  for (let i = 1; i < thresholds.length; i++) {
    if (minutes >= thresholds[i]) level = i + 1;
  }
  if (level >= 4) {
    return { level: 4, currentInLevel: 1, neededForNext: 1 };
  }
  const curBase = thresholds[level - 1];
  const nextBase = thresholds[level];
  return {
    level,
    currentInLevel: minutes - curBase,
    neededForNext: nextBase - curBase
  };
}

export function getBuildingLevel(state, buildingType, buildingInstance = null) {
  const def = BUILDINGS[buildingType];
  if (!def) return 1;
  if (def.activityId) {
    const mins = state.activityMinutes[def.activityId] || 0;
    return getActivityLevel(mins).level;
  }
  if (buildingInstance && buildingInstance.customLevel) {
    return Math.min(4, buildingInstance.customLevel);
  }
  return 1;
}

export function getUpgradeCost(b) {
  const def = BUILDINGS[b.type];
  if (!def || !def.upgradeable) return null;
  const curLv = b.customLevel || 1;
  if (curLv >= 4) return null;
  const mult = curLv; // Lv1->2: 1x, Lv2->3: 2x, Lv3->4: 3x
  const cost = { gold: Math.max(25, (def.cost?.gold || 30) * mult) };
  if (def.cost?.holz) cost.holz = def.cost.holz * mult;
  if (def.cost?.stein) cost.stein = def.cost.stein * mult;
  if (curLv >= 2) cost.werkzeug = curLv - 1;
  return cost;
}

export function upgradeBuilding(state, uid) {
  const b = state.buildings.find((item) => item.uid === uid);
  if (!b) return { ok: false };
  const cost = getUpgradeCost(b);
  if (!cost) return { ok: false, reason: 'max_level' };
  if (!canAffordCost(state, cost)) return { ok: false, reason: 'cannot_afford' };
  payCost(state, cost);
  b.customLevel = (b.customLevel || 1) + 1;
  saveState(state);
  return { ok: true, newLevel: b.customLevel };
}

// Start mit 2 Slots, durch Gebäude-Level (1-4) bis zu 5 Slots
export function getQueueMaxSlots(state, buildingType) {
  const lv = getBuildingLevel(state, buildingType);
  return Math.min(5, 2 + (lv - 1));
}

export function hasResearch(state, researchId) {
  return Array.isArray(state.researches) && state.researches.includes(researchId);
}

export function getMaxBuildingStack(state) {
  return hasResearch(state, 'r_masonry') ? 7 : 5;
}

export function isBuffActive(state, buffKey, now = Date.now()) {
  if (!state.buffs) return false;
  if (buffKey === 'focusNextSession') return Boolean(state.buffs.focusNextSession);
  return Boolean(state.buffs[buffKey] && now < state.buffs[buffKey]);
}

const FARM_TYPES = new Set(['weizenfarm', 'obstgarten', 'kuhweide', 'hopfenfeld', 'schweinefarm', 'kraeutergarten', 'imkerei', 'weinberg']);
const TOOL_TYPES = new Set(['holzfaeller', 'steinbruch', 'eisenmine', 'schmiede', 'bogner', 'waffenschmied']);
const BREW_TYPES = new Set(['brauerei', 'weingut']);

export function getProductionDurationMs(state, buildingType, baseSecondsOverride = null) {
  const def = BUILDINGS[buildingType];
  const baseSec = baseSecondsOverride || def?.production?.baseSeconds || 1800;
  const lv = getBuildingLevel(state, buildingType);
  let researchMult = 1;
  if (hasResearch(state, 'r_farming') && FARM_TYPES.has(buildingType)) researchMult *= 1.2;
  if (hasResearch(state, 'r_tools') && TOOL_TYPES.has(buildingType)) researchMult *= 1.2;
  if (hasResearch(state, 'r_brew') && BREW_TYPES.has(buildingType)) researchMult *= 1.25;
  const speedMult = (1 + (lv - 1) * 0.25) * researchMult * (isBuffActive(state, 'growthUntil') ? 2 : 1);
  return Math.max(5000, Math.round((baseSec * 1000) / speedMult));
}

// === 3 LAGER: KORNSPEICHER, VORRATSLAGER, WAFFENKAMMER ===
export function getGranaryCapacity(state) {
  let cap = 25 + (state.granaryExtraLevel || 0) * 20;
  for (const b of state.buildings) {
    const def = BUILDINGS[b.type];
    if (def && def.granaryBonus) cap += def.granaryBonus + ((b.customLevel || 1) - 1) * 15;
  }
  return hasResearch(state, 'r_storage') ? Math.round(cap * 1.25) : cap;
}

export function getUsedGranary(state) {
  let total = 0;
  for (const [id, qty] of Object.entries(state.inventory)) {
    if (GOODS[id]?.storage === 'granary') total += qty || 0;
  }
  return total;
}

export function getStockpileCapacity(state) {
  let cap = 35 + (state.stockpileExtraLevel || 0) * 25;
  for (const b of state.buildings) {
    const def = BUILDINGS[b.type];
    if (def && def.stockpileBonus) cap += def.stockpileBonus + ((b.customLevel || 1) - 1) * 15;
  }
  return hasResearch(state, 'r_storage') ? Math.round(cap * 1.25) : cap;
}

export function getUsedStockpile(state) {
  let total = 0;
  for (const [id, qty] of Object.entries(state.inventory)) {
    if (GOODS[id]?.storage === 'stockpile') total += qty || 0;
  }
  return total;
}

export function getArmoryCapacity(state) {
  let cap = 20 + (state.armoryExtraLevel || 0) * 20;
  for (const b of state.buildings) {
    const def = BUILDINGS[b.type];
    if (def && def.armoryBonus) cap += def.armoryBonus + ((b.customLevel || 1) - 1) * 15;
  }
  return hasResearch(state, 'r_storage') ? Math.round(cap * 1.25) : cap;
}

export function getUsedArmory(state) {
  let total = 0;
  for (const [id, qty] of Object.entries(state.inventory)) {
    if (GOODS[id]?.storage === 'armory') total += qty || 0;
  }
  return total;
}

// === POPULATION, WALLS/SECURITY, CLERGY & WORKERS ===
export function getHousingCap(state) {
  const rank = getRankForXp(state.xp);
  let cap = 6;
  for (const b of state.buildings) {
    const def = BUILDINGS[b.type];
    if (def && def.popBonus) cap += def.popBonus + ((b.customLevel || 1) - 1) * 2;
  }
  return Math.min(cap, rank.maxPop);
}

export function getPopulation(state) {
  const max = getHousingCap(state);
  const current = Math.min(state.population || 6, max);
  return { current, max };
}

export function getWallTowerCapacity(state) {
  let slots = 0;
  for (const b of state.buildings) {
    const def = BUILDINGS[b.type];
    if (def && def.troopSlots) {
      slots += def.troopSlots + (def.upgradeable ? ((b.customLevel || 1) - 1) : 0);
    }
  }
  return slots;
}

export function getSecurityStats(state) {
  const troops = state.troops || { wache: 0, bogenschuetze: 0, ritter: 0 };
  const wallCap = getWallTowerCapacity(state);

  // 1. Guards placed freely in castle: threshold bonus (2->+1, 5->+2, 8->+3)
  const guards = troops.wache || 0;
  const guardBonus = guards >= 8 ? 3 : (guards >= 5 ? 2 : (guards >= 2 ? 1 : 0));

  // 2. Knights & Archers ONLY count if stationed on Walls/Towers!
  const knights = troops.ritter || 0;
  const archers = troops.bogenschuetze || 0;
  const stationedKnights = Math.min(knights, wallCap);
  const remSlots = Math.max(0, wallCap - stationedKnights);
  const stationedArchers = Math.min(archers, remSlots);
  const wallBonus = stationedKnights * 4 + stationedArchers * 2;

  let troopWorkers = guards + knights + archers;
  for (const q of state.barracksQueue || []) {
    const t = TROOPS.find((item) => item.id === q.troopId);
    if (t) troopWorkers += t.workers || 1;
  }

  const securityPoints = guardBonus + wallBonus;
  const popBonus = Math.min(20, securityPoints);
  return {
    guards,
    archers,
    knights,
    stationedArchers,
    stationedKnights,
    wallCap,
    guardBonus,
    wallBonus,
    troopWorkers,
    securityPoints,
    popBonus
  };
}

export function getClergyStats(state) {
  const clergy = state.clergy || { moench: 0, priester: 0, bischof: 0, kardinal: 0 };
  let clergyWorkers = 0;
  let religionBonus = 0;
  for (const c of CLERGY) {
    const cnt = clergy[c.id] || 0;
    clergyWorkers += cnt * (c.workers || 1);
    religionBonus += cnt * c.religionBonus;
  }
  for (const q of state.clergyQueue || []) {
    const c = CLERGY.find((item) => item.id === q.clergyId);
    if (c) clergyWorkers += c.workers || 1;
  }
  const hasMonkDiscount = (clergy.moench || 0) > 0;
  return {
    clergy,
    clergyWorkers,
    religionBonus: Math.min(15, religionBonus),
    hasMonkDiscount
  };
}

export function getBuildingWorkersNeeded(type) {
  const def = BUILDINGS[type];
  if (!def || !def.productionMode) return 0;
  return def.workers || 1;
}

export function getWorkerStats(state) {
  const pop = getPopulation(state).current;
  const troopsUsed = getSecurityStats(state).troopWorkers;
  const clergyUsed = getClergyStats(state).clergyWorkers;
  let buildingsNeeded = 0;
  for (const b of state.buildings) {
    buildingsNeeded += getBuildingWorkersNeeded(b.type);
  }
  const availableForBuildings = Math.max(0, pop - troopsUsed - clergyUsed);
  const assignedBuildings = Math.min(availableForBuildings, buildingsNeeded);
  const free = Math.max(0, pop - troopsUsed - clergyUsed - assignedBuildings);
  const shortage = Math.max(0, buildingsNeeded - availableForBuildings);
  return { totalPop: pop, troopsUsed, clergyUsed, buildingsNeeded, assignedBuildings, free, shortage };
}

export function isBuildingStaffed(state, uid) {
  const pop = getPopulation(state).current;
  const reserved = getSecurityStats(state).troopWorkers + getClergyStats(state).clergyWorkers;
  let remaining = Math.max(0, pop - reserved);
  for (const b of state.buildings) {
    const need = getBuildingWorkersNeeded(b.type);
    if (need === 0) {
      if (b.uid === uid) return true;
      continue;
    }
    const staffed = remaining >= need;
    if (staffed) remaining -= need;
    if (b.uid === uid) return staffed;
  }
  return true;
}

// === COSTS, RESEARCH, BARRACKS & KLOSTER ===
export function canAffordCost(state, cost) {
  if (!cost) return true;
  if ((cost.gold || 0) > state.gold) return false;
  for (const [res, amt] of Object.entries(cost)) {
    if (res === 'gold') continue;
    if ((state.inventory[res] || 0) < amt) return false;
  }
  return true;
}

export function payCost(state, cost) {
  if (!canAffordCost(state, cost)) return false;
  state.gold -= cost.gold || 0;
  for (const [res, amt] of Object.entries(cost)) {
    if (res === 'gold') continue;
    state.inventory[res] = (state.inventory[res] || 0) - amt;
  }
  return true;
}

export function getEffectiveResearchCost(state, r) {
  const disc = getClergyStats(state).hasMonkDiscount ? 0.85 : 1;
  return { ...r.cost, gold: Math.round((r.cost.gold || 0) * disc) };
}

export function buyResearch(state, researchId) {
  const r = RESEARCHES.find((item) => item.id === researchId);
  if (!r) return { ok: false, reason: 'not_found' };
  const libLv = getBuildingLevel(state, 'bibliothek');
  if (libLv < r.minLibLevel) return { ok: false, reason: 'lib_level' };
  if (hasResearch(state, researchId)) return { ok: false, reason: 'already_owned' };
  const effCost = getEffectiveResearchCost(state, r);
  if (!canAffordCost(state, effCost)) return { ok: false, reason: 'cannot_afford' };
  payCost(state, effCost);
  if (!Array.isArray(state.researches)) state.researches = [];
  state.researches.push(researchId);
  saveState(state);
  return { ok: true, research: r };
}

export const BARRACKS_MAX_SLOTS = 3;

export function recruitTroop(state, troopId) {
  const t = TROOPS.find((item) => item.id === troopId);
  if (!t) return { ok: false, reason: 'not_found' };
  if (!Array.isArray(state.barracksQueue)) state.barracksQueue = [];
  if (state.barracksQueue.length >= BARRACKS_MAX_SLOTS) return { ok: false, reason: 'queue_full' };
  const workers = getWorkerStats(state);
  if (workers.free < t.workers) return { ok: false, reason: 'no_free_worker' };
  if (!canAffordCost(state, t.cost)) return { ok: false, reason: 'cannot_afford' };
  payCost(state, t.cost);
  const now = Date.now();
  state.barracksQueue.push({
    troopId: t.id,
    durationMs: (t.trainSeconds || 3600) * 1000,
    startedAt: state.barracksQueue.length === 0 ? now : null
  });
  saveState(state);
  return { ok: true, troop: t };
}

export const KLOSTER_MAX_SLOTS = 2;

export function recruitClergy(state, clergyId) {
  const c = CLERGY.find((item) => item.id === clergyId);
  if (!c) return { ok: false, reason: 'not_found' };
  const klosterLv = getBuildingLevel(state, 'kloster');
  if (klosterLv < c.minKlosterLevel) return { ok: false, reason: 'kloster_level' };
  if (!Array.isArray(state.clergyQueue)) state.clergyQueue = [];
  if (state.clergyQueue.length >= KLOSTER_MAX_SLOTS) return { ok: false, reason: 'queue_full' };
  const workers = getWorkerStats(state);
  if (workers.free < c.workers) return { ok: false, reason: 'no_free_worker' };
  if (!canAffordCost(state, c.cost)) return { ok: false, reason: 'cannot_afford' };
  payCost(state, c.cost);
  const now = Date.now();
  state.clergyQueue.push({
    clergyId: c.id,
    durationMs: (c.trainSeconds || 3600) * 1000,
    startedAt: state.clergyQueue.length === 0 ? now : null
  });
  saveState(state);
  return { ok: true, clergy: c };
}

// === WIRTSHAUS (LV. 1-4) & BELIEBTHEIT ===
export function getWirtshausStats(state) {
  const hasWirtshaus = state.buildings.some((b) => b.type === 'wirtshaus');
  if (!hasWirtshaus) return { active: false, level: 1, bonus: 0, activeDrinks: [] };
  const lv = getBuildingLevel(state, 'wirtshaus');
  let bonus = 0;
  const activeDrinks = [];
  if (lv >= 1 && (state.inventory.bier || 0) > 0) { bonus += 3; activeDrinks.push('bier'); }
  if (lv >= 2 && (state.inventory.met || 0) > 0)  { bonus += 4; activeDrinks.push('met'); }
  if (lv >= 3 && (state.inventory.wein || 0) > 0) { bonus += 5; activeDrinks.push('wein'); }
  if (lv >= 4 && ((state.inventory.brot || 0) > 0 || (state.inventory.fleisch || 0) > 0)) {
    bonus += 4;
    activeDrinks.push('mahlzeit');
  }
  return { active: true, level: lv, bonus, activeDrinks };
}

export function getFoodVarietyCount(state) {
  let count = 0;
  for (const g of Object.values(GOODS)) {
    if (g.food && (state.inventory[g.id] || 0) > 0) count++;
  }
  return count;
}

export function getPopularityBreakdown(state) {
  const lines = [{ label: 'Basiswert', value: 50 }];

  const variety = getFoodVarietyCount(state);
  if (variety > 0) lines.push({ label: `Nahrungsvielfalt (${variety} Sorten)`, value: Math.min(25, variety * 5) });
  if (state.starving) lines.push({ label: 'Hunger (Speicher leer!)', value: -20 });

  if (state.rationLevel === 'half') lines.push({ label: 'Halbe Rationen', value: -6 });
  if (state.rationLevel === 'double') lines.push({ label: 'Doppelte Rationen', value: 8 });

  if (state.taxLevel === 'none') lines.push({ label: 'Keine Steuern', value: 4 });
  if (state.taxLevel === 'low') lines.push({ label: 'Niedrige Steuern', value: -2 });
  if (state.taxLevel === 'normal') lines.push({ label: 'Normale Steuern', value: -8 });

  const wirt = getWirtshausStats(state);
  if (wirt.bonus > 0) lines.push({ label: `Wirtshaus Lv.${wirt.level}`, value: wirt.bonus });

  if (state.buildings.some((b) => b.type === 'kapelle')) lines.push({ label: 'Kapelle', value: 2 });
  if (state.buildings.some((b) => b.type === 'kirche')) lines.push({ label: 'Kirche', value: 5 });
  const clergyBonus = getClergyStats(state).religionBonus;
  if (clergyBonus > 0) lines.push({ label: 'Geistliche (Kloster)', value: clergyBonus });

  const secBonus = getSecurityStats(state).popBonus;
  if (secBonus > 0) lines.push({ label: 'Sicherheit (Kaserne & Mauern)', value: secBonus });

  let decor = 0;
  if (state.buildings.some((b) => b.type === 'brunnen')) decor += 4;
  decor += Math.min(6, state.buildings.filter((b) => b.type === 'baum').length * 2);
  if (decor > 0) lines.push({ label: 'Brunnen & Gärten', value: decor });
  if (hasResearch(state, 'r_court')) lines.push({ label: 'Königliche Hofhaltung', value: 8 });
  if (state.feastUntil && Date.now() < state.feastUntil) lines.push({ label: 'Festmahl / Bewirtung', value: 10 });

  const raw = lines.reduce((sum, l) => sum + l.value, 0);
  return { total: Math.max(0, Math.min(100, raw)), lines };
}

export function getPopularity(state) {
  return getPopularityBreakdown(state).total;
}

export function feedVillagers(state, goodId) {
  const good = GOODS[goodId];
  if (!good || !good.food) return { ok: false };
  if ((state.inventory[goodId] || 0) < 1) return { ok: false };
  state.inventory[goodId] -= 1;
  state.starving = false;
  state.feastUntil = Date.now() + 30 * 60 * 1000;
  const pop = getPopulation(state).current;
  const taxGold = Math.max(6, Math.round(good.popBoost * 0.6 + pop * 0.5));
  state.gold += taxGold;
  saveState(state);
  return { ok: true, taxGold, good };
}

export function collectTaxes(state) {
  const amount = Math.floor(state.taxBank || 0);
  if (amount <= 0) return 0;
  state.taxBank = 0;
  state.gold += amount;
  saveState(state);
  return amount;
}

export function activatePotion(state, goodId) {
  const good = GOODS[goodId];
  if (!good || !good.potion) return { ok: false };
  if ((state.inventory[goodId] || 0) < 1) return { ok: false };
  state.inventory[goodId] -= 1;
  if (!state.buffs) state.buffs = { focusNextSession: false, growthUntil: 0 };
  const now = Date.now();
  if (good.potion === 'focus') {
    state.buffs.focusNextSession = true;
  } else if (good.potion === 'growth') {
    state.buffs.growthUntil = Math.max(now, state.buffs.growthUntil || 0) + 180 * 60 * 1000; // 3 Stunden
  }
  state.usedPotionEver = true;
  saveState(state);
  return { ok: true, good };
}

export function canAffordBuilding(state, type) {
  const def = BUILDINGS[type];
  if (!def || !def.cost) return false;
  return canAffordCost(state, def.cost);
}

export function payBuildingCost(state, type) {
  const def = BUILDINGS[type];
  if (!def || !def.cost) return false;
  return payCost(state, def.cost);
}

export function formatCost(cost) {
  if (!cost) return '';
  const parts = [];
  if (cost.gold) parts.push(`${cost.gold}🪙`);
  for (const [res, amt] of Object.entries(cost)) {
    if (res === 'gold') continue;
    const g = GOODS[res];
    if (g) parts.push(`${amt}${g.icon}`);
  }
  return parts.join(' ');
}

// === MARKET ORDERS & QUESTS ===
const ORDER_TEMPLATES = [
  { title: 'Dorfbäcker',    req: { weizen: 2, aepfel: 2 },   gold: 32,  xp: 20 },
  { title: 'Baumeister',    req: { holz: 4, stein: 2 },      gold: 48,  xp: 28 },
  { title: 'Burgküche',     req: { brot: 2, fleisch: 1 },    gold: 85,  xp: 55 },
  { title: 'Wirtshaus',     req: { bier: 1, brot: 1 },       gold: 68,  xp: 42 },
  { title: 'Schmiedegilde', req: { eisen: 2, holz: 3 },      gold: 58,  xp: 35 },
  { title: 'Festbankett',   req: { fleisch: 2, wein: 1 },    gold: 115, xp: 75 },
  { title: 'Bogenmeister',  req: { bogen: 1, holz: 2 },      gold: 78,  xp: 48 },
  { title: 'Ritterturnier', req: { schwert: 1, honig: 2 },   gold: 120, xp: 80 }
];

export function generateOrders(count = 3) {
  const shuffled = [...ORDER_TEMPLATES].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count).map((tpl, idx) => ({
    id: Date.now() + idx + Math.floor(Math.random() * 1000),
    ...tpl
  }));
}

export function canFulfillOrder(state, order) {
  for (const [goodId, qty] of Object.entries(order.req)) {
    if ((state.inventory[goodId] || 0) < qty) return false;
  }
  return true;
}

export function fulfillOrder(state, orderId) {
  const idx = state.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) return { ok: false };
  const order = state.orders[idx];
  if (!canFulfillOrder(state, order)) return { ok: false };
  for (const [goodId, qty] of Object.entries(order.req)) state.inventory[goodId] -= qty;
  state.gold += order.gold;
  state.xp += order.xp;
  const fresh = ORDER_TEMPLATES[Math.floor(Math.random() * ORDER_TEMPLATES.length)];
  state.orders[idx] = { id: Date.now() + Math.floor(Math.random() * 10000), ...fresh };
  saveState(state);
  return { ok: true, gold: order.gold, xp: order.xp };
}

export function getQuestStatus(state, questId) {
  const claimed = (state.claimedQuests || []).includes(questId);
  let done = false;
  switch (questId) {
    case 'q_variety': done = getFoodVarietyCount(state) >= 3; break;
    case 'q_pig':     done = state.buildings.some((b) => b.type === 'schweinefarm') && (state.inventory.fleisch || 0) >= 2; break;
    case 'q_druid':   done = Boolean(state.usedPotionEver); break;
    case 'q_pop80':   done = getPopularity(state) >= 80; break;
    case 'q_arms':    done = (state.inventory.bogen || 0) >= 1 || (state.inventory.schwert || 0) >= 1; break;
    case 'q_town':    done = getPopulation(state).current >= 16; break;
  }
  return { done, claimed };
}

export function claimQuest(state, questId) {
  const q = QUESTS.find((item) => item.id === questId);
  if (!q) return { ok: false };
  const st = getQuestStatus(state, questId);
  if (!st.done || st.claimed) return { ok: false };
  if (!state.claimedQuests) state.claimedQuests = [];
  state.claimedQuests.push(questId);
  state.gold += q.rewardGold;
  state.xp += q.rewardXp;
  saveState(state);
  return { ok: true, quest: q };
}

export function hasClaimableQuest(state) {
  return QUESTS.some((q) => {
    const st = getQuestStatus(state, q.id);
    return st.done && !st.claimed;
  });
}

// === INITIAL STATE (KAISER TESTVERSION) ===
export function createInitialState(startKaiser = TEST_START_KAISER) {
  const center = Math.floor(WORLD_SIZE / 2);
  const now = Date.now();
  const activityMinutes = {};
  for (const a of ACTIVITIES) activityMinutes[a.id] = 0;

  return {
    gold: startKaiser ? 700 : 120,
    xp: startKaiser ? RANKS[RANKS.length - 1].minXp : 0,
    population: startKaiser ? 16 : 8,
    rationLevel: 'normal',
    taxLevel: 'low',
    taxBank: 0,
    starving: false,
    lastEconTick: now,
    dailyGoalMinutes: 60,
    buffs: { focusNextSession: false, growthUntil: 0 },
    researches: [],
    troops: { wache: startKaiser ? 2 : 0, bogenschuetze: 0, ritter: 0 },
    barracksQueue: [],
    clergy: { moench: 0, priester: 0, bischof: 0, kardinal: 0 },
    clergyQueue: [],
    usedPotionEver: false,
    claimedQuests: [],
    granaryExtraLevel: 0,
    stockpileExtraLevel: 0,
    armoryExtraLevel: 0,
    feastUntil: 0,
    activityMinutes,
    inventory: startKaiser
      ? { weizen: 6, mehl: 2, aepfel: 4, bier: 3, kraeuter: 4, honig: 3, trauben: 4, holz: 28, stein: 24, eisen: 8, werkzeug: 3, bogen: 1, schwert: 1 }
      : { weizen: 2, aepfel: 3, holz: 8, stein: 4 },
    orders: generateOrders(3),
    sessions: [],
    nextBuildingUid: 35,
    buildings: [
      { uid: 1,  type: 'bergfried',     x: center - 1, y: center - 1, placedAt: now },
      { uid: 2,  type: 'kornspeicher',  x: center + 3, y: center - 1, placedAt: now, customLevel: 1 },
      { uid: 3,  type: 'vorratslager',  x: center - 5, y: center - 1, placedAt: now, customLevel: 1 },
      { uid: 4,  type: 'waffenkammer',  x: center - 5, y: center - 4, placedAt: now, customLevel: 1 },
      { uid: 5,  type: 'marktstand',    x: center,     y: center + 3, placedAt: now },
      { uid: 6,  type: 'weizenfarm',    x: center - 4, y: center + 3, placedAt: now, prodStart: now, readyCount: 1 },
      { uid: 7,  type: 'muehle',        x: center - 7, y: center + 3, placedAt: now, queue: [], readyItems: [] },
      { uid: 8,  type: 'baeckerei',     x: center - 7, y: center + 6, placedAt: now, queue: [], readyItems: [] },
      { uid: 9,  type: 'holzfaeller',   x: center + 4, y: center + 3, placedAt: now, prodStart: now, readyCount: 1 },
      { uid: 10, type: 'steinbruch',    x: center + 4, y: center + 6, placedAt: now, prodStart: now, readyCount: 0 },
      { uid: 11, type: 'huette',        x: center + 1, y: center - 4, placedAt: now, customLevel: 1 },
      { uid: 12, type: 'huette',        x: center + 4, y: center - 4, placedAt: now, customLevel: 1 },
      { uid: 13, type: 'bibliothek',    x: center - 1, y: center - 4, placedAt: now },
      { uid: 14, type: 'kloster',       x: center + 7, y: center - 4, placedAt: now },
      { uid: 15, type: 'kaserne',       x: center + 7, y: center,     placedAt: now, customLevel: 1 },
      { uid: 16, type: 'wirtshaus',     x: center - 3, y: center + 6, placedAt: now }
    ]
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.buildings)) return createInitialState();
    if (!Array.isArray(parsed.orders) || parsed.orders.length === 0) parsed.orders = generateOrders(3);
    if (!parsed.buffs) parsed.buffs = { focusNextSession: false, growthUntil: 0 };
    if (!parsed.clergy) parsed.clergy = { moench: 0, priester: 0, bischof: 0, kardinal: 0 };
    if (!parsed.clergyQueue) parsed.clergyQueue = [];
    if (!parsed.barracksQueue) parsed.barracksQueue = [];
    return parsed;
  } catch {
    return createInitialState();
  }
}

export function saveState(state) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

export function isTileOccupied(state, x, y, ignoreUid = null) {
  for (const b of state.buildings) {
    if (b.uid === ignoreUid) continue;
    const size = BUILDINGS[b.type]?.size || 1;
    if (x >= b.x && x < b.x + size && y >= b.y && y < b.y + size) return b;
  }
  return null;
}

export function canPlaceBuilding(state, type, x, y, ignoreUid = null) {
  const def = BUILDINGS[type];
  if (!def) return false;
  const rank = getRankForXp(state.xp);
  const bounds = getUnlockedBounds(rank);
  for (let dx = 0; dx < def.size; dx++) {
    for (let dy = 0; dy < def.size; dy++) {
      const tx = x + dx;
      const ty = y + dy;
      if (tx < bounds.min || tx > bounds.max || ty < bounds.min || ty > bounds.max) return false;
      if (isTileOccupied(state, tx, ty, ignoreUid)) return false;
    }
  }
  return true;
}

// === PRODUCTION & ECONOMY TICK ===
export function enqueueProduction(state, uid, recipeIndex = 0) {
  const b = state.buildings.find((item) => item.uid === uid);
  if (!b) return { ok: false, reason: 'not_found' };
  const def = BUILDINGS[b.type];
  if (!def || def.productionMode !== 'queue') return { ok: false, reason: 'not_queue' };
  const recipe = def.recipes ? def.recipes[recipeIndex] : def.production;
  if (!recipe) return { ok: false, reason: 'no_recipe' };

  if (!Array.isArray(b.queue)) b.queue = [];
  if (!Array.isArray(b.readyItems)) b.readyItems = [];
  const maxSlots = getQueueMaxSlots(state, b.type);
  if (b.queue.length + b.readyItems.length >= maxSlots) return { ok: false, reason: 'queue_full' };

  if (recipe.input) {
    for (const [goodId, qty] of Object.entries(recipe.input)) {
      if ((state.inventory[goodId] || 0) < qty) return { ok: false, reason: 'missing_input', missing: GOODS[goodId] };
    }
    for (const [goodId, qty] of Object.entries(recipe.input)) state.inventory[goodId] -= qty;
  }

  const now = Date.now();
  b.queue.push({
    output: recipe.output,
    amount: recipe.amount,
    baseSeconds: recipe.baseSeconds,
    startedAt: b.queue.length === 0 ? now : null
  });
  saveState(state);
  return { ok: true };
}

export function tickProduction(state, now = Date.now()) {
  let changed = false;
  const maxStack = getMaxBuildingStack(state);

  for (const b of state.buildings) {
    const def = BUILDINGS[b.type];
    if (!def || (!def.production && !def.recipes)) continue;
    if (!isBuildingStaffed(state, b.uid)) continue;

    if (def.productionMode === 'auto') {
      if ((b.readyCount || 0) >= maxStack) continue;
      if (!b.prodStart) { b.prodStart = now; changed = true; }
      const dur = getProductionDurationMs(state, b.type);
      while ((b.readyCount || 0) < maxStack && b.prodStart && now - b.prodStart >= dur) {
        b.readyCount = (b.readyCount || 0) + 1;
        b.prodStart += dur;
        changed = true;
      }
      if ((b.readyCount || 0) >= maxStack) b.prodStart = null;
    } else if (def.productionMode === 'queue') {
      if (!Array.isArray(b.queue) || b.queue.length === 0) continue;
      if (!Array.isArray(b.readyItems)) b.readyItems = [];
      if (!b.queue[0].startedAt) { b.queue[0].startedAt = now; changed = true; }
      while (b.queue.length > 0 && b.queue[0].startedAt) {
        const dur = getProductionDurationMs(state, b.type, b.queue[0].baseSeconds);
        if (now - b.queue[0].startedAt < dur) break;
        const finished = b.queue.shift();
        b.readyItems.push({ output: finished.output, amount: finished.amount });
        if (b.queue.length > 0) b.queue[0].startedAt = finished.startedAt + dur;
        changed = true;
      }
    }
  }

  // Barracks queue
  if (Array.isArray(state.barracksQueue) && state.barracksQueue.length > 0) {
    if (!state.barracksQueue[0].startedAt) { state.barracksQueue[0].startedAt = now; changed = true; }
    while (state.barracksQueue.length > 0 && state.barracksQueue[0].startedAt) {
      const cur = state.barracksQueue[0];
      if (now - cur.startedAt < cur.durationMs) break;
      const doneAt = cur.startedAt + cur.durationMs;
      state.barracksQueue.shift();
      if (!state.troops) state.troops = { wache: 0, bogenschuetze: 0, ritter: 0 };
      state.troops[cur.troopId] = (state.troops[cur.troopId] || 0) + 1;
      if (state.barracksQueue.length > 0) state.barracksQueue[0].startedAt = doneAt;
      changed = true;
    }
  }

  // Kloster clergy queue
  if (Array.isArray(state.clergyQueue) && state.clergyQueue.length > 0) {
    if (!state.clergyQueue[0].startedAt) { state.clergyQueue[0].startedAt = now; changed = true; }
    while (state.clergyQueue.length > 0 && state.clergyQueue[0].startedAt) {
      const cur = state.clergyQueue[0];
      if (now - cur.startedAt < cur.durationMs) break;
      const doneAt = cur.startedAt + cur.durationMs;
      state.clergyQueue.shift();
      if (!state.clergy) state.clergy = { moench: 0, priester: 0, bischof: 0, kardinal: 0 };
      state.clergy[cur.clergyId] = (state.clergy[cur.clergyId] || 0) + 1;
      if (state.clergyQueue.length > 0) state.clergyQueue[0].startedAt = doneAt;
      changed = true;
    }
  }

  // Economy tick every 30 minutes (max 2 offline cycles)
  const ECON_INTERVAL = 30 * 60 * 1000;
  if (!state.lastEconTick) state.lastEconTick = now;
  const elapsedTicks = Math.min(2, Math.floor((now - state.lastEconTick) / ECON_INTERVAL));

  if (elapsedTicks > 0) {
    state.lastEconTick = now;
    changed = true;
    const foodIds = Object.values(GOODS).filter((g) => g.food).map((g) => g.id);

    for (let t = 0; t < elapsedTicks; t++) {
      // 1. Food consumption (1 per 15 pop per 30 min)
      const baseEat = Math.max(1, Math.ceil((state.population || 6) / 15));
      const rationMult = state.rationLevel === 'double' ? 2 : (state.rationLevel === 'half' ? 0.5 : 1);
      const eatAmount = Math.max(1, Math.round(baseEat * rationMult));
      let eaten = 0;
      for (let i = 0; i < eatAmount; i++) {
        const avail = foodIds.find((id) => (state.inventory[id] || 0) > 0);
        if (avail) { state.inventory[avail] -= 1; eaten++; }
      }
      state.starving = eaten < eatAmount;

      // 2. Wirtshaus consumes active drinks (high consumption for Bier/Met/Wein!)
      const wirt = getWirtshausStats(state);
      for (const drinkId of wirt.activeDrinks) {
        if (drinkId !== 'mahlzeit' && (state.inventory[drinkId] || 0) > 0) {
          state.inventory[drinkId] -= 1;
        }
      }

      // 3. Popularity -> Population & Taxes
      const popScore = getPopularity(state);
      const housingCap = getHousingCap(state);
      if (popScore >= 75 && state.population < housingCap) {
        state.population = Math.min(housingCap, state.population + 2);
      } else if (popScore >= 55 && state.population < housingCap) {
        state.population = Math.min(housingCap, state.population + 1);
      } else if (popScore < 45 && state.population > 4) {
        state.population -= 1;
      }

      if (popScore >= 50 && state.taxLevel !== 'none') {
        const rate = state.taxLevel === 'normal' ? 0.65 : 0.35;
        state.taxBank = Math.min(250, (state.taxBank || 0) + Math.max(1, Math.round(state.population * rate)));
      }
    }
  }

  return changed;
}

export function getBuildingReadyCount(b) {
  const def = BUILDINGS[b.type];
  if (!def) return 0;
  if (def.productionMode === 'queue') return (b.readyItems || []).length;
  return b.readyCount || 0;
}

function getStorageCheck(state, storageType) {
  if (storageType === 'granary') return { cap: getGranaryCapacity(state), used: getUsedGranary(state), fullReason: 'granary_full' };
  if (storageType === 'armory')  return { cap: getArmoryCapacity(state),  used: getUsedArmory(state),  fullReason: 'armory_full' };
  return { cap: getStockpileCapacity(state), used: getUsedStockpile(state), fullReason: 'stockpile_full' };
}

export function collectBuildingOutput(state, uid) {
  const b = state.buildings.find((item) => item.uid === uid);
  if (!b) return { ok: false, reason: 'not_found' };
  const def = BUILDINGS[b.type];

  if (def.productionMode === 'queue') {
    if (!b.readyItems || b.readyItems.length === 0) return { ok: false, reason: 'not_ready' };
    const collected = [];
    while (b.readyItems.length > 0) {
      const item = b.readyItems[0];
      const good = GOODS[item.output];
      const st = getStorageCheck(state, good.storage);
      if (st.used + item.amount > st.cap) {
        if (collected.length > 0) {
          saveState(state);
          return { ok: true, good: GOODS[collected[0].output], amount: collected.reduce((s, c) => s + c.amount, 0) };
        }
        return { ok: false, reason: st.fullReason };
      }
      state.inventory[good.id] = (state.inventory[good.id] || 0) + item.amount;
      collected.push(b.readyItems.shift());
    }
    saveState(state);
    return { ok: true, good: GOODS[collected[0].output], amount: collected.reduce((s, c) => s + c.amount, 0) };
  }

  if (!(b.readyCount > 0)) return { ok: false, reason: 'not_ready' };
  const good = GOODS[def.production.output];
  const amount = def.production.amount * b.readyCount;
  const st = getStorageCheck(state, good.storage);
  if (st.used + amount > st.cap) return { ok: false, reason: st.fullReason };
  state.inventory[good.id] = (state.inventory[good.id] || 0) + amount;
  b.readyCount = 0;
  b.prodStart = Date.now();
  saveState(state);
  return { ok: true, good, amount };
}

export function collectAllReady(state) {
  let collectedBuildings = 0;
  let totalItems = 0;
  let fullWarning = false;
  for (const b of state.buildings) {
    if (getBuildingReadyCount(b) <= 0) continue;
    const res = collectBuildingOutput(state, b.uid);
    if (res.ok) { collectedBuildings++; totalItems += res.amount; }
    else fullWarning = true;
  }
  return { collectedBuildings, totalItems, fullWarning };
}

export function sellGood(state, goodId, amount = 1) {
  const have = state.inventory[goodId] || 0;
  const qty = Math.min(have, amount);
  if (qty <= 0) return 0;
  const earned = qty * GOODS[goodId].sellGold;
  state.inventory[goodId] -= qty;
  state.gold += earned;
  saveState(state);
  return earned;
}

// === TRACKER STATS (TODAY, STREAK, LAST 7 DAYS) ===
function toDayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getTodayMinutes(state) {
  const today = toDayKey(Date.now());
  return (state.sessions || []).reduce((sum, s) => (toDayKey(s.timestamp) === today ? sum + (s.minutes || 0) : sum), 0);
}

export function getLast7DaysMinutes(state) {
  const labels = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const result = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = toDayKey(d.getTime());
    const mins = (state.sessions || []).reduce((sum, s) => (toDayKey(s.timestamp) === key ? sum + (s.minutes || 0) : sum), 0);
    result.push({ label: labels[d.getDay()], minutes: mins, isToday: i === 0 });
  }
  return result;
}

export function getStreakDays(state) {
  const days = new Set((state.sessions || []).map((s) => toDayKey(s.timestamp)));
  if (days.size === 0) return 0;
  let streak = 0;
  const cursor = new Date();
  if (!days.has(toDayKey(cursor.getTime()))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(toDayKey(cursor.getTime()))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function recordActivitySession(state, activityId, durationSeconds) {
  const minutes = Math.max(1, Math.round(durationSeconds / 60));
  const act = ACTIVITIES.find((a) => a.id === activityId) || ACTIVITIES[0];
  const oldRank = getRankForXp(state.xp);
  const oldActLv = getActivityLevel(state.activityMinutes[activityId] || 0).level;

  const bergfriedLv = getBuildingLevel(state, 'bergfried');
  const hasBibliothek = state.buildings.some((b) => b.type === 'bibliothek');
  const bibLv = hasBibliothek ? getBuildingLevel(state, 'bibliothek') : 1;
  const popularity = getPopularity(state);

  const focusMult = state.buffs?.focusNextSession ? 1.25 : 1;
  if (state.buffs?.focusNextSession) state.buffs.focusNextSession = false;

  const popGoldMult = 1 + Math.max(0, (popularity - 50) / 200);
  const goldMult = (1 + (bergfriedLv - 1) * 0.1) * popGoldMult * focusMult;
  const xpMult = (1 + (hasBibliothek ? (bibLv - 1) * 0.1 : 0)) * focusMult;

  const goldEarned = Math.max(3, Math.round(minutes * act.goldPerMin * goldMult));
  const xpEarned = Math.max(5, Math.round(minutes * act.xpPerMin * xpMult));

  state.gold += goldEarned;
  state.xp += xpEarned;
  state.activityMinutes[activityId] = (state.activityMinutes[activityId] || 0) + minutes;

  const newRank = getRankForXp(state.xp);
  const newActLv = getActivityLevel(state.activityMinutes[activityId]).level;

  state.sessions.unshift({
    id: Date.now(),
    activityId,
    minutes,
    goldEarned,
    xpEarned,
    timestamp: Date.now()
  });
  if (state.sessions.length > 100) state.sessions.length = 100;

  saveState(state);
  return {
    minutes,
    goldEarned,
    xpEarned,
    rankedUp: newRank.id > oldRank.id ? newRank : null,
    leveledUp: newActLv > oldActLv ? newActLv : null
  };
}
