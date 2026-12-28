// Einstellungen: getrennt vom Spielstand gespeichert, damit ein Zurücksetzen sie nicht löscht.
import { storage } from './save.js';
const KEY = 'zs2.settings';

export const ACTIONS = [   // Reihenfolge = Anzeige in den Einstellungen
  ['up', 'Vorwärts'], ['down', 'Rückwärts'], ['left', 'Links'], ['right', 'Rechts'],
  ['fire', 'Schießen'], ['sprint', 'Sprinten'], ['reload', 'Nachladen'], ['interact', 'Interagieren'],
  ['swap', 'Waffe wechseln'], ['weapon1', 'Waffe 1'], ['weapon2', 'Waffe 2'], ['weapon3', 'Waffe 3'],
  ['grenade', 'Granate'], ['belt1', 'Gürtel 1'], ['belt2', 'Gürtel 2'], ['melee', 'Nahkampf'], ['dodge', 'Ausweichrolle'], ['flashlight', 'Taschenlampe'],
  ['map', 'Karte'], ['pause', 'Pause'],
];
export const DEFAULT_KEYS = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  fire: ['Mouse0'], sprint: ['ShiftLeft', 'ShiftRight'], reload: ['KeyR'], interact: ['KeyF', 'KeyE'],
  swap: ['KeyQ'], weapon1: ['Digit1'], weapon2: ['Digit2'], weapon3: ['Digit3'],
  grenade: ['KeyG'], belt1: ['Digit4', 'KeyX'], belt2: ['Digit5', 'KeyC'], dodge: ['Space'], melee: ['KeyV'], flashlight: ['KeyT'], map: ['KeyM', 'Tab'], pause: ['Escape', 'KeyP'],
};
// Standard-Gamepad-Belegung (Knopfindex laut W3C "standard")
export const DEFAULT_PAD = {
  fire: [7], sprint: [10], reload: [2], interact: [0], swap: [3], grenade: [5], belt1: [4], belt2: [15], dodge: [1], melee: [11],
  flashlight: [12], map: [8], pause: [9], weapon1: [14], weapon3: [13],
};

export const DEFAULTS = {
  v: 1,
  quality: 'auto',            // low | mid | high | ultra | auto
  volMaster: .9, volSfx: 1, volAmb: .8, volMusic: .55, volUi: .7,
  aimAssist: .6,              // 0..1
  autoReload: true, autoFire: true,             // rechter Stick schießt beim Zielen
  fireThreshold: .55,         // Auslenkung, ab der geschossen wird
  stickSize: 1, stickFloat: true, leftHanded: false, buttonScale: 1, uiOpacity: .85,
  haptics: true, padDeadzone: .16,
  blood: 1,                   // 0 aus, 1 normal, 2 viel
  gore: true, shake: 1, damageNumbers: false, hitmarker: true, minimap: true, showFps: false,
  hudScale: 1, brightness: 1, dynamicRes: true, fullscreen: false, language: 'de', reducedMotion: false,
  keys: DEFAULT_KEYS, pad: DEFAULT_PAD,
};
const clone = o => JSON.parse(JSON.stringify(o));

export function createSettings(events) {
  const s = clone(DEFAULTS);
  try {
    const raw = storage.get(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      for (const k in DEFAULTS) if (d[k] !== undefined && typeof d[k] === typeof DEFAULTS[k]) s[k] = d[k];
      s.keys = { ...clone(DEFAULT_KEYS), ...d.keys };
      s.pad = { ...clone(DEFAULT_PAD), ...d.pad };
    }
  } catch { /* defekte Daten: Standard */ }
  const def = (k, v) => Object.defineProperty(s, k, { value: v, enumerable: false });
  def('set', (k, v) => { s[k] = v; s.commit(); events && events.emit('settings', { key: k, value: v }); });
  def('commit', () => storage.set(KEY, JSON.stringify(s)));
  def('reset', () => { Object.assign(s, clone(DEFAULTS)); s.commit(); events && events.emit('settings', { key: '*' }); });
  def('resetKeys', () => { s.keys = clone(DEFAULT_KEYS); s.pad = clone(DEFAULT_PAD); s.commit(); events && events.emit('settings', { key: 'keys' }); });
  return s;
}

const NAMES = { Mouse0: 'Maus links', Mouse1: 'Maus Mitte', Mouse2: 'Maus rechts', Space: 'Leertaste', Escape: 'Esc', Tab: 'Tab', Enter: 'Eingabe',
  ShiftLeft: 'Umschalt L', ShiftRight: 'Umschalt R', ControlLeft: 'Strg L', ControlRight: 'Strg R', AltLeft: 'Alt', AltRight: 'Alt Gr',
  ArrowUp: 'Pfeil hoch', ArrowDown: 'Pfeil runter', ArrowLeft: 'Pfeil links', ArrowRight: 'Pfeil rechts', Backspace: 'Rücktaste',
  // deutsche Tastatur: physischer Code -> Beschriftung
  KeyY: 'Z', KeyZ: 'Y', Semicolon: 'Ö', Quote: 'Ä', BracketLeft: 'Ü', Minus: 'ß', Slash: '-', Comma: ',', Period: '.', IntlBackslash: '<', Backquote: '^' };
export function keyName(code) {
  if (!code) return '–';
  return NAMES[code] || code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
}
export const padName = i => ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Ansicht', 'Menü', 'L-Stick', 'R-Stick', 'Kreuz hoch', 'Kreuz runter', 'Kreuz links', 'Kreuz rechts'][i] ?? 'Knopf ' + i;
export default createSettings;
