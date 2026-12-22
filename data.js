export const WORLD_SIZE = 44;

// Testmodus: Startet neue Spielstände direkt auf Rang Kaiser (44x44, alles freigeschaltet)
export const TEST_START_KAISER = true;

export const RANKS = [
  { id: 0, name: 'Baron',     minXp: 0,     mapSize: 24, maxPop: 20,  crest: '🛡️' },
  { id: 1, name: 'Graf',      minXp: 300,   mapSize: 26, maxPop: 32,  crest: '⚔️' },
  { id: 2, name: 'Fürst',     minXp: 600,   mapSize: 28, maxPop: 40,  crest: '⚔️' },
  { id: 3, name: 'Herzog',    minXp: 900,   mapSize: 32, maxPop: 70,  crest: '🏰' },
  { id: 4, name: 'Erzherzog', minXp: 2000,  mapSize: 36, maxPop: 110, crest: '🦅' },
  { id: 5, name: 'König',     minXp: 4200,  mapSize: 40, maxPop: 160, crest: '👑' },
  { id: 6, name: 'Kaiser',    minXp: 8000,  mapSize: 44, maxPop: 250, crest: '⚜️' }
];

// Individuelles Langfrist-Balancing pro Aktivität (Tracking-Minuten sind der Hauptmotor!)
export const ACTIVITIES = [
  {
    id: 'lesen',
    name: 'Lesen',
    icon: '📖',
    goldPerMin: 1.4,
    xpPerMin: 1.6,
    linkedBuildings: ['bibliothek', 'kloster'],
    linkedLabel: 'Bibliothek & Kloster',
    effectText: 'Schaltet Forschungen & Kloster-Stufen (Lv.1–4) frei'
  },
  {
    id: 'lernen',
    name: 'Lernen',
    icon: '✒️',
    goldPerMin: 1.9,
    xpPerMin: 1.7,
    linkedBuildings: ['bergfried', 'schmiede'],
    linkedLabel: 'Bergfried & Schmiede',
    effectText: '+10 % Gold-Ertrag & schnellere Schmiede (Lv.1–4)'
  },
  {
    id: 'sport',
    name: 'Sport / Bewegung',
    icon: '🏋️',
    goldPerMin: 1.7,
    xpPerMin: 1.8,
    linkedBuildings: ['weizenfarm', 'muehle', 'steinbruch', 'eisenmine', 'waffenschmied'],
    linkedLabel: 'Farm, Mühle & Minen',
    effectText: 'Schnellere Farm-, Mühlen- & Minen-Produktion'
  },
  {
    id: 'kochen',
    name: 'Haushalt',
    icon: '🥖',
    goldPerMin: 1.4,
    xpPerMin: 1.4,
    linkedBuildings: ['baeckerei', 'schweinefarm'],
    linkedLabel: 'Bäckerei & Schweinefarm',
    effectText: 'Schnellere Brot- & Schinken-Produktion'
  },
  {
    id: 'draussen',
    name: 'Spazieren',
    icon: '🌳',
    goldPerMin: 1.5,
    xpPerMin: 1.5,
    linkedBuildings: ['obstgarten', 'kaeserei', 'kuhweide', 'holzfaeller', 'weinberg', 'imkerei', 'kraeutergarten'],
    linkedLabel: 'Obst, Käserei & Natur',
    effectText: 'Schnellere Natur- & Holz-Produktion'
  },
  {
    id: 'kreativ',
    name: 'Kreativ',
    icon: '🍷',
    goldPerMin: 1.3,
    xpPerMin: 1.3,
    linkedBuildings: ['brauerei', 'weingut', 'wirtshaus', 'bogner', 'druidenhuette'],
    linkedLabel: 'Wirtshaus, Brauerei & Kunst',
    effectText: 'Schaltet Wirtshaus-Sorten (Lv.1–4) frei'
  }
];

export const GOODS = {
  // === KORNSPEICHER (Nahrung, Agrar, Getränke & Tränke) ===
  weizen:         { id: 'weizen',         name: 'Weizen',         icon: '🌾', sellGold: 4,  storage: 'granary' },
  mehl:           { id: 'mehl',           name: 'Mehl',           icon: '🥡', sellGold: 10, storage: 'granary' },
  brot:           { id: 'brot',           name: 'Brot',           icon: '🍞', sellGold: 22, storage: 'granary', food: true, popBoost: 14 },
  aepfel:         { id: 'aepfel',         name: 'Äpfel',          icon: '🍎', sellGold: 8,  storage: 'granary', food: true, popBoost: 8 },
  milch:          { id: 'milch',          name: 'Milch',          icon: '🥛', sellGold: 7,  storage: 'granary' },
  kaese:          { id: 'kaese',          name: 'Käse',           icon: '🧀', sellGold: 20, storage: 'granary', food: true, popBoost: 14 },
  fleisch:        { id: 'fleisch',        name: 'Schinken',       icon: '🍖', sellGold: 24, storage: 'granary', food: true, popBoost: 18 },
  hopfen:         { id: 'hopfen',         name: 'Hopfen',         icon: '🌿', sellGold: 9,  storage: 'granary' },
  honig:          { id: 'honig',          name: 'Honig',          icon: '🍯', sellGold: 12, storage: 'granary', food: true, popBoost: 10 },
  bier:           { id: 'bier',           name: 'Bier',           icon: '🍺', sellGold: 26, storage: 'granary', drink: true },
  met:            { id: 'met',            name: 'Met',            icon: '🏺', sellGold: 32, storage: 'granary', drink: true },
  trauben:        { id: 'trauben',        name: 'Weintrauben',    icon: '🍇', sellGold: 11, storage: 'granary' },
  wein:           { id: 'wein',           name: 'Edler Wein',     icon: '🍷', sellGold: 40, storage: 'granary', drink: true },
  kraeuter:       { id: 'kraeuter',       name: 'Heilkräuter',    icon: '🪴', sellGold: 10, storage: 'granary' },
  fokus_trank:    { id: 'fokus_trank',    name: 'Fokus-Elixier',  icon: '🧪', sellGold: 45, storage: 'granary', potion: 'focus', desc: '+25 % Gold & XP für deine nächste komplette Tracking-Session' },
  wachstum_trank: { id: 'wachstum_trank', name: 'Wachstumstrank', icon: '⚗️', sellGold: 45, storage: 'granary', potion: 'growth', desc: '2× Produktionstempo für alle Gebäude (3 Stunden)' },

  // === VORRATSLAGER (Baumaterialien) ===
  holz:           { id: 'holz',           name: 'Holz',           icon: '🪵', sellGold: 5,  storage: 'stockpile' },
  stein:          { id: 'stein',          name: 'Stein',          icon: '🪨', sellGold: 8,  storage: 'stockpile' },
  eisen:          { id: 'eisen',          name: 'Eisen',          icon: '⛓️', sellGold: 14, storage: 'stockpile' },

  // === WAFFENKAMMER (Werkzeug & Waffen) ===
  werkzeug:       { id: 'werkzeug',       name: 'Werkzeug',       icon: '⚒️', sellGold: 32, storage: 'armory' },
  bogen:          { id: 'bogen',          name: 'Langbogen',      icon: '🏹', sellGold: 36, storage: 'armory' },
  schwert:        { id: 'schwert',        name: 'Ritterschwert',  icon: '⚔️', sellGold: 55, storage: 'armory' }
};

export const QUESTS = [
  { id: 'q_variety', title: 'Nahrungsvielfalt',    desc: 'Halte mindestens 3 verschiedene Nahrungssorten gleichzeitig im Kornspeicher.', rewardGold: 80,  rewardXp: 60 },
  { id: 'q_pig',     title: 'Schinken für die Tafel', desc: 'Baue eine Schweinefarm und lagere mindestens 2× Schinken ein.',            rewardGold: 70,  rewardXp: 50 },
  { id: 'q_druid',   title: 'Alchemie des Druiden', desc: 'Braue einen Zaubertrank in der Druidenhütte und aktiviere ihn.',             rewardGold: 100, rewardXp: 80 },
  { id: 'q_pop80',   title: 'Geliebter Herrscher',  desc: 'Erreiche eine Beliebtheit von mindestens 80 im Bergfried.',                 rewardGold: 120, rewardXp: 100 },
  { id: 'q_arms',    title: 'Meister-Handwerker',   desc: 'Stelle mindestens 1× Langbogen oder 1× Ritterschwert her.',                 rewardGold: 95,  rewardXp: 75 },
  { id: 'q_town',    title: 'Wachsende Stadt',      desc: 'Erreiche mindestens 16 Einwohner in deiner Burg.',                          rewardGold: 110, rewardXp: 85 }
];

// Bibliotheks-Forschungen gekoppelt an Bibliotheks-Level (1-4 durch Lesen!)
export const RESEARCHES = [
  { id: 'r_farming', name: 'Dreifelderwirtschaft', icon: '🌾', minLibLevel: 1, cost: { gold: 90, weizen: 4 },    desc: '+20 % schnelleres Wachstum auf allen Farmen & Weingärten.' },
  { id: 'r_storage', name: 'Meister-Lagerhaltung', icon: '📦', minLibLevel: 1, cost: { gold: 110, holz: 8 },     desc: '+25 % mehr Kapazität in allen 3 Lagern.' },
  { id: 'r_tools',   name: 'Bessere Werkzeuge',    icon: '⚒️', minLibLevel: 2, cost: { gold: 130, werkzeug: 1 }, desc: '+20 % schnellere Rohstoff- & Handwerksbetriebe.' },
  { id: 'r_masonry', name: 'Vorratsspeicher-Ausbau', icon: '🧱', minLibLevel: 2, cost: { gold: 120, stein: 8 },  desc: 'Auto-Gebäude können +2 zusätzliche Ernten stapeln.' },
  { id: 'r_brew',    name: 'Meister-Braukunst',    icon: '🍺', minLibLevel: 3, cost: { gold: 150, bier: 2 },     desc: 'Brauerei & Weingut arbeiten 25 % schneller.' },
  { id: 'r_court',   name: 'Königliche Hofhaltung', icon: '👑', minLibLevel: 4, cost: { gold: 200, wein: 2 },    desc: '+8 dauerhafte Beliebtheit in Eurer gesamten Grafschaft.' }
];

// Kaserne: Clash-of-Clans Langzeit-Ausbildung
export const TROOPS = [
  {
    id: 'wache',
    name: 'Stadtwache',
    icon: '🛡️',
    cost: { gold: 25 },
    workers: 1,
    security: 1,
    needsWall: false,
    trainSeconds: 12 * 3600, // 12 Stunden
    desc: 'Patrouilliert frei in der Burg (Bonus ab 2 / 5 / 8 Wachen · 12 Std).'
  },
  {
    id: 'bogenschuetze',
    name: 'Bogenschütze',
    icon: '🏹',
    cost: { gold: 40, bogen: 1 },
    workers: 1,
    security: 2,
    needsWall: true,
    trainSeconds: 48 * 3600, // 2 Tage
    desc: 'Stationiert auf Mauer/Turm (+2 Sicherheit · 2 Tage Ausbildung).'
  },
  {
    id: 'ritter',
    name: 'Burgritter',
    icon: '⚔️',
    cost: { gold: 75, schwert: 1 },
    workers: 1,
    security: 4,
    needsWall: true,
    trainSeconds: 120 * 3600, // 5 Tage
    desc: 'Stationiert auf Mauer/Turm (+4 Sicherheit · 5 Tage Ausbildung).'
  }
];

// Kloster: Geistlicher Entwicklungspfad (Lv.1-4 durch Lesen!)
export const CLERGY = [
  { id: 'moench',   name: 'Mönch',    icon: '🕯️', minKlosterLevel: 1, cost: { gold: 30 },           workers: 1, religionBonus: 1, trainSeconds: 6 * 3600,   desc: 'Hilft in Kapelle & Bibliothek (−15 % Forschungskosten · 6 Std).' },
  { id: 'priester', name: 'Priester', icon: '✝️',  minKlosterLevel: 2, cost: { gold: 60, wein: 1 },  workers: 1, religionBonus: 3, trainSeconds: 24 * 3600,  desc: 'Besetzt Kapelle/Kirche (+3 Beliebtheit · 1 Tag).' },
  { id: 'bischof',  name: 'Bischof',  icon: '⛪',  minKlosterLevel: 3, cost: { gold: 110, wein: 2 }, workers: 1, religionBonus: 5, trainSeconds: 72 * 3600,  desc: 'Hoher Geistlicher (+5 Beliebtheit · 3 Tage).' },
  { id: 'kardinal', name: 'Kardinal', icon: '👑',  minKlosterLevel: 4, cost: { gold: 200, wein: 3 }, workers: 1, religionBonus: 8, trainSeconds: 144 * 3600, desc: 'Höchster geistlicher Rang (+8 Beliebtheit · 6 Tage).' }
];

export const BUILDING_CATEGORIES = [
  { id: 'wirtschaft', label: 'Wirtschaft', icon: '🌾' },
  { id: 'rohstoffe',  label: 'Rohstoffe',  icon: '🪵' },
  { id: 'wehr',       label: 'Burg & Wehr', icon: '🏰' },
  { id: 'dorf',       label: 'Dorf & Pracht', icon: '🏘️' }
];

export const BUILDINGS = {
  // === KERN & LAGER ===
  bergfried: {
    id: 'bergfried',
    name: 'Bergfried',
    icon: '🏰',
    size: 3,
    cost: { gold: 0 },
    minRank: 0,
    category: 'wehr',
    unique: true,
    activityId: 'lernen',
    desc: 'Herz Eurer Burg (Lv.1–4 durch Lernen). Zeigt Beliebtheit, Rationen & Steuern.'
  },
  kornspeicher: {
    id: 'kornspeicher',
    name: 'Kornspeicher',
    icon: '🏚️',
    size: 3,
    cost: { gold: 30, holz: 6 },
    minRank: 0,
    category: 'wirtschaft',
    upgradeable: true,
    granaryBonus: 30,
    desc: 'Lagert Nahrung & Getränke (+30 Platz, +15 pro Upgrade-Level).'
  },
  vorratslager: {
    id: 'vorratslager',
    name: 'Vorratslager',
    icon: '📦',
    size: 3,
    cost: { gold: 30, holz: 6 },
    minRank: 0,
    category: 'rohstoffe',
    upgradeable: true,
    stockpileBonus: 40,
    desc: 'Lagert Holz, Stein & Eisen (+40 Platz, +15 pro Upgrade-Level).'
  },
  waffenkammer: {
    id: 'waffenkammer',
    name: 'Waffenkammer',
    icon: '⚔️',
    size: 2,
    cost: { gold: 45, holz: 6, stein: 4 },
    minRank: 1,
    category: 'rohstoffe',
    upgradeable: true,
    armoryBonus: 30,
    desc: 'Lagert Werkzeug, Langbögen & Ritterschwerter (+30 Platz).'
  },
  marktstand: {
    id: 'marktstand',
    name: 'Marktstand',
    icon: '⚖️',
    size: 2,
    cost: { gold: 45, holz: 4 },
    minRank: 0,
    category: 'wirtschaft',
    desc: 'Waren gegen Gold verkaufen & Händler-Aufträge erfüllen.'
  },

  // === ROHSTOFFE & HANDWERK (LANGZEIT-ZEITEN) ===
  holzfaeller: {
    id: 'holzfaeller',
    name: 'Holzfäller',
    icon: '🪵',
    size: 2,
    cost: { gold: 20 },
    minRank: 0,
    category: 'rohstoffe',
    activityId: 'draussen',
    productionMode: 'auto',
    production: { output: 'holz', amount: 2, baseSeconds: 30 * 60 },
    desc: 'Fällt Bauholz (30 Min · stapelt im Gebäude).'
  },
  steinbruch: {
    id: 'steinbruch',
    name: 'Steinbruch',
    icon: '🪨',
    size: 2,
    cost: { gold: 35, holz: 4 },
    minRank: 0,
    category: 'rohstoffe',
    activityId: 'sport',
    productionMode: 'auto',
    production: { output: 'stein', amount: 1, baseSeconds: 60 * 60 },
    desc: 'Bricht Quaderstein (1 Std · stapelt im Gebäude).'
  },
  eisenmine: {
    id: 'eisenmine',
    name: 'Eisenmine',
    icon: '⛏️',
    size: 2,
    cost: { gold: 55, holz: 6, stein: 4 },
    minRank: 2,
    category: 'rohstoffe',
    activityId: 'sport',
    productionMode: 'auto',
    production: { output: 'eisen', amount: 1, baseSeconds: 120 * 60 },
    desc: 'Fördert Eisenerz für die Schmiede (2 Std).'
  },
  schmiede: {
    id: 'schmiede',
    name: 'Schmiede',
    icon: '⚒️',
    size: 2,
    cost: { gold: 75, holz: 4, stein: 6 },
    minRank: 2,
    category: 'rohstoffe',
    activityId: 'lernen',
    productionMode: 'queue',
    production: { input: { eisen: 2, holz: 1 }, output: 'werkzeug', amount: 1, baseSeconds: 240 * 60 },
    desc: 'Schmiedet Eisen & Holz zu Werkzeug (4 Std).'
  },
  bogner: {
    id: 'bogner',
    name: 'Bogner',
    icon: '🏹',
    size: 2,
    cost: { gold: 65, holz: 8 },
    minRank: 2,
    category: 'rohstoffe',
    activityId: 'kreativ',
    productionMode: 'queue',
    production: { input: { holz: 3 }, output: 'bogen', amount: 1, baseSeconds: 300 * 60 },
    desc: 'Fertigt Langbögen aus Holz für Bogenschützen (5 Std).'
  },
  waffenschmied: {
    id: 'waffenschmied',
    name: 'Waffenschmied',
    icon: '⚔️',
    size: 2,
    cost: { gold: 105, stein: 6, werkzeug: 1 },
    minRank: 3,
    category: 'rohstoffe',
    activityId: 'sport',
    productionMode: 'queue',
    production: { input: { eisen: 2, holz: 1 }, output: 'schwert', amount: 1, baseSeconds: 720 * 60 },
    desc: 'Schmiedet edle Ritterschwerter für Burgritter (12 Std).'
  },

  // === NAHRUNG, GETRÄNKE & ALCHEMIE ===
  weizenfarm: {
    id: 'weizenfarm',
    name: 'Weizenfarm',
    icon: '🌾',
    size: 2,
    cost: { gold: 25, holz: 2 },
    minRank: 0,
    category: 'wirtschaft',
    activityId: 'sport',
    productionMode: 'auto',
    production: { output: 'weizen', amount: 2, baseSeconds: 30 * 60 },
    desc: 'Erzeugt Weizen (30 Min · stapelt im Gebäude).'
  },
  obstgarten: {
    id: 'obstgarten',
    name: 'Obstgarten',
    icon: '🍎',
    size: 2,
    cost: { gold: 35, holz: 3 },
    minRank: 0,
    category: 'wirtschaft',
    activityId: 'draussen',
    productionMode: 'auto',
    production: { output: 'aepfel', amount: 2, baseSeconds: 40 * 60 },
    desc: 'Liefert frische Äpfel (40 Min · stapelt im Gebäude).'
  },
  muehle: {
    id: 'muehle',
    name: 'Windmühle',
    icon: '🌬️',
    size: 2,
    cost: { gold: 55, holz: 6, stein: 2 },
    minRank: 2,
    category: 'wirtschaft',
    activityId: 'sport',
    productionMode: 'queue',
    production: { input: { weizen: 2 }, output: 'mehl', amount: 1, baseSeconds: 60 * 60 },
    desc: 'Mahlt 2× Weizen zu Mehl (1 Std).'
  },
  baeckerei: {
    id: 'baeckerei',
    name: 'Bäckerei',
    icon: '🥖',
    size: 2,
    cost: { gold: 65, holz: 4, stein: 4 },
    minRank: 2,
    category: 'wirtschaft',
    activityId: 'kochen',
    productionMode: 'queue',
    production: { input: { mehl: 1 }, output: 'brot', amount: 2, baseSeconds: 90 * 60 },
    desc: 'Backt 1× Mehl zu 2× frischem Brot (1,5 Std).'
  },
  schweinefarm: {
    id: 'schweinefarm',
    name: 'Schweinefarm',
    icon: '🐷',
    size: 2,
    cost: { gold: 60, holz: 5 },
    minRank: 2,
    category: 'wirtschaft',
    activityId: 'kochen',
    productionMode: 'auto',
    production: { output: 'fleisch', amount: 2, baseSeconds: 120 * 60 },
    desc: 'Liefert herzhaften Schinken (2 Std).'
  },
  kraeutergarten: {
    id: 'kraeutergarten',
    name: 'Kräutergarten',
    icon: '🪴',
    size: 2,
    cost: { gold: 50, holz: 4 },
    minRank: 2,
    category: 'wirtschaft',
    activityId: 'draussen',
    productionMode: 'auto',
    production: { output: 'kraeuter', amount: 2, baseSeconds: 60 * 60 },
    desc: 'Züchtet Heilkräuter für die Druidenhütte (1 Std).'
  },
  imkerei: {
    id: 'imkerei',
    name: 'Imkerei',
    icon: '🐝',
    size: 2,
    cost: { gold: 55, holz: 4 },
    minRank: 2,
    category: 'wirtschaft',
    activityId: 'draussen',
    productionMode: 'auto',
    production: { output: 'honig', amount: 2, baseSeconds: 75 * 60 },
    desc: 'Erzeugt goldenen Honig für Met & Zaubertränke (75 Min).'
  },
  druidenhuette: {
    id: 'druidenhuette',
    name: 'Druidenhütte',
    icon: '🧪',
    size: 2,
    cost: { gold: 95, holz: 6, stein: 4 },
    minRank: 3,
    category: 'wirtschaft',
    activityId: 'kreativ',
    productionMode: 'queue',
    recipes: [
      { id: 'r_focus',  input: { kraeuter: 2, honig: 1 },  output: 'fokus_trank',    amount: 1, baseSeconds: 180 * 60 },
      { id: 'r_growth', input: { kraeuter: 2, aepfel: 1 }, output: 'wachstum_trank', amount: 1, baseSeconds: 210 * 60 }
    ],
    production: { input: { kraeuter: 2, honig: 1 }, output: 'fokus_trank', amount: 1, baseSeconds: 180 * 60 },
    desc: 'Braut Zaubertränke mit starken Langzeit-Buffs (3–3,5 Std).'
  },
  kuhweide: {
    id: 'kuhweide',
    name: 'Kuhweide',
    icon: '🐄',
    size: 2,
    cost: { gold: 70, holz: 6 },
    minRank: 3,
    category: 'wirtschaft',
    activityId: 'draussen',
    productionMode: 'auto',
    production: { output: 'milch', amount: 2, baseSeconds: 75 * 60 },
    desc: 'Liefert frische Milch für die Käserei (75 Min).'
  },
  kaeserei: {
    id: 'kaeserei',
    name: 'Käserei',
    icon: '🧀',
    size: 2,
    cost: { gold: 85, holz: 5, stein: 4 },
    minRank: 3,
    category: 'wirtschaft',
    activityId: 'draussen',
    productionMode: 'queue',
    production: { input: { milch: 2 }, output: 'kaese', amount: 2, baseSeconds: 105 * 60 },
    desc: 'Verarbeitet 2× Milch zu 2× Käse (1,75 Std).'
  },
  hopfenfeld: {
    id: 'hopfenfeld',
    name: 'Hopfenfeld',
    icon: '🌿',
    size: 2,
    cost: { gold: 70, holz: 4 },
    minRank: 2,
    category: 'wirtschaft',
    activityId: 'draussen',
    productionMode: 'auto',
    production: { output: 'hopfen', amount: 2, baseSeconds: 75 * 60 },
    desc: 'Baut Hopfen für die Brauerei an (75 Min).'
  },
  brauerei: {
    id: 'brauerei',
    name: 'Brauerei',
    icon: '🍺',
    size: 2,
    cost: { gold: 95, holz: 6, stein: 4 },
    minRank: 2,
    category: 'wirtschaft',
    activityId: 'kreativ',
    productionMode: 'queue',
    recipes: [
      { id: 'r_bier', input: { hopfen: 2 }, output: 'bier', amount: 2, baseSeconds: 180 * 60 },
      { id: 'r_met',  input: { honig: 2 },  output: 'met',  amount: 2, baseSeconds: 210 * 60 }
    ],
    production: { input: { hopfen: 2 }, output: 'bier', amount: 2, baseSeconds: 180 * 60 },
    desc: 'Braut Bier (aus Hopfen) & Met (aus Honig) fürs Wirtshaus (3–3,5 Std).'
  },
  weinberg: {
    id: 'weinberg',
    name: 'Weinberg',
    icon: '🍇',
    size: 2,
    cost: { gold: 75, holz: 5 },
    minRank: 3,
    category: 'wirtschaft',
    activityId: 'draussen',
    productionMode: 'auto',
    workers: 1,
    production: { output: 'trauben', amount: 2, baseSeconds: 90 * 60 },
    desc: 'Baut edle Weintrauben für das Weingut an (1,5 Std).'
  },
  weingut: {
    id: 'weingut',
    name: 'Weingut',
    icon: '🍾',
    size: 2,
    cost: { gold: 100, holz: 6, stein: 4 },
    minRank: 3,
    category: 'wirtschaft',
    activityId: 'kreativ',
    productionMode: 'queue',
    workers: 1,
    production: { input: { trauben: 2 }, output: 'wein', amount: 2, baseSeconds: 210 * 60 },
    desc: 'Keltert 2× Trauben zu 2× edlem Wein fürs Wirtshaus (3,5 Std).'
  },
  wirtshaus: {
    id: 'wirtshaus',
    name: 'Wirtshaus',
    icon: '🍷',
    size: 3,
    cost: { gold: 115, holz: 8, stein: 6 },
    minRank: 2,
    category: 'wirtschaft',
    activityId: 'kreativ',
    desc: 'Schenkt je nach Level (1–4 durch Kreativ) Bier, Met, Wein & Mahlzeiten aus!'
  },

  // === WEHRANLAGEN (MIT TRUPPEN-STELLPLÄTZEN!) ===
  kaserne: {
    id: 'kaserne',
    name: 'Kaserne',
    icon: '🛡️',
    size: 3,
    cost: { gold: 110, holz: 6, stein: 8 },
    minRank: 2,
    category: 'wehr',
    upgradeable: true,
    desc: 'Bildet Stadtwachen, Bogenschützen & Burgritter über Slots aus.'
  },
  palisade: {
    id: 'palisade',
    name: 'Holzpalisade',
    icon: '🪵',
    size: 1,
    cost: { gold: 3, holz: 1 },
    minRank: 0,
    category: 'wehr',
    isWall: true,
    desc: 'Günstige Holz-Befestigung, verbindet sich automatisch.'
  },
  mauer: {
    id: 'mauer',
    name: 'Steinmauer',
    icon: '🧱',
    size: 1,
    cost: { gold: 6, stein: 1 },
    minRank: 1,
    category: 'wehr',
    isWall: true,
    troopSlots: 1,
    desc: 'Steinmauer (1 Stellplatz für Bogenschützen/Ritter).'
  },
  wachturm: {
    id: 'wachturm',
    name: 'Wachturm',
    icon: '🗼',
    size: 2,
    cost: { gold: 50, stein: 6 },
    minRank: 1,
    category: 'wehr',
    upgradeable: true,
    troopSlots: 2,
    desc: 'Steinturm (2 Stellplätze für Bogenschützen/Ritter, +1 pro Level).'
  },
  torhaus: {
    id: 'torhaus',
    name: 'Torhaus',
    icon: '⛩️',
    size: 2,
    cost: { gold: 80, stein: 8, werkzeug: 1 },
    minRank: 1,
    category: 'wehr',
    upgradeable: true,
    troopSlots: 2,
    desc: 'Burg-Eingang (2 Stellplätze für Bogenschützen/Ritter, +1 pro Level).'
  },
  eckturm: {
    id: 'eckturm',
    name: 'Großer Eckturm',
    icon: '🏯',
    size: 2,
    cost: { gold: 120, stein: 12, werkzeug: 2 },
    minRank: 4,
    category: 'wehr',
    upgradeable: true,
    troopSlots: 4,
    desc: 'Großer Wehrturm (4 Stellplätze für Bogenschützen/Ritter, +1 pro Level).'
  },

  // === DORF, RELIGION & PRACHT ===
  huette: {
    id: 'huette',
    name: 'Wohnhütte',
    icon: '🏠',
    size: 2,
    cost: { gold: 20, holz: 4 },
    minRank: 0,
    category: 'dorf',
    upgradeable: true,
    popBonus: 6,
    desc: 'Bietet Platz für 6 Siedler (+2 pro Upgrade-Level bis Lv.4).'
  },
  weg: {
    id: 'weg',
    name: 'Pflasterweg',
    icon: '🟫',
    size: 1,
    cost: { gold: 2 },
    minRank: 0,
    category: 'dorf',
    desc: 'Verbindet Eure Gebäude zu einer lebendigen Siedlung.'
  },
  baum: {
    id: 'baum',
    name: 'Eiche / Garten',
    icon: '🌲',
    size: 1,
    cost: { gold: 5 },
    minRank: 0,
    category: 'dorf',
    desc: 'Schmückt Eure Burg und hebt die Stimmung.'
  },
  bibliothek: {
    id: 'bibliothek',
    name: 'Bibliothek',
    icon: '📚',
    size: 2,
    cost: { gold: 70, holz: 6, stein: 4 },
    minRank: 2,
    category: 'dorf',
    activityId: 'lesen',
    desc: 'Levelt durch Lesen (Lv.1–4) und schaltet Forschungs-Stufen & Rang-XP frei.'
  },
  kloster: {
    id: 'kloster',
    name: 'Kloster',
    icon: '⛪',
    size: 3,
    cost: { gold: 90, holz: 6, stein: 8 },
    minRank: 2,
    category: 'dorf',
    activityId: 'lesen',
    desc: 'Bildet Mönch, Priester, Bischof & Kardinal aus (Stufen Lv.1–4 durch Lesen).'
  },
  kapelle: {
    id: 'kapelle',
    name: 'Kapelle',
    icon: '🕍',
    size: 2,
    cost: { gold: 50, holz: 6, stein: 4 },
    minRank: 1,
    category: 'dorf',
    desc: 'Kleine steinerne Kapelle (+2 Beliebtheit).'
  },
  brunnen: {
    id: 'brunnen',
    name: 'Dorfbrunnen',
    icon: '⛲',
    size: 2,
    cost: { gold: 60, stein: 5 },
    minRank: 3,
    category: 'dorf',
    desc: 'Mittelpunkt eines jeden mittelalterlichen Dorfplatzes (+4 Beliebtheit).'
  },
  fahne: {
    id: 'fahne',
    name: 'Wappenbanner',
    icon: '🚩',
    size: 1,
    cost: { gold: 15, holz: 1 },
    minRank: 4,
    category: 'dorf',
    desc: 'Zeigt die Farben Eures Hauses im Wind.'
  },
  kirche: {
    id: 'kirche',
    name: 'Kirche',
    icon: '🕌',
    size: 3,
    cost: { gold: 180, stein: 14, werkzeug: 2 },
    minRank: 4,
    category: 'dorf',
    desc: 'Prachtvolle Kirche für Eure Grafschaft (+5 Beliebtheit).'
  },
  statue: {
    id: 'statue',
    name: 'Goldene Statue',
    icon: '🗿',
    size: 2,
    cost: { gold: 300, stein: 10, werkzeug: 3 },
    minRank: 6,
    category: 'dorf',
    desc: 'Ein Denkmal für den Kaiser – Symbol höchster Meisterschaft.'
  }
};
