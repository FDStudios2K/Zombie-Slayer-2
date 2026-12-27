// ===== Ton: Verhalten (reine Daten) =====
// Die Aufnahmen selbst (Datei, Abschnitt) stehen in data/assets/sfx.js (erzeugt von tools/sfx_9_pack.py).
// Hier wird nur eingestellt, WIE ein Klang abgespielt wird. Neuer Klang: Clip im Werkzeug ergaenzen, packen, bei Bedarf hier feinjustieren.
//
// vol 0..n Lautstaerke | pitch ± zufaellige Tonhoehe | bus sfx/amb/music/ui | ref volle Lautstaerke bis m | range hoerbar bis m
// prio 0..10 (niedrige werden zuerst abgeschnitten) | max gleichzeitig | gap Mindestabstand s | wet Hallanteil 0..1 | duck senkt Musik/Umgebung (s)

export const GROUP_DEFAULTS = {
  waffen:    { vol: .8,  pitch: .03, ref: 9, range: 60, prio: 7, max: 7, wet: .34 },
  mechanik:  { vol: .55, pitch: .03, ref: 5, range: 16, prio: 5, max: 3, wet: .12 },
  treffer:   { vol: .62, pitch: .08, ref: 5, range: 28, prio: 4, max: 6, gap: .02, wet: .16 },
  zombies:   { vol: .62, pitch: .07, ref: 3.5, range: 26, prio: 3, max: 6, gap: .05, wet: .3 },
  mutanten:  { vol: .85, pitch: .05, ref: 5, range: 34, prio: 6, max: 4, gap: .08, wet: .34 },
  bosse:     { vol: 1,   pitch: .03, ref: 11, range: 70, prio: 9, max: 3, wet: .3 },
  spieler:   { vol: .6,  pitch: .05, ref: 5, range: 18, prio: 6, max: 3, wet: .16 },
  welt:      { vol: .75, pitch: .03, ref: 7, range: 40, prio: 6, max: 4, wet: .22 },
  ui:        { vol: .7,  pitch: .02, prio: 8, max: 4, wet: 0, bus: 'ui' },
  loops:     { vol: .5,  pitch: 0, ref: 3.5, range: 24, prio: 5, max: 6, wet: .12 },
  ambiente:  { vol: .6,  pitch: 0, bus: 'amb', prio: 9, max: 2, wet: 0 },
  musik:     { vol: .8,  pitch: 0, bus: 'music', prio: 10, max: 2, wet: 0 },
};

// Nur Abweichungen vom Gruppenstandard
export const SOUNDS = {
  schuss_nashorn: { vol: .95 }, schuss_pumpe: { vol: .95 }, schuss_doppellauf: { vol: 1.05, duck: .35 }, schuss_swd: { vol: 1.05, duck: .4, max: 3 }, schuss_fal: { vol: .95 },
  schuss_mg3: { vol: .72, max: 8 }, schuss_minigun: { vol: .62, max: 8 }, schuss_mp5: { vol: .72 }, schuss_skorpion: { vol: .7, max: 8 }, schuss_tesla: { vol: .85 }, schuss_m79: { vol: 1 },
  pap_lage1: { vol: .5, prio: 4, gap: .09, max: 3 }, pap_lage2: { vol: .55, prio: 4, gap: .09, max: 3 }, pap_lage3: { vol: .6, prio: 4, gap: .1, max: 3 },
  blitz_kette: { vol: .6, prio: 4, gap: .05 },
  tscher_loop: { vol: .75, wet: .4 }, flamme_loop: { vol: .7 }, saege_leer: { vol: .4 }, saege_gas: { vol: .6 }, saege_fleisch: { vol: .7 }, minigun_lauf: { vol: .3 },
  huelse_beton: { vol: .2, prio: 1, max: 4, gap: .05, pitch: .12, range: 14 }, huelse_metall: { vol: .24, prio: 1, max: 4, gap: .05, pitch: .12, range: 14 }, huelse_schrot: { vol: .24, prio: 1, max: 3, pitch: .1, range: 14 },
  leerschuss: { vol: .7 }, visier: { vol: .3 }, werfen: { vol: .6 },
  einschlag_beton: { vol: .4, prio: 2 }, einschlag_metall: { vol: .42, prio: 2 }, einschlag_holz: { vol: .4, prio: 2 }, einschlag_erde: { vol: .36, prio: 2 }, einschlag_wasser: { vol: .36, prio: 2 }, einschlag_glas: { vol: .45, prio: 2 }, querschlaeger: { vol: .3, prio: 2, max: 2, gap: .2 },
  treffer_fleisch: { vol: .6 }, treffer_blut: { vol: .4, prio: 2, max: 3 }, kopfschuss: { vol: .85, prio: 6, max: 3 }, zerreissen: { vol: .85, prio: 6, max: 3, gap: .06 }, glied_ab: { vol: .75, prio: 5, max: 3 }, brocken: { vol: .35, prio: 1, max: 3 },
  ruestung_bricht: { vol: .9, prio: 7 },
  z_ruhe: { vol: .5, max: 4, prio: 2 }, z_lauf: { vol: .55, max: 4, prio: 2 }, z_angriff: { vol: .75, prio: 5, max: 5 }, z_schmerz: { vol: .5, prio: 2, max: 3, gap: .12 }, z_tod: { vol: .62, prio: 4, max: 4, gap: .07 }, z_schrei: { vol: .8, prio: 5, max: 2, ref: 6 },
  z_kriechen: { vol: .35, prio: 1 }, z_schlag_luft: { vol: .5 }, z_biss: { vol: .7, prio: 6 }, schritt_zombie: { vol: .25, prio: 0, max: 4, gap: .08, ref: 2.5, range: 11 },
  m_kopflos_angriff: { vol: 1.1, prio: 8, duck: .8, range: 50 }, m_schritt: { vol: .6, prio: 4 }, m_landung: { vol: 1, prio: 7 }, m_geburt: { vol: 1 },
  b_schritt: { vol: .7, prio: 7, max: 3, range: 45 }, b_bodenschlag: { vol: 1.1, duck: .6 },
  b_schlaechter_bruellen: { duck: 1.4 }, b_liquidator_bruellen: { duck: 1.4 }, b_kollektiv_bruellen: { duck: 1.4 }, b_koloss_bruellen: { duck: 1.4 }, b_erster_bruellen: { duck: 1.4 },
  s_schmerz_m: { vol: .75, gap: .35, max: 1, prio: 9 }, s_schmerz_w: { vol: .75, gap: .35, max: 1, prio: 9 }, s_tod_m: { vol: .9, prio: 10 }, s_tod_w: { vol: .9, prio: 10 },
  herzschlag: { vol: .8, wet: 0, prio: 8, pitch: 0 }, atem_m: { vol: .55, gap: 1.2, max: 1 }, atem_w: { vol: .55, gap: 1.2, max: 1 },
  schritt_beton: { vol: .32 }, schritt_fliese: { vol: .32 }, schritt_metall: { vol: .3 }, schritt_gitter: { vol: .3 }, schritt_wasser: { vol: .34 }, schritt_erde: { vol: .32 }, schritt_kies: { vol: .32 },
  explosion: { vol: 1.1, ref: 12, range: 80, prio: 9, max: 4, gap: .06, duck: .7 }, explosion_gross: { vol: 1.2, ref: 16, range: 120, prio: 9, max: 2, duck: 1.2 }, explosion_dumpf: { vol: .9, ref: 10, range: 70, max: 3 }, kernschmelze: { vol: 1.1, prio: 10, duck: 3, max: 1 },
  donner: { vol: .5, bus: 'amb', prio: 5, max: 1 }, metall_knarren: { vol: .35, prio: 2, bus: 'amb' }, tropfen: { vol: .25, prio: 1, bus: 'amb' }, funken: { vol: .4, prio: 3 }, lampe_an: { vol: .5, max: 6, prio: 6, range: 45 },
  brett_abreissen: { vol: .85, range: 34 }, brett_schlag: { vol: .5, prio: 3 }, brett_annageln: { vol: .7 },
  abgelehnt: { vol: .5, bus: 'ui', gap: .25, max: 1 }, kauf: { vol: .7 }, kiste_rollt: { vol: .55 }, funk: { vol: .6 }, funk_ruf: { vol: .7 },
  strom_an: { vol: 1, prio: 10, duck: 2.5, ref: 14, range: 120 }, verstaerker: { vol: .9, prio: 9 }, reaktor_start: { vol: 1.1, prio: 10, duck: 3 },
  runde_start: { vol: .8, prio: 10, duck: 2, max: 1 }, runde_ende: { vol: .7, prio: 10, duck: 2, max: 1 }, boss_auftritt: { vol: .95, prio: 10, duck: 3, max: 1 }, boss_tot: { vol: .85, prio: 10, duck: 2, max: 1 },
  mission_ok: { vol: .75, prio: 10, max: 1 }, alarm_extraktion: { vol: .6, prio: 9, max: 1 }, spieler_am_boden: { vol: .9, prio: 10, max: 1 }, spieler_tot: { vol: .9, prio: 10, duck: 5, max: 1 }, extraktion_ok: { vol: .85, prio: 10, duck: 4, max: 1 },
  powerup: { vol: .7, prio: 9 }, powerup_ende: { vol: .5 }, automat_perk: { vol: .7 }, perk_trinken: { vol: .7, prio: 9 }, emp: { vol: 1, prio: 9 },
  feuer: { vol: .45, range: 15 }, saeure: { vol: .4, range: 13 }, generator: { vol: .5, ref: 5, range: 26 }, hubschrauber: { vol: 1, ref: 14, range: 110, prio: 9 }, sirene: { vol: .3, ref: 30, range: 200, bus: 'amb' }, strom_summen: { vol: .25, ref: 2, range: 9 }, dampf_loop: { vol: .5, range: 18 }, teleport_summen: { vol: .4 },
  geiger_1: { vol: .35, wet: 0 }, geiger_2: { vol: .45, wet: 0 }, geiger_3: { vol: .5, wet: 0 },
};

// Andere Namen fuer denselben Klang (UI ruft 'ui_' + id; Materialien aus level.materialAt)
export const ALIAS = {
  ui_click: 'ui_klick', ui_buy: 'ui_kaufen', ui_coin: 'ui_verkaufen', ui_deny: 'ui_fehler', ui_drop: 'ui_zurueck', ui_equip: 'ui_ausruesten', ui_pick: 'ui_tab', ui_scrap: 'ui_werkbank', ui_upgrade: 'ui_werkbank',
  ui_win: 'extraktion_ok', ui_lose: 'boss_tot', ui_back: 'ui_zurueck', ui_open: 'ui_tab', ui_error: 'ui_fehler',
};
export const STEP_SOUND = { concrete: 'schritt_beton', tile: 'schritt_fliese', metal: 'schritt_metall', grate: 'schritt_gitter', water: 'schritt_wasser', dirt: 'schritt_erde', asphalt: 'schritt_beton', gravel: 'schritt_kies' };
export const IMPACT_SOUND = { concrete: 'einschlag_beton', tile: 'einschlag_beton', asphalt: 'einschlag_beton', metal: 'einschlag_metall', grate: 'einschlag_metall', wood: 'einschlag_holz', dirt: 'einschlag_erde', water: 'einschlag_wasser', glass: 'einschlag_glas' };

// Je Waffe: Schuss, Nachladen als [Klang, Anteil der Nachladezeit], shell = Huelse, loop = Dauerklang solange gefeuert wird
const PIST = [['mag_raus', .08], ['mag_rein', .52], ['schlitten', .82]], GEW = [['mag_raus_gross', .1], ['mag_rein_gross', .55], ['verschluss', .8]];
export const WEAPON_SOUNDS = {
  p8: { shot: 'schuss_p8', reload: PIST, shell: 1 },
  nashorn: { shot: 'schuss_nashorn', reload: [['trommel_auf', .05], ['trommel_huelsen', .18], ['trommel_laden', .42], ['trommel_laden', .6], ['trommel_dreh', .74], ['trommel_zu', .9]] },
  mp5k: { shot: 'schuss_mp5', reload: GEW, shell: 1 },
  skorpion: { shot: 'schuss_skorpion', reload: PIST, shell: 1 },
  pumpe870: { shot: 'schuss_pumpe', after: ['pumpe', .32], each: 'patrone_rein', end: 'pumpe', shell: 2 },
  doppellauf: { shot: 'schuss_doppellauf', reload: [['kipplauf', .06], ['huelse_schrot', .22], ['patrone_rein', .4], ['patrone_rein', .6], ['trommel_zu', .88]] },
  saiga: { shot: 'schuss_saiga', reload: GEW, shell: 2 },
  g36: { shot: 'schuss_g36', reload: GEW, shell: 1 },
  ak74: { shot: 'schuss_ak74', reload: GEW, shell: 1 },
  fal: { shot: 'schuss_fal', reload: GEW, shell: 1 },
  mg3: { shot: 'schuss_mg3', reload: [['mag_raus_gross', .06], ['gurt', .3], ['gurt', .52], ['verschluss_mg', .82]], shell: 1 },
  rpk: { shot: 'schuss_rpk', reload: GEW, shell: 1 },
  swd: { shot: 'schuss_swd', reload: GEW, shell: 1 },
  m79: { shot: 'schuss_m79', reload: [['kipplauf', .08], ['patrone_rein', .45], ['trommel_zu', .85]] },
  flammenwerfer: { loop: 'flamme_loop', start: 'flamme_start', stop: 'flamme_ende', hold: .45, reload: [['ventil', .05], ['mag_rein_gross', .6], ['verschluss', .85]] },
  saege: { loop: 'saege_gas', idle: 'saege_leer', cut: 'saege_fleisch', start: 'saege_start', hold: .45, reload: [['ventil', .1], ['saege_start', .55]] },
  machete: { swing: 'machete_schwung', hit: 'klinge_fleisch' }, messer: { swing: 'machete_schwung', hit: 'messer_stich' },
  tesla: { shot: 'schuss_tesla', reload: [['mag_raus_gross', .1], ['mag_rein_gross', .6], ['funken', .85]] },
  tscherenkow: { shot: 'schuss_tscherenkow', loop: 'tscher_loop', charge: 'tscher_laden', start: 'schuss_tscherenkow', stop: 'tscher_ende', hold: .4, reload: [['mag_raus_gross', .1], ['tscher_laden', .4], ['mag_rein_gross', .8]] },
  minigun: { shot: 'schuss_minigun', spin: 'minigun_lauf', reload: GEW, shell: 1 },
};

// Gegnerstimmen. every = [min,max] Sekunden zwischen Ruhelauten, vol/rate Feinabstimmung, step = schwere Schritte
const Z = { idle: 'z_ruhe', alert: 'z_lauf', attack: 'z_angriff', pain: 'z_schmerz', die: 'z_tod', special: 'z_schrei' };
const M = (n, o) => ({ idle: `${n}_ruhe`, alert: `${n}_angriff`, attack: `${n}_angriff`, pain: `${n}_schmerz`, die: `${n}_tod`, special: `${n}_angriff`, step: 'm_schritt', ...o });
export const ENEMY_SOUNDS = {
  z_arbeiter: Z, z_labor: { ...Z, idle: 'z_labor_laut', alert: 'z_labor_laut', attack: 'z_labor_laut', rate: 1.05 }, z_strahl: { ...Z, idle: 'z_maske', alert: 'z_maske' }, z_wache: { ...Z, rate: .93 },
  z_verbrannt: { ...Z, idle: 'z_brennt', alert: 'z_brennt', special: 'z_brennt', rate: 1.04 }, z_feuerwehr: { ...Z, idle: 'z_maske', rate: .92 }, z_schweisser: { ...Z, idle: 'z_maske', rate: .88 }, z_schichtleiter: { ...Z, special: 'funk', rate: .97 }, z_kriecher: { ...Z, idle: 'z_gurgeln', alert: 'z_gurgeln', rate: 1.18 },
  m_langer: M('m_langer', { special: 'm_sprung' }), m_beule: M('m_beule', { special: 'spucken' }), m_vielarm: M('m_vielarm', { special: 'm_wurf' }), m_kopflos: M('m_kopflos'), m_finger: M('m_finger'), m_klumpen: M('m_klumpen', { rate: .95 }), m_verwachsen: M('m_verwachsen'), m_ruecken: M('m_ruecken', { special: 'm_heilen' }),
};
const B = n => ({ idle: `${n}_angriff`, alert: `${n}_bruellen`, attack: `${n}_angriff`, pain: `${n}_schmerz`, die: `${n}_tod`, special: `${n}_bruellen`, step: 'b_schritt' });
export const BOSS_SOUNDS = { schlaechter: B('b_schlaechter'), liquidator: B('b_liquidator'), kollektiv: B('b_kollektiv'), koloss: B('b_koloss'), erster: B('b_erster') };
// Ankuendigungen (telegraph.kind)
export const TELEGRAPH_SOUNDS = { slam: null, charge: 'b_ansturm', hook: 'b_kette', beam: 'b_kernstrahl_laden', flame: 'feuer_zuenden', leap: 'm_sprung', scream: null, call: 'funk', shoot: null, wave: null, blink: 'emp', rain: 'saeure_aufprall', melee: null };
export const EXPLOSION_SOUNDS = { frag: 'explosion', gas: 'explosion', rad: 'explosion_dumpf', acid: 'saeure_aufprall', fire: 'molotow', nuke: 'kernschmelze' };

// Raumklang und Umgebung je Zone. reverb = Voreinstellung aus REVERBS, amb = [[Schleife, Lautstaerke, nurMitStrom?]]
export const REVERBS = { // t Nachhall s, pre Vorlauf s, hell Hoehen Hz, early Erstreflexionen, wet Gesamtanteil
  fliese:  { t: 1.1, pre: .006, hell: 6500, early: 10, size: .012, wet: .8 },
  raum:    { t: .8,  pre: .005, hell: 4200, early: 8,  size: .012, wet: .65 },
  flur:    { t: 1.7, pre: .01,  hell: 4200, early: 12, size: .02,  wet: .85 },
  halle:   { t: 3.4, pre: .028, hell: 3400, early: 14, size: .05,  wet: .9 },
  reaktor: { t: 4.2, pre: .035, hell: 4000, early: 16, size: .06,  wet: 1 },
  tunnel:  { t: 2.8, pre: .012, hell: 2400, early: 18, size: .03,  wet: 1.1 },
  aussen:  { t: 1.5, pre: .09,  hell: 2200, early: 5,  size: .11,  wet: .4 },
};
export const ZONE_AUDIO = {
  default:   { reverb: 'flur',    amb: [['amb_halle', .7]] },
  schleuse:  { reverb: 'fliese',  amb: [['amb_halle', .6], ['amb_regen', .2]] },
  flur:      { reverb: 'flur',    amb: [['amb_halle', .8], ['amb_regen', .1]] },
  leitstand: { reverb: 'raum',    amb: [['amb_halle', .5], ['amb_maschinen', .15, true]] },
  pumpen:    { reverb: 'halle',   amb: [['amb_halle', .6], ['amb_maschinen', .6, true]] },
  diesel:    { reverb: 'flur',    amb: [['amb_halle', .5], ['amb_maschinen', .5, true]] },
  turbine:   { reverb: 'halle',   amb: [['amb_halle', .9], ['amb_maschinen', .45, true]] },
  reaktor:   { reverb: 'reaktor', amb: [['amb_reaktor', .9], ['amb_halle', .4]] },
  lager:     { reverb: 'flur',    amb: [['amb_halle', .8], ['amb_reaktor', .25]] },
  labor:     { reverb: 'fliese',  amb: [['amb_halle', .5], ['amb_reaktor', .2]] },
  tunnel:    { reverb: 'tunnel',  amb: [['amb_halle', 1]] },
  lichthof:  { reverb: 'aussen',  amb: [['amb_regen', .8]] },
  hof:       { reverb: 'aussen',  amb: [['amb_regen', 1]], outdoor: true },
};
export const MUSIC = { menu: 'musik_menue', boss: 'musik_boss' };
// Ladegruppen: load('menu'), load('core'), load('boss'), load('all')
export const LOAD_SETS = { menu: ['ui', 'musik'], core: ['waffen', 'mechanik', 'treffer', 'zombies', 'spieler', 'welt', 'loops', 'ambiente'], boss: ['mutanten', 'bosse'], all: ['ui', 'waffen', 'mechanik', 'treffer', 'zombies', 'spieler', 'welt', 'loops', 'ambiente', 'mutanten', 'bosse', 'musik'] };
