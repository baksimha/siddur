import { fixEnglish } from './en_fix.js';
import { BRACHOT, BRACHOT_CATS } from './brachot.js';
import { getLeyningForParsha } from '@hebcal/leyning';
import { parshiot } from '@hebcal/core';
import { prepareEnglish, englishFor, addPairs } from './en_fill.js';
import { FOODS, FOOD_CATS, RISHONA, RISHONA_SHORT, ACHRONA } from './foods.js';
import { FOOD_EN } from './i18n_ui2.js';
import { HDate, months, DailyLearning, getLeyningOnDate, CITIES, cityInfo, zmanim, nowHDate, dayCtx, selichotKey, monthInfo, omerDay, MYLOC, setMyLoc, distKm, chametzTimes, setIsrael, isIsrael, setOpts, fmtTime } from './cal.js';
import { gematriya } from '@hebcal/core';
import { renderSegments, strip, flatten, transformHtml } from './siddur.js';
import { startTranslating, tr } from './i18n.js';

/* ---------------- clock (a ?date=YYYY-MM-DDTHH:MM param lets you preview another day) ---------------- */
const TEST = (location.search.match(/[?&]date=([^&]+)/) || [])[1];
const NOW = () => (TEST ? new Date(decodeURIComponent(TEST)) : new Date());

/* ---------------- storage ---------------- */
const DEFAULTS = {
  city: 'ירושלים', purim: 'auto', names: [], censor: false, night: false, font: 22,
  notes: false, learning: ['dirshudafhalacha', 'psalms'], nusach: 'sefard', lang: 'he', trans: false, gender: 'm', hatima: 'reg',
};
let S = { ...DEFAULTS };
try { S = { ...DEFAULTS, ...JSON.parse(localStorage.getItem('siddur.settings') || '{}') }; } catch (e) { /* ignore */ }
setMyLoc(S.myLoc);
const applyOpts = () => { setIsrael(!S.chul); setOpts({ candle: S.candleMin || 'auto', rt: !!S.rt, clock12: S.clock === '12', en: S.lang === 'en', atzmaut: !!S.atzmaut }); };
applyOpts();
function save() { try { localStorage.setItem('siddur.settings', JSON.stringify(S)); } catch (e) { /* ignore */ } applyOpts(); applyTheme(); }
function applyTheme() {
  document.documentElement.classList.toggle('night', !!S.night);
  document.documentElement.classList.toggle('n-edot', S.nusach === 'edot');
  document.documentElement.setAttribute('dir', S.lang === 'en' ? 'ltr' : 'rtl');
  document.documentElement.setAttribute('lang', S.lang === 'en' ? 'en' : 'he');
  document.documentElement.style.setProperty('--fs', S.font + 'px');
}

const NATIVE_APP = typeof window.AppStore !== 'undefined' ? window.AppStore : null;

/* ---------------- data loading ---------------- */
window.D = window.D || {};
const loading = {};
const TAAM = /[\u0591-\u05AF]/g;
function noTaamim(v) {
  if (typeof v === 'string') return v.replace(TAAM, '');
  if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) v[i] = noTaamim(v[i]); return v; }
  if (v && typeof v === 'object') { for (const k of Object.keys(v)) v[k] = noTaamim(v[k]); return v; }
  return v;
}
function load(key) {
  if (window.D[key]) return Promise.resolve(window.D[key]);
  if (!loading[key]) {
    loading[key] = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'data/' + key + '.js';
      // cantillation marks (and the sheva-na sign some sources write with one) have no shape in the prayer font,
      // so phones showed them as empty boxes: keep them only where the Torah is read with its te'amim
      s.onload = () => { if (!/^taamim_/.test(key)) window.D[key] = noTaamim(window.D[key]); res(window.D[key]); };
      s.onerror = () => { delete loading[key]; rej(new Error('load ' + key)); };
      document.head.appendChild(s);
    });
  }
  return loading[key];
}
const bookKey = (b) => 'tanakh_' + b.replace(/ /g, '_');
const loadBook = (b) => Promise.all([load(bookKey(b)), S.trans ? load('en_' + bookKey(b)).catch(() => null) : null]).then((r) => r[0]);

/* ---------------- helpers ---------------- */
const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const app = () => $('#app');
const DOW = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const HEB_BOOK = {
  Genesis: 'בראשית', Exodus: 'שמות', Leviticus: 'ויקרא', Numbers: 'במדבר', Deuteronomy: 'דברים',
  Joshua: 'יהושע', Judges: 'שופטים', 'I Samuel': 'שמואל א', 'II Samuel': 'שמואל ב', 'I Kings': 'מלכים א', 'II Kings': 'מלכים ב',
  Isaiah: 'ישעיהו', Jeremiah: 'ירמיהו', Ezekiel: 'יחזקאל', Hosea: 'הושע', Joel: 'יואל', Amos: 'עמוס', Obadiah: 'עובדיה',
  Jonah: 'יונה', Micah: 'מיכה', Nahum: 'נחום', Habakkuk: 'חבקוק', Zephaniah: 'צפניה', Haggai: 'חגי', Zechariah: 'זכריה',
  Malachi: 'מלאכי', Daniel: 'דניאל', Ezra: 'עזרא', Nehemiah: 'נחמיה', 'I Chronicles': 'דברי הימים א', 'II Chronicles': 'דברי הימים ב', Job: 'איוב', Proverbs: 'משלי', Psalms: 'תהילים', Esther: 'מגילת אסתר', Lamentations: 'איכה', Ruth: 'רות', Ecclesiastes: 'קהלת',
  'Song of Songs': 'שיר השירים',
};
const ICON = {
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  ear: '<path d="M6 9a6 6 0 1 1 12 0c0 3-3 4-3 7a3 3 0 0 1-6 0"/><path d="M10 9a2 2 0 1 1 4 0"/>',
  nose: '<path d="M12 3v10l3 3a3 3 0 0 1-6 0"/>',
  apple: '<path d="M12 7c-2-2-7-1-7 5 0 4 3 9 7 7 4 2 7-3 7-7 0-6-5-7-7-5z"/><path d="M12 7c0-2 1-4 3-4"/>',
  sparkle: '<path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8z"/><path d="M19 15l.8 1.7 1.7.8-1.7.8L19 20l-.8-1.7-1.7-.8 1.7-.8z"/>',
  rainbow: '<path d="M3 17a9 9 0 0 1 18 0"/><path d="M6.5 17a5.5 5.5 0 0 1 11 0"/><path d="M10 17a2 2 0 0 1 4 0"/>',
  sea: '<path d="M2 10c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2 2-2 4-2"/><path d="M2 15c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2 2-2 4-2"/>',
  mountain: '<path d="M3 20l6-11 4 7 3-4 5 8z"/>',
  tree: '<path d="M12 22v-7"/><path d="M12 15c-4 0-7-2.5-7-6a7 7 0 0 1 14 0c0 3.5-3 6-7 6z"/>',
  flower: '<circle cx="12" cy="10" r="2.5"/><path d="M12 7.5a3 3 0 1 1 3-1M14.5 10a3 3 0 1 1 1 3M12 12.5a3 3 0 1 1-3 1M9.5 10a3 3 0 1 1-1-3"/><path d="M12 13v8"/>',
  crown: '<path d="M3 8l4 4 5-6 5 6 4-4-2 11H5z"/>',
  friend: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2 20a6 6 0 0 1 12 0M10 20a6 6 0 0 1 12 0"/>',
  syn: '<path d="M3 21h18M5 21V10l7-6 7 6v11"/><path d="M10 21v-5h4v5"/>',
  grave: '<path d="M7 21V9a5 5 0 0 1 10 0v12"/><path d="M4 21h16"/><path d="M12 8.4l3.2 5.5H8.8z" stroke-width="1.5"/><path d="M12 15.7l-3.2-5.5h6.4z" stroke-width="1.5"/>',
  thunder: '<path d="M6 16a4 4 0 0 1 0-8 6 6 0 0 1 11.3 1.5A3.5 3.5 0 0 1 17 16"/><path d="M11 13l-2 4h4l-2 4"/>',
  cloud: '<path d="M6 18a4 4 0 0 1 0-8 6 6 0 0 1 11.3 1.5A3.5 3.5 0 0 1 17 18z"/>',
  rain: '<path d="M6 14a4 4 0 0 1 0-8 6 6 0 0 1 11.3 1.5A3.5 3.5 0 0 1 17 14"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/>',
  bread: '<path d="M4 11a8 5 0 0 1 16 0v8H4z"/><path d="M8 11v8M12 11v8M16 11v8"/>',
  cake: '<path d="M4 21h16V12H4z"/><path d="M4 16h16M12 4v4M10 8h4"/>',
  grape: '<circle cx="10" cy="10" r="2"/><circle cx="14" cy="10" r="2"/><circle cx="12" cy="13.5" r="2"/><circle cx="8" cy="13.5" r="2"/><circle cx="16" cy="13.5" r="2"/><circle cx="12" cy="17" r="2"/><path d="M12 8V4l3-1"/>',
  carrot: '<path d="M15 9 5 21l-1-1L14 8"/><path d="M15 9c2-2 2-4 1-6M15 9c2 0 4 0 6-2M14 8l1 1"/>',
  cup: '<path d="M5 4h14l-2 16H7z"/><path d="M6 9h12"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  library: '<path d="M4 4v16M8 4v16M12 4l4 16M17 4l3 16"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  sunset: '<path d="M12 10V2M5 10l1.4 1.4M2 18h20M19 10l-1.4 1.4M16 18a4 4 0 0 0-8 0M7 22h10"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  drop: '<path d="M12 2.7l5.7 5.7a8 8 0 1 1-11.3 0z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  scroll: '<path d="M8 21h12a2 2 0 0 0 2-2v-2H10v2a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v3h4"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>',
  candles: '<path d="M9 10v10M15 10v10M6 20h12"/><path d="M9 3c1 1.3 1 2.8 0 4-1-1.2-1-2.7 0-4zM15 3c1 1.3 1 2.8 0 4-1-1.2-1-2.7 0-4z"/>',
  moonfull: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
  pin: '<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
  plate: '<circle cx="12" cy="12" r="6"/><path d="M3 3v6a2 2 0 0 0 2 2M5 3v18M21 3c-1.5 0-2.5 2-2.5 5s1 4 2.5 4v9"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10z"/><path d="M2 21c0-3 1.9-5.4 5-6"/>',
  route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h8.5a3.5 3.5 0 0 0 0-7h-9a3.5 3.5 0 0 1 0-7H16"/>',
  bed: '<path d="M3 19V6M3 13h18v6M21 13a3 3 0 0 0-3-3h-8v3"/><circle cx="6.5" cy="10.5" r="1.5"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  star: '<path d="M12 3l2.4 6.1L21 12l-6.6 2.9L12 21l-2.4-6.1L3 12l6.6-2.9z"/>',
  back: '<path d="M9 18l6-6-6-6"/>',
  flame: '<path d="M12 3c3 4 6 6.5 6 11a6 6 0 0 1-12 0c0-3 1.5-5 3-6.5.3 2 1.2 3 2.5 3.5C11 8 11.2 5.5 12 3z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  play: '<path d="M8 5l11 7-11 7z"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
};
const icon = (n, s = 22) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[n] || ''}</svg>`;
const COL = {
  blue: ['#3B82F6', '#EFF6FF'], orange: ['#F97316', '#FFF7ED'], teal: ['#14B8A6', '#F0FDFA'], amber: ['#F59E0B', '#FFFBEB'],
  pink: ['#EC4899', '#FDF2F8'], slate: ['#64748B', '#F1F5F9'], red: ['#EF4444', '#FEF2F2'], green: ['#22C55E', '#F0FDF4'], indigo: ['#6366F1', '#EEF2FF'],
  purple: ['#A855F7', '#FAF5FF'], sky: ['#0EA5E9', '#F0F9FF'],
};
const tile = (href, ic, col, title, sub = '') => `<a class="tile" href="${href}" style="--c:${COL[col][0]};--t:${COL[col][1]}">
  <span class="ti">${icon(ic)}</span><span class="tt"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span></a>`;

function nav(active) {
  const items = [['home', 'home', 'היום', '#home'], ['menu', 'grid', 'תפילות וכלים', '#menu'], ['books', 'library', 'ספרים', '#books'], ['learn', 'book', 'לימוד', '#learn'], ['set', 'gear', 'הגדרות', '#settings']];
  return `<nav class="nav">${items.map(([k, ic, l, h]) => `<a href="${h}" class="${k === active ? 'on' : ''}">${icon(ic)}<span>${l}</span></a>`).join('')}</nav>`;
}
// "back" returns to the list the page was opened from (the festivals, the menu, home…), not always to its default parent
const HUBS = new Set(['#home', '#menu', '#moadim', '#brachot', '#learn', '#megillot', '#calendar', '#books', '#tehillim', '#food', '#minyan', '#bookmarks', '#zmanim', '#settings', '#about']);
let cameFrom = '';
window.addEventListener('hashchange', (e) => { try { cameFrom = new URL(e.oldURL).hash || '#home'; } catch (err) { cameFrom = ''; } });
function page(title, body, opts = {}) {
  if (opts.back && HUBS.has(cameFrom) && cameFrom !== (location.hash || '#home')) opts = { ...opts, back: cameFrom };
  const back = opts.back ? `<a class="hb" href="${opts.back}" aria-label="חזרה">${icon('back', 24)}</a>` : '';
  app().innerHTML = `<header class="hd">${back}<div class="ht"><h1>${title}</h1>${opts.sub ? `<p>${opts.sub}</p>` : ''}</div>${opts.right || ''}</header>
  <main class="mn ${opts.cls || ''}">${body}</main>${opts.nav === false ? '' : nav(opts.nav || '')}`;
  const reading = /\breading\b/.test(opts.cls || '');
  if (reading) addReadTools(title);
  keepAwake(S.awake !== false);
  window.scrollTo(0, 0);
}

/* ---------------- reading tools: bigger/smaller text, bookmark; the screen stays on ---------------- */
function addReadTools(title) {
  const d = document.createElement('div');
  d.className = 'rtools';
  d.innerHTML = `<span class="as-ctl" hidden><button data-sp="-1" aria-label="לאט יותר">−</button><b class="as-v"></b><button data-sp="1" aria-label="מהר יותר">+</button></span><button data-as aria-label="גלילה אוטומטית">${icon('play', 18)}</button><button data-f="-2" aria-label="הקטנת הכתב">א<small>−</small></button><button data-f="2" aria-label="הגדלת הכתב">א<small>+</small></button><button data-bm aria-label="סימנייה">${icon('bookmark', 18)}</button>`;
  d.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.as !== undefined) { autoScroll(!AUTO.on); return; }
    if (b.dataset.sp) { setSpeed((S.scrollSpeed || 3) + +b.dataset.sp); return; }
    if (b.dataset.f) {
      const y = window.scrollY / Math.max(1, document.documentElement.scrollHeight);
      S.font = Math.max(16, Math.min(40, S.font + +b.dataset.f)); save();
      window.scrollTo(0, y * document.documentElement.scrollHeight);
      toast((S.lang === 'en' ? 'Text size ' : 'גודל כתב ') + S.font);
    } else addBookmark(String(title).replace(/<[^>]+>/g, ''));
  };
  app().appendChild(d);
}
// automatic scrolling: speed 1 (slow reading) to 10, remembered; touching the text pauses it
const AUTO = { on: false, raf: 0, last: 0, acc: 0 };
const SPEED_PX = [0, 8, 14, 20, 28, 38, 50, 65, 85, 110, 140]; // pixels a second at the default text size
function setSpeed(v) {
  S.scrollSpeed = Math.max(1, Math.min(10, v)); save();
  const el = $('.rtools .as-v'); if (el) el.textContent = S.scrollSpeed;
}
function autoScroll(on) {
  AUTO.on = on;
  cancelAnimationFrame(AUTO.raf);
  const t = $('.rtools');
  if (t) {
    $('.as-ctl', t).hidden = !on;
    $('[data-as]', t).innerHTML = icon(on ? 'pause' : 'play', 18);
    $('[data-as]', t).setAttribute('aria-label', on ? 'עצירת הגלילה' : 'גלילה אוטומטית');
    $('.as-v', t).textContent = S.scrollSpeed || 3;
  }
  if (!on) return;
  AUTO.last = 0; AUTO.acc = 0;
  const step = (ts) => {
    if (!AUTO.on) return;
    if (AUTO.last) {
      // bigger text moves a little faster, so the reading pace stays about the same
      AUTO.acc += (SPEED_PX[S.scrollSpeed || 3] * (S.font / 22)) * (ts - AUTO.last) / 1000;
      const px = Math.floor(AUTO.acc);
      if (px >= 1) { AUTO.acc -= px; window.scrollBy(0, px); }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) { autoScroll(false); toast('סוף הדף'); return; }
    }
    AUTO.last = ts;
    AUTO.raf = requestAnimationFrame(step);
  };
  AUTO.raf = requestAnimationFrame(step);
}
// a touch on the text stops the scrolling; leaving the page stops it too
document.addEventListener('touchstart', (e) => { if (AUTO.on && !e.target.closest('.rtools')) { autoScroll(false); toast('הגלילה נעצרה'); } }, { passive: true });
document.addEventListener('wheel', () => { if (AUTO.on) autoScroll(false); }, { passive: true });
window.addEventListener('hashchange', () => { if (AUTO.on) autoScroll(false); });

let wakeLock = null;
function keepAwake(on) {
  try { if (NATIVE_APP && NATIVE_APP.keepOn) NATIVE_APP.keepOn(!!on); } catch (e) { /* older app */ }
  try {
    if (on && !wakeLock && navigator.wakeLock) navigator.wakeLock.request('screen').then((w) => { wakeLock = w; w.addEventListener('release', () => { wakeLock = null; }); }).catch(() => {});
    else if (!on && wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
  } catch (e) { /* not available here */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(S.awake !== false); });
function toast(t) {
  const old = $('.toast'); if (old) old.remove();
  const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = S.lang === 'en' ? tr(t) : t;
  document.body.appendChild(d); setTimeout(() => d.remove(), 1800);
}

function ctxFor(prayer, now = NOW()) {
  const ci = cityInfo(S.city);
  // one rule for every page: the Hebrew day starts at sunset (home page, Shacharit, Mincha and Maariv alike)
  const n = nowHDate(S.city, now);
  const hd = n.hd;
  // the night after Shabbat or after Yom Tov (Havdalah in the Amidah, "ויהי נועם")
  let motzash = prayer === 'maariv' && n.evening && now.getDay() === 6;
  if (prayer === 'maariv' && n.evening && !motzash) { try { motzash = !!dayCtx(hd.prev(), {}).yomtov; } catch (e) { /* weekday */ } }
  return dayCtx(hd, { prayer, walled: ci.walled, purim: S.purim, motzash, nusach: S.nusach });
}

function hebDate(hd) { return S.lang === 'en' ? hd.render('en') : hd.renderGematriya(true).replace(/\s*תש/, ' תש'); }
const showEn = () => !!S.trans;
const enText = (x) => (x ? `<p class="en" dir="ltr">${x}</p>` : '');

/* ---------------- prayer programs (Nusach Sefard) ---------------- */
const P_SEFARD = {
  shacharit: {
    title: 'שחרית',
    parts: [
      { t: 'השכמת הבוקר', p: [['Upon Arising', 'Modeh Ani'], ['Upon Arising', 'Tallit'], ['Upon Arising', 'Tefilin', '!tishabav']] },
      { t: 'הכנה לתפילה', p: [['Upon Arising', 'Introductory Prayers'], ['Upon Arising', 'Upon Entering Synagogue']] },
      { t: 'ברכות השחר', p: [['Weekday Shacharit', 'Morning Blessings'], ['Weekday Shacharit', 'Blessings on Torah'], ['Weekday Shacharit', 'Morning Prayer']] },
      { t: 'קרבנות', p: [['Weekday Shacharit', 'Korbanot'], ["Weekday Shacharit", "B'raita d'Rabi Yishmael"]] },
      { t: 'פסוקי דזמרה', p: [['Weekday Shacharit', 'Hodu'], ['Weekday Shacharit', 'Yishtabach']] },
      { t: 'קריאת שמע', p: [['Weekday Shacharit', 'The Shema']] },
      { t: 'עמידה', p: [['Weekday Shacharit', 'Amidah']], amidah: true },
      { t: 'הלל', cond: 'hallel', p: [['Rosh Chodesh', 'Hallel']] },
      { t: 'סליחות', cond: 'minorFast', fastSelichot: true },
      { t: 'אבינו מלכנו', cond: 'avinu', p: [['Weekday Shacharit', 'Avinu Malkeinu']] },
      { t: 'תחנון', cond: 'tachanun', p: [['Weekday Shacharit', 'Tachanun']] },
      // after Hallel the kaddish was already said at its end, so no second half kaddish before the reading
      { t: (c) => (c.monthu && c.tachanun ? 'והוא רחום' : c.tachanun ? 'שומר ישראל' : 'חצי קדיש'), cond: '!hallel', p: [['Weekday Shacharit', 'For Monday & Thursday']], ranges: [[0, 1, 'never'], [2, 19, 'monthu&tachanun'], [20, 24, 'tachanun'], [30, 30, 'never']] },
      { t: 'קריאת התורה', cond: 'torah', p: [['Weekday Shacharit', 'Torah Reading']], reading: true },
      { t: 'אשרי ובא לציון', p: [['Weekday Shacharit', 'Ashrei']], ranges: [[1, 2, 'never'], [3, 3, '!noLamnatzeach'], [4, 4, 'never'], [16, 16, 'never']] },
      { t: 'מוסף לראש חודש', cond: 'rc', p: [['Rosh Chodesh', 'Mussaf']], unsmall: true },
      { t: 'שיר של יום', p: [['Weekday Shacharit', 'Beit Yaakov'], ['Weekday Shacharit', 'Song of the Day'], ['Weekday Shacharit', 'Barchi Nafshi', 'rc']] },
      { t: 'לדוד ה׳ אורי', cond: 'elul', p: [["Weekday Shacharit", "L'David Hashem"]], ranges: [[3, 99, 'never']] },
      { t: 'קוה ועלינו', p: [['Weekday Shacharit', 'Kaveh'], ['Weekday Shacharit', 'Aleinu']] },
    ],
  },
  mincha: {
    title: 'מנחה',
    parts: [
      { t: 'קרבנות ואשרי', p: [['Weekday Mincha', 'Korbanot']], holdKaddish: true },
      { t: 'קריאת התורה', cond: 'fast', p: [['Weekday Shacharit', 'Torah Reading']], reading: true, fastMincha: true },
      { t: 'עמידה', p: [['Weekday Mincha', 'Amidah']], amidah: true },
      { t: 'אבינו מלכנו', cond: 'avinu', p: [['Weekday Mincha', 'Avinu Malkeinu']] },
      { t: 'תחנון ועלינו', p: [['Weekday Mincha', 'Tachanun']], ranges: [[0, 0, 'never'], [1, 16, 'tachanun'], [32, 34, 'elul'], [35, 999, 'never']] },
    ],
  },
  maariv: {
    title: 'ערבית',
    parts: [
      { t: 'קריאת שמע', p: [['Weekday Maariv', 'The Shema']] },
      { t: 'עמידה', p: [['Weekday Maariv', 'Amidah']], to: 95, amidah: true },
      { t: 'קדיש ושיר למעלות', p: [['Weekday Maariv', 'Amidah']], from: 96, to: 112 },
      { t: 'מוצאי שבת', cond: 'motzash', p: [['Weekday Maariv', 'Motzaei Shabbat']] },
      { t: 'ספירת העומר', cond: 'omer', p: [['Weekday Maariv', 'Sefirat HaOmer']], omer: true },
      { t: 'עלינו', p: [['Weekday Maariv', 'Amidah']], from: 113 },
    ],
  },
};


const q = (path, cond, extra = {}) => ({ path, cond, ...extra });
const AS = ['Weekday', 'Shacharit'];
const AM = ['Weekday', 'Minchah'];
const AV = ['Weekday', 'Maariv'];
const P_ASHKENAZ = {
  shacharit: {
    title: 'שחרית',
    parts: [
      { t: 'השכמת הבוקר', p: ['Modeh Ani', 'Netilat Yadayim', 'Asher Yatzar', 'Elokai Neshama', 'Tzitzit', 'Torah Blessings', 'Torah Study', 'Tallit'].map((k) => q([...AS, 'Preparatory Prayers', k])).concat([q([...AS, 'Preparatory Prayers', 'Tefillin'], '!tishabav')]) },
      { t: 'מה טובו ואדון עולם', p: ['Ma Tovu', 'Adon Olam', 'Yigdal'].map((k) => q([...AS, 'Preparatory Prayers', k])) },
      { t: 'ברכות השחר', p: ['Morning Blessings', 'Akedah', 'Sovereignty of Heaven'].map((k) => q([...AS, 'Preparatory Prayers', k])) },
      { t: 'קרבנות', p: [q([...AS, 'Preparatory Prayers', 'Korbanot'])] },
      { t: 'פסוקי דזמרה', p: ['Introductory Psalm', "Mourner's Kaddish", "Barukh She'amar", 'Hodu', 'Mizmor Letoda', 'Yehi Chevod', 'Ashrei', 'Psalm 146', 'Psalm 147', 'Psalm 148', 'Psalm 149', 'Psalm 150', 'Closing Verses', 'Vayevarech David', 'Ata Hu', 'Az Yashir', 'Yishtabach'].map((k) => q([...AS, 'Pesukei Dezimra', k])).concat([q([...AS, 'Pesukei Dezimra', 'Psalm 130'], 'ayt'), q([...AS, 'Pesukei Dezimra', 'Half Kaddish'])]) },
      { t: 'קריאת שמע', p: [q([...AS, 'Blessings of the Shema'])] },
      { t: 'עמידה', p: [q([...AS, 'Amidah'])], amidah: true },
      { t: 'הלל', cond: 'hallel', p: [q(['Festivals', 'Rosh Chodesh', 'Hallel'])], hallel: true },
      { t: 'סליחות', cond: 'minorFast', fastSelichot: true },
      { t: 'אבינו מלכנו', cond: 'avinu', p: [q([...AS, 'Post Amidah', 'Avinu Malkenu'])] },
      { t: 'תחנון', cond: 'tachanun', p: [q([...AS, 'Post Amidah', 'Vidui and 13 Middot']), q([...AS, 'Post Amidah', 'Tachanun', 'For Monday and Thursday'], 'monthu'), q([...AS, 'Post Amidah', 'Tachanun', 'Nefilat Apayim']), q([...AS, 'Post Amidah', 'Tachanun', 'God of Israel'], 'monthu'), q([...AS, 'Post Amidah', 'Tachanun', 'Shomer Yisrael'])] },
      { t: 'חצי קדיש', p: [q([...AS, 'Post Amidah', 'Tachanun', 'Half Kaddish'])] },
      { t: 'קריאת התורה', cond: 'torah', p: [q([...AS, 'Torah Reading'])], reading: true },
      { t: 'אשרי ובא לציון', p: [q([...AS, 'Concluding Prayers', 'Ashrei']), q([...AS, 'Concluding Prayers', "Lamenatze'ach"], '!noLamnatzeach'), q([...AS, 'Concluding Prayers', 'Uva Letzion']), q([...AS, 'Concluding Prayers', 'Kaddish Shalem'])] },
      { t: 'מוסף לראש חודש', cond: 'rc', p: [q(['Festivals', 'Rosh Chodesh', 'Musaf Amidah for Rosh Chodesh'])] },
      { t: 'עלינו', p: [q([...AS, 'Concluding Prayers', 'Alenu']), q([...AS, 'Concluding Prayers', "Mourner's Kaddish"])] },
      { t: 'שיר של יום', p: [q([...AS, 'Concluding Prayers', 'Song of the Day'], null, { songDay: true }), q([...AS, 'Concluding Prayers', 'Barchi Nafshi'], 'rc')] },
      { t: 'לדוד ה׳ אורי', cond: 'elul', p: [q([...AS, 'Concluding Prayers', 'LeDavid'])] },
      // the custom of Eretz Yisrael: "קוה אל ה׳", Ein Keloheinu, Pitum HaKetoret and Kaddish DeRabanan every day
      { t: 'קוה אל ה׳ ואין כאלוהינו', p: [q([...AS, 'Concluding Prayers', 'Korbanot (Israel)'])] },
    ],
  },
  mincha: {
    title: 'מנחה',
    parts: [
      { t: 'אשרי', p: [q([...AM, 'Ashrei'])], holdKaddish: true },
      { t: 'קריאת התורה', cond: 'fast', p: [q([...AS, 'Torah Reading'])], reading: true, fastMincha: true },
      { t: 'עמידה', p: [q([...AM, 'Amida'])], amidah: true },
      { t: 'אבינו מלכנו', cond: 'avinu', p: [q([...AM, 'Post Amidah', 'Avinu Malkenu'])] },
      { t: 'תחנון', cond: 'tachanun', p: [q([...AM, 'Post Amidah', 'Vidui and 13 Middot']), q([...AM, 'Post Amidah', 'Tachanun'])] },
      { t: 'קדיש ועלינו', p: [q([...AM, 'Post Amidah', 'Kaddish Shalem']), q([...AM, 'Concluding Prayers'])] },
    ],
  },
  maariv: {
    title: 'ערבית',
    parts: [
      { t: 'קריאת שמע', p: [q([...AV, 'Vehu Rachum']), q([...AV, 'Barchu']), q([...AV, 'Blessings of the Shema'])] },
      { t: 'עמידה', p: [q([...AV, 'Amidah'])], amidah: true },
      { t: 'קדיש', p: [q([...AV, 'Kaddish Shalem'])] },
      { t: 'מוצאי שבת', cond: 'motzash', p: [q([...AV, "Additions for Motza'ei Shabbat"])] },
      { t: 'ספירת העומר', cond: 'omer', p: [q([...AV, 'Sefirat HaOmer'])], omer: true },
      { t: 'עלינו', p: [q([...AV, 'Alenu']), q([...AV, "Mourner's Kaddish"])] },
      { t: 'לדוד ה׳ אורי', cond: 'elul', p: [q([...AV, 'LeDavid'])] },
    ],
  },
};
const ES = ['Weekday Shacharit'];
const P_EDOT = {
  shacharit: {
    title: 'שחרית',
    parts: [
      { t: 'ברכות השחר', p: [q(['Preparatory Prayers'])] },
      { t: 'טלית ותפילין', p: [q([...ES, 'Petichat Eliyahu']), q([...ES, 'Order of Talit']), q([...ES, 'Order of Tefillin'], '!tishabav')] },
      { t: 'קרבנות', p: [q([...ES, "Hanna's Prayer"]), q([...ES, 'Morning Prayer']), q([...ES, 'Incense Offering'])] },
      { t: 'פסוקי דזמרה', p: [q([...ES, 'Hodu']), q([...ES, "Pesukei D'Zimra"])] },
      { t: 'קריאת שמע', p: [q([...ES, 'The Shema'])] },
      { t: 'עמידה', p: [q([...ES, 'Amida'])], amidah: true },
      { t: 'הלל', cond: 'hallel', p: [q(['Rosh Hodesh', 'Hallel'], null, { to: 33 })], hallel: true },
      { t: 'סליחות', cond: 'minorFast', fastSelichot: true },
      { t: 'וידוי ותחנון', p: [q([...ES, 'Vidui'])], ranges: [[1, 10, 'tachanun'], [11, 12, '!monthu&!hallel'], [13, 32, 'monthu&tachanun'], [33, 33, 'monthu&tachanun']] },
      { t: 'קריאת התורה', cond: 'torah', p: [q([...ES, 'Torah Reading'])], reading: true },
      { t: 'אשרי ובא לציון', p: [q([...ES, 'Ashrei'], null, { ranges: [[4, 5, '!noLamnatzeach']] }), q([...ES, 'Uva LeSion'])] },
      { t: 'מוסף לראש חודש', cond: 'rc', p: [q(['Rosh Hodesh', 'Mussaf'])] },
      { t: 'שיר של יום', p: [q([...ES, 'Beit Yaakov']), q([...ES, 'Song of the Day'], null, { songDay: true }), q(['Rosh Hodesh', 'Barchi Nafshi'], 'rc')] },
      { t: 'קוה ועלינו', p: [q([...ES, 'Kaveh']), q([...ES, 'Alenu'])] },
    ],
  },
  mincha: {
    title: 'מנחה',
    parts: [
      { t: 'קרבנות ואשרי', p: [q(['Weekday Mincha', 'Offerings'])], holdKaddish: true },
      { t: 'קריאת התורה', cond: 'fast', p: [q([...ES, 'Torah Reading'])], reading: true, fastMincha: true },
      { t: 'עמידה', p: [q(['Weekday Mincha', 'Amida'])], amidah: true },
      { t: 'וידוי וקדיש', p: [q(['Weekday Mincha', 'Vidui'])], ranges: [[1, 9, 'tachanun']] },
      { t: 'עלינו', p: [q(['Weekday Mincha', 'Alenu'])] },
    ],
  },
  maariv: {
    title: 'ערבית',
    parts: [
      { t: 'קריאת שמע', p: [q(['Weekday Arvit', 'Barchu']), q(['Weekday Arvit', 'The Shema'])] },
      { t: 'עמידה', p: [q(['Weekday Arvit', 'Amidah'])], amidah: true },
      { t: 'ספירת העומר', cond: 'omer', p: [q(['Counting of the Omer'])], omer: true },
      { t: 'עלינו', p: [q(['Weekday Arvit', 'Alenu'])] },
    ],
  },
};
const PROGS = { sefard: P_SEFARD, ashkenaz: P_ASHKENAZ, edot: P_EDOT };
const P = new Proxy({}, { get: (o, k) => (PROGS[S.nusach] || P_SEFARD)[k] });
const FAST_SEL = {
  sefard: { Tevet: ['Fast Days', "Selichot for Asara B'Tevet"], Esther: ['Fast Days', 'Selichot for Taanit Esther'], Tamuz: ['Fast Days', 'Selichot for 17 Tamuz'], Gedaliah: 'polin' },
  ashkenaz: { Tevet: ['Festivals', 'Selichot', 'Ten of Tevet'], Esther: ['Festivals', 'Selichot', 'Fast of Esther'], Tamuz: ['Festivals', 'Selichot', 'Seventeen of Tamuz'], Gedaliah: ['Festivals', 'Selichot', 'Fast of Gedalia'] },
  edot: { Tevet: ['Fast Days and Mourning', 'Tenth of Tevet'], Esther: ['Fast Days and Mourning', 'Fast of Esther'], Tamuz: ['Fast Days and Mourning', 'Seventeenth of Tammuz'], Gedaliah: ['Fast Days and Mourning', 'Fast of Gedalya'] },
};

const ALIYA = ['', 'כהן', 'לוי', 'ישראל', 'רביעי', 'חמישי', 'שישי', 'שביעי', 'מפטיר'];

function refText(book, b, e, key) {
  // b, e like "32:4"
  const t = window.D[key || bookKey(book)];
  const [c1, v1] = b.split(':').map(Number);
  const [c2, v2] = e.split(':').map(Number);
  let h = '';
  for (let c = c1; c <= c2; c++) {
    const ch = t[c - 1] || [];
    const from = c === c1 ? v1 : 1;
    const to = c === c2 ? v2 : ch.length;
    const en = showEn() ? window.D['en_' + bookKey(book)] : null;
    for (let v = from; v <= to; v++) {
      if (!ch[v - 1]) continue;
      h += `<sup>${gematriya(v)}</sup>${ch[v - 1]} `;
      const e = en && en[c - 1] && en[c - 1][v - 1];
      if (e) h += `</p><p class="en" dir="ltr"><sup>${v}</sup> ${e}</p><p class="tx${key && key.startsWith('taamim') ? ' taam' : ''}">`;
    }
  }
  return h;
}

const SHABBAT_ALIYA = ['', 'ראשון · כהן', 'שני · לוי', 'שלישי · ישראל', 'רביעי', 'חמישי', 'שישי', 'שביעי'];
const ALL_MARKS = /[\u0591-\u05C7]/g;

function verseList(book, b, e) {
  const [c1, v1] = b.split(':').map(Number);
  const [c2, v2] = e.split(':').map(Number);
  const out = [];
  const t = window.D[bookKey(book)];
  for (let c = c1; c <= c2; c++) {
    const ch = t[c - 1] || [];
    const from = c === c1 ? v1 : 1, to = c === c2 ? v2 : ch.length;
    for (let v = from; v <= to; v++) out.push([c, v]);
  }
  return out;
}

async function readingHtml(ley, shabbat = false, mode = 'regular', inPrayer = false) {
  if (!ley) return '';
  const al = ley.weekday || ley.fullkriyah;
  if (!al) return '';
  const keys = Object.keys(al).filter((k) => al[k] && al[k].k);
  const books = [...new Set(keys.map((k) => al[k].k))];
  await Promise.all(books.map((b) => loadBook((b))));
  const torahBook = (b) => ['Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy'].includes(b);
  if (mode === 'shnayim') await Promise.all(books.filter(torahBook).map((b) => load('onkelos_' + b)));
  const useT = (b) => torahBook(b) && (mode === 'tikkun' || S.taamim || (inPrayer && S.megMode === 'taamim'));
  await Promise.all(books.filter(useT).map((b) => load('taamim_' + b)));
  let h = `${inPrayer ? megSeg() : ''}<div class="block-title">הקריאה: ${esc(ley.name && ley.name.he ? ley.name.he : '')}</div>`;
  for (const k of keys) {
    const a = al[k];
    const nm = (shabbat ? SHABBAT_ALIYA : ALIYA)[+k] || (k === 'M' ? 'מפטיר' : k);
    h += `<p class="aliya">${nm}</p>`;
    if (mode === 'regular' || !torahBook(a.k)) { h += useT(a.k) ? `<p class="tx taam">${refText(a.k, a.b, a.e, 'taamim_' + a.k)}</p>` : `<p class="tx">${refText(a.k, a.b, a.e)}</p>`; continue; }
    const plainT = window.D[useT(a.k) ? 'taamim_' + a.k : bookKey(a.k)];
    for (const [c, v] of verseList(a.k, a.b, a.e)) {
      const verse = (plainT[c - 1] || [])[v - 1] || '';
      const num = `<sup>${gematriya(c)}:${gematriya(v)}</sup>`;
      if (mode === 'shnayim') {
        const onk = ((window.D['onkelos_' + a.k] || [])[c - 1] || [])[v - 1] || '';
        const tc = S.taamim ? ' taam' : '';
        h += `<div class="sm"><p class="tx${tc}">${num}${verse}</p><p class="tx${tc}">${verse}</p><p class="tx onk">${onk}</p></div>`;
      } else {
        const ta = ((window.D['taamim_' + a.k] || [])[c - 1] || [])[v - 1] || verse;
        const stam = ta.replace(/\u05BE/g, ' ').replace(/[\u05C0\u05C3]/g, '').replace(ALL_MARKS, '').replace(/\s+/g, ' ');
        h += `<div class="tk"><p class="tx taam">${num}${ta}</p><p class="tx stam">${stam}</p></div>`;
      }
    }
  }
  return h;
}

function getPath(obj, path) { let n = obj; for (const p of path) n = n && n[p]; return n; }

// Ashkenaz data keeps Kedushah after "Holiness of God"; it is said before it (right after Mechayeh HaMetim)
function kedushaFirst(node) {
  if (!node || Array.isArray(node) || typeof node !== 'object') return node;
  const keys = Object.keys(node);
  const kd = keys.find((k) => /^Kedu/i.test(k));
  const hol = keys.indexOf('Holiness of God');
  if (!kd || hol < 0 || keys.indexOf(kd) < hol) return node;
  const order = keys.filter((k) => k !== kd);
  order.splice(order.indexOf('Holiness of God'), 0, kd);
  const out = {};
  for (const k of order) out[k] = node[k];
  return out;
}
// the chazzan's repetition passages (Kedushah, Modim DeRabanan, Birkat Kohanim) become buttons that open on tap
const REP_TITLES = { anenu: ['עננו (תענית ציבור)', 'Aneinu (public fast)'], kedusha: ['קדושה', 'Kedushah'], modim: ['מודים דרבנן', 'Modim DeRabanan'], kohanim: ['ברכת כהנים', 'Priestly Blessing'] };
function groupRepetition(items) {
  const P = (it) => strip(it.html || '').replace(/[\u0591-\u05C7]/g, '').replace(/\s+/g, ' ').trim();
  const isText = (it) => !it.k || it.k === 'text';
  const out = [];
  let i = 0;
  const take = (type, from, to) => { out.push({ k: 'rep', type, items: items.slice(from, to) }); i = to; };
  while (i < items.length) {
    const t = P(items[i]);
    // labels just before (e.g. "the congregation and chazzan:") that were already output go into the button too
    const lead = (j) => { let a = j; while (a > 0 && items[a - 1].k === 'label' && !/בחזרת/.test(P(items[a - 1])) && out[out.length - (j - a) - 1] === items[a - 1]) a--; return a; };
    // Kedushah: from its title or first line, up to "Atah Kadosh" / the next blessing's title
    if ((items[i].k !== 'note' && /^קדושה\b/.test(t) && !/^קדושת/.test(t)) || (isText(items[i]) && /^(נקדש|נקדישך|נקדישך|נעריצך|נעריצך|כתר)/.test(t))) {
      let a = isText(items[i]) ? lead(i) : i;
      out.splice(out.length - (i - a), i - a);
      let j = i + 1;
      while (j < items.length && !(/^אתה קדוש/.test(P(items[j])) || (items[j].k === 'heading' && !/קדושה/.test(P(items[j]))))) j++;
      i = a; take('kedusha', a, j); continue;
    }
    // Modim DeRabanan: the congregation's Modim
    if (isText(items[i]) && ((/^מודים אנחנו לך,? שאתה הוא/.test(t) && /אלהי כל ?בשר/.test(t)) || /^מודים דרבנן/.test(t))) {
      let a = lead(i);
      if (a > 0 && items[a - 1].k === 'heading' && /מודים/.test(P(items[a - 1])) && out[out.length - (i - a) - 1] === items[a - 1]) a--;
      out.splice(out.length - (i - a), i - a);
      take('modim', a, i + 1);
      continue;
    }
    // the chazzan's Aneinu on a fast day (it has its own blessing "...העונה בעת צרה"; the individual's version in Shome'a Tefilah does not)
    if (isText(items[i]) && /^עננו (יהוה|אבינו) עננו ביום צום/.test(t) && (/ברוך אתה יהוה העונה/.test(t) || (items[i + 1] && /ברוך אתה יהוה העונה/.test(P(items[i + 1]))))) {
      const j = /ברוך אתה יהוה העונה/.test(t) ? i + 1 : i + 2;
      for (let q = i; q < j; q++) items[q] = { ...items[q], red: true };
      take('anenu', i, j); continue;
    }
    // Birkat Kohanim: from its title / "Elokeinu... barchenu" through "veyasem lecha shalom"
    if ((items[i].k !== 'note' && /^ברכת כהנים/.test(t)) || (isText(items[i]) && /^אלהינו ואלהי אבותינו,? ברכנו/.test(t))) {
      let a = isText(items[i]) ? lead(i) : i;
      out.splice(out.length - (i - a), i - a);
      let j = i;
      while (j < items.length && !/וישם לך שלום/.test(P(items[j]))) j++;
      j = Math.min(items.length, j + 1);
      while (j < items.length && items[j].k !== 'heading' && /^(כן יהי רצון|אמן|ועונים)/.test(P(items[j]))) j++;
      i = a; take('kohanim', a, j); continue;
    }
    out.push(items[i]); i++;
  }
  return out;
}

function itemsToHtml(items) {
  return items.map((it) => {
    if (it.k === 'rep') {
      const [he, en] = REP_TITLES[it.type];
      return `<details class="rep"><summary><span>${S.lang === 'en' ? en : he}</span><small>${S.lang === 'en' ? 'Repetition of the Amidah · tap to open' : 'בחזרת הש״ץ · לחצו לפתיחה'}</small></summary>${itemsToHtml(it.items)}</details>`;
    }
    if (it.k === 'heading') return `<h3 class="sh">${esc(it.html)}</h3>`;
    if (it.k === 'label') return `<p class="lbl">${esc(it.html)}</p>`;
    if (it.k === 'fold') return `<details class="hal"><summary><b>${S.lang === 'en' ? 'Addition' : 'תוספת'}</b> ${esc(it.title)}</summary><p class="tx">${it.html}</p>${it.en ? enText(it.en) : ''}</details>`;
    if (it.k === 'note') {
      const t = String(it.html || '');
      if (t.length <= 45) return `<p class="note">${esc(t)}</p>`;
      // longer halachic notes fold into a small line that opens on tap
      const head = t.split(/\s+/).slice(0, 6).join(' ');
      return `<details class="hal"><summary><b>${S.lang === 'en' ? 'Halacha' : 'הלכה'}</b> ${esc(head)}…</summary><p class="note">${esc(t)}</p></details>`;
    }
    return `<p class="tx${it.red ? ' ins' : ''}">${it.html}</p>` + (showEn() ? enText(it.en) : '');
  }).join('');
}

const ADDITIONS = [[/^אתה הוא יהוה האלהים הזן ומפרנס/, 'תפילה על הפרנסה (רשות, בשומע תפילה)']];
function foldAdditions(items) {
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.k === 'note' || it.k === 'heading') continue;
    const pl = strip(it.html || '').replace(/[\u0591-\u05C7]/g, '').trim();
    const hit = ADDITIONS.find(([re]) => re.test(pl));
    if (!hit) continue;
    items[i] = { k: 'fold', title: hit[1], html: it.html, en: it.en };
    // its own one-line instruction just above is no longer needed
    const prev = items[i - 1];
    if (prev && (prev.k === 'note' || prev.k === 'label') && /על מזונו|פרנס/.test(strip(prev.html || ''))) items.splice(i - 1, 1);
  }
}

// the chazzan's Aneinu: Nusach Sefard's and Edot HaMizrach's own wording from their siddur, Ashkenaz with its own blessing
function anenuSegs(sid) {
  const all = flatten(sid);
  const pl = (x) => strip(x).replace(/[\u0591-\u05C7]/g, '').replace(/\s+/g, ' ').trim();
  const unsmall = (x) => x.replace(/^\s*<small>|<\/small>\s*$/g, '');
  if (S.nusach === 'edot') {
    const i = all.findIndex((x) => /^עננו אבינו עננו ביום צום/.test(pl(unsmall(x))) && !/בתענית אומר/.test(pl(x)));
    if (i >= 0 && /^ברוך אתה יהוה העונה/.test(pl(unsmall(all[i + 1] || '')))) return [unsmall(all[i]), unsmall(all[i + 1])];
  }
  const sef = all.find((x) => /^עננו יהוה עננו ביום צום/.test(pl(x)) && /ברוך אתה יהוה העונה/.test(pl(x)));
  const text = sef || 'עֲנֵנוּ יְהֹוָה עֲנֵנוּ בְּיוֹם צוֹם תַּעֲנִיתֵנוּ, כִּי בְצָרָה גְדוֹלָה אֲנָחְנוּ. אַל תֵּפֶן אֶל רִשְׁעֵנוּ, וְאַל תַּסְתֵּר פָּנֶיךָ מִמֶּנּוּ, וְאַל תִּתְעַלַּם מִתְּחִנָּתֵנוּ. הֱיֵה נָא קָרוֹב לְשַׁוְעָתֵנוּ, יְהִי נָא חַסְדְּךָ לְנַחֲמֵנוּ, טֶרֶם נִקְרָא אֵלֶיךָ עֲנֵנוּ, כַּדָּבָר שֶׁנֶּאֱמַר: וְהָיָה טֶרֶם יִקְרָאוּ וַאֲנִי אֶעֱנֶה, עוֹד הֵם מְדַבְּרִים וַאֲנִי אֶשְׁמָע. כִּי אַתָּה יְהֹוָה הָעוֹנֶה בְּעֵת צָרָה, פּוֹדֶה וּמַצִּיל בְּכָל עֵת צָרָה וְצוּקָה: בָּרוּךְ אַתָּה יְהֹוָה הָעוֹנֶה לְעַמּוֹ יִשְׂרָאֵל בְּעֵת צָרָה:';
  // Ashkenaz closes "העונה בעת צרה"
  return [S.nusach === 'ashkenaz' ? text.replace(/הָעוֹנֶה לְעַמּוֹ יִשְׂרָאֵל בְּעֵת צָרָה/, 'הָעוֹנֶה בְּעֵת צָרָה') : text];
}

// Birkat Kohanim for the chazzan's repetition (Nusach Sefard): from the siddur's own "Priestly Blessing" section
function kohanimSegs() {
  return [
    '<b>אֱלֹהֵינוּ</b> וֵאלֹהֵי אֲבוֹתֵינוּ, בָּרְכֵנוּ בַּבְּרָכָה הַמְשֻׁלֶּשֶׁת בַּתּוֹרָה הַכְּתוּבָה עַל יְדֵי מֹשֶׁה עַבְדֶּךָ, הָאֲמוּרָה מִפִּי אַהֲרֹן וּבָנָיו, כֹּהֲנִים עַם קְדוֹשֶׁיךָ, כָּאָמוּר:',
    '<b>בָּרוּךְ</b> אַתָּה יְהֹוָה אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם, אֲשֶׁר קִדְּשָׁנוּ בִּקְדֻשָּׁתוֹ שֶׁל אַהֲרֹן, וְצִוָּנוּ לְבָרֵךְ אֶת עַמּוֹ יִשְׂרָאֵל בְּאַהֲבָה:',
    '<b>יְבָרֶכְךָ</b> יְהֹוָה וְיִשְׁמְרֶךָ: (אָמֵן)',
    '<b>יָאֵר</b> יְהֹוָה פָּנָיו אֵלֶיךָ וִיחֻנֶּךָּ: (אָמֵן)',
    '<b>יִשָּׂא</b> יְהֹוָה פָּנָיו אֵלֶיךָ וְיָשֵׂם לְךָ שָׁלוֹם: (אָמֵן)',
  ];
}

/* ---------------- blessing endings: regular or Temple Mount (הר הבית) ---------------- */
function hatSel() {
  const b = (v, l) => `<button type="button" data-hat="${v}" class="${S.hatima === v || (v === 'har' && S.hatima === 'both') ? 'on' : ''}">${l}</button>`;
  return `<div class="hatsel" role="group" aria-label="חתימת הברכות">${b('reg', 'חתימה רגילה')}${b('har', 'נוסח הר הבית')}</div>`;
}
// an example of one blessing (end of "אתה חונן") in the chosen ending
function hatDemo() {
  const end = 'בָּרוּךְ אַתָּה ה׳, חוֹנֵן הַדָּעַת.';
  const pre = 'בָּרוּךְ (אַתָּה) ה׳ אֱלֹהֵי יִשְׂרָאֵל מִן הָעוֹלָם וְעַד הָעוֹלָם';
  const ans = 'בָּרוּךְ שֵׁם כְּבוֹד מַלְכוּתוֹ לְעוֹלָם וָעֶד';
  let h;
  if (S.hatima === 'har') h = `<span class="har">${pre}</span> ${end}<span class="har-ans">העונה אומר: <span class="har">${ans}</span></span>`;
  else if (S.hatima === 'both') h = `<span class="har alt">[${pre}]</span> ${end}<span class="har-ans">העונה אומר: אָמֵן · <span class="har">בנוסח הר הבית: ${ans}</span></span>`;
  else h = `${end}<span class="har-ans reg-ans">העונה אומר: אָמֵן</span>`;
  return `<small>כך זה נראה בסידור, למשל בסוף ברכת ״אתה חונן״:</small><p class="tx">${h}</p>`;
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-hat]');
  if (!btn) return;
  S.hatima = btn.dataset.hat;
  save();
  document.querySelectorAll('.hatsel [data-hat]').forEach((x) => x.classList.toggle('on', x.dataset.hat === S.hatima || (x.dataset.hat === 'har' && S.hatima === 'both')));
  const demo = document.querySelector('.hat-demo');
  if (demo) demo.innerHTML = hatDemo();
  const both = document.querySelector('.hat-both');
  if (both) both.dataset.hat = S.hatima === 'both' ? 'har' : 'both';
  if (both) both.textContent = S.hatima === 'both' ? '✓ מוצגות שתי החתימות (לבדיקה) – לחצו לביטול' : 'להציג את שתי החתימות זו לצד זו (לבדיקה)';
  // inside a prayer: draw it again in the new ending, at the same place

});

async function renderPrayer(id) {
  askVibrate(id);
  const prog = P[id];
  page(prog.title, '<p class="loading">טוען…</p>', { back: '#home', nav: false, cls: 'reading' + (S.chazzan ? ' chazzan' : ''), right: `<button class="jump" id="jumpBtn">${icon('list', 18)}קפיצה</button>` });
  const sid = await load(S.nusach);
  const enSid = showEn() ? await load('en_' + S.nusach).catch(() => null) : null;
  if (showEn()) await prepareEnglish(load).catch(() => null);
  const ctx = ctxFor(id);
  let html = '';
  const toc = [];
  let n = 0;
  let heldKaddish = [];
  for (const part of prog.parts) {
    if (part.cond && !evalPart(part.cond, ctx)) continue;
    let readDone = false;
    let body = '';
    if (part.fastSelichot) {
      const fs = FAST_SEL[S.nusach] || FAST_SEL.sefard;
      const k = ['Tevet', 'Esther', 'Tamuz', 'Gedaliah'].find((x) => ctx.descs.some((d) => d.includes(x === 'Tamuz' ? 'Tam' : x)));
      const ref = k && fs[k];
      if (ref === 'polin') {
        const sel = await load('selichot');
        body += await selichotHtml(flatten(sel['Fast of Gedaliah']), ctx);
      } else if (ref) {
        const node = getPath(sid, ref);
        if (node) body += await selichotHtml(flatten(node), ctx);
      }
    }
    for (const pth of part.p || []) {
      const spec = Array.isArray(pth) ? { path: [pth[0], pth[1]], cond: pth[2] } : pth;
      if (spec.cond && !evalPart(spec.cond, ctx)) continue;
      let node = getPath(sid, spec.path);
      if (!node) continue;
      let enNode = enSid ? getPath(enSid, spec.path) : null;
      if (part.amidah) { node = kedushaFirst(node); enNode = enNode && kedushaFirst(enNode); }
      let segs = flatten(node);
      let enSegs = enNode ? flatten(enNode) : null;
      if (enSegs && enSegs.length !== segs.length) enSegs = null;
      // Birkat Kohanim in the Shacharit repetition, before Sim Shalom: Nusach Sefard keeps it in a section of its own,
      // and Edot HaMizrach's block is full of instructions, so both get the same short text, folded like the Kedushah
      // Ashkenaz Mincha: "שלום רב" on an ordinary day, "שים שלום" (with Birkat Kohanim in the repetition) on a fast;
      // the siddur prints both one after the other, and its own Birkat Kohanim gives way to the folded one below
      if (part.amidah && id === 'mincha' && S.nusach === 'ashkenaz') {
        const pl = (x) => strip(x).replace(/[\u0591-\u05C7]/g, '').replace(/\s+/g, ' ').trim();
        const drop = (x, i) => {
          const t = pl(x);
          if (/^בתענית ציבור אומר כאן הש"?ץ ברכת כהנים/.test(t) || /^אלהינו ואלהי אבותינו ברכנו בברכה/.test(t)) return true;
          if (/^שליח צבור:?$/.test(t) && /^אלהינו ואלהי אבותינו ברכנו/.test(pl(segs[i + 1] || ''))) return true;
          return ctx.fast ? /^שלום רב על ישראל/.test(t) : /^לתענית ציבור:? ?שים שלום/.test(t);
        };
        const keep = segs.map((x, i) => !drop(x, i));
        segs = segs.filter((x, i) => keep[i]).map((x) => (ctx.fast ? x.replace(/^((?:\s*<[^>]+>)*)\s*לתענית ציבור:\s*(?:<\/small>)?/, '$1') : x));
        if (enSegs) enSegs = enSegs.filter((x, i) => keep[i]);
      }
      if (part.amidah && ((id === 'shacharit' && (S.nusach === 'sefard' || S.nusach === 'edot') && !ctx.tishabav) ||
        (id === 'mincha' && ctx.fast))) {
        const pl = (x) => strip(x).replace(/[\u0591-\u05C7]/g, '').trim();
        let at = segs.findIndex((x) => /^שים שלום/.test(pl(x)));
        if (at > 0) {
          let from = at;
          if (S.nusach === 'sefard' && /^שלום$/.test(pl(segs[at - 1]))) from = at = at - 1;
          if (S.nusach === 'edot') { const k = segs.findIndex((x) => /^ברכת כהנים\s*$/.test(pl(x))); if (k > 0 && k < at) from = k; }
          const bk = kohanimSegs();
          segs = [...segs.slice(0, from), ...bk, ...segs.slice(at)];
          if (enSegs) enSegs = [...enSegs.slice(0, from), ...bk.map(() => ''), ...enSegs.slice(at)];
        }
      }
      // Edot HaMizrach: the siddur keeps opening the ark and "בריך שמיה" only in the Rosh Chodesh service; every reading gets it,
      // after "אל ארך אפים" and before the Torah is raised ("וזאת התורה")
      if (part.reading && S.nusach === 'edot' && !segs.some((x) => /בריך שמה/.test(strip(x).replace(/[\u0591-\u05C7]/g, '')))) {
        const pl = (x) => strip(x).replace(/[\u0591-\u05C7]/g, '').replace(/\s+/g, ' ').trim();
        const rh = flatten(getPath(sid, ['Rosh Hodesh', 'Hallel']) || []);
        const a = rh.findIndex((x) => /^קודם הוצאת ספר תורה/.test(pl(x))), b = rh.findIndex((x) => /^בריך שמה/.test(pl(x)));
        let at = segs.findIndex((x) => /^וזאת התורה/.test(pl(x)));
        if (at > 0 && /^כשמגיע לדוכן/.test(pl(segs[at - 1]))) at--;
        if (a >= 0 && b > a && at >= 0) {
          const ins = rh.slice(a, b + 1);
          segs = [...segs.slice(0, at), ...ins, ...segs.slice(at)];
          if (enSegs) enSegs = [...enSegs.slice(0, at), ...ins.map(() => ''), ...enSegs.slice(at)];
        }
      }
      // fast day: the chazzan's Aneinu between Go'el Yisrael and Refa'enu (the siddurim only mark the place, or hide it)
      if (part.amidah && ctx.fast && (id === 'shacharit' || id === 'mincha')) {
        const pl = (x) => strip(x).replace(/[\u0591-\u05C7]/g, '').replace(/\s+/g, ' ').trim();
        const g = segs.findIndex((x) => /גואל ישראל:?$/.test(pl(x)));
        if (g > 0) {
          let r = g + 1;
          while (r < segs.length && r < g + 8 && !/^(רפאנו|רפואה)/.test(pl(segs[r]))) r++;
          if (r < segs.length && r < g + 8) {
            // what stood there (a "the chazzan says Aneinu here" line, a hidden copy) makes way for the full text
            const keep = segs.slice(g + 1, r).filter((x) => !/עננו|הש"ץ|השליח ציבור|שליח ציבור|העונה/.test(pl(x)));
            const an = anenuSegs(sid);
            segs = [...segs.slice(0, g + 1), ...an, ...keep, ...segs.slice(r)];
            if (enSegs) enSegs = [...enSegs.slice(0, g + 1), ...an.map(() => ''), ...keep.map(() => ''), ...enSegs.slice(r)];
          }
        }
      }
      // Nusach Sefard's Musaf comes with its markup broken: from Retzeh on, the prayer itself sits inside <small>
      // (so it showed in tiny letters), and a section's name runs into its instruction ("כתרבחזרת הש״ץ")
      if (part.unsmall) segs = segs.map(unSmall);
      // passages with no English of their own get one from the other nusachim or the Psalms
      if (showEn()) enSegs = segs.map((x, q) => (enSegs && enSegs[q]) || englishFor(x));
      const ranges = spec.ranges || part.ranges || [];
      const items = renderSegments(segs, ctx, S, {
        en: enSegs,
        ranges, from: spec.from ?? part.from, to: spec.to ?? part.to, amidah: part.amidah,
        omer: part.omer ? ctx.omer : 0, hallel: part.hallel, songDay: spec.songDay ? ctx.dow : undefined,
      });
      // optional personal additions inside the Amidah (the prayer for livelihood in Shome'a Tefilah) fold into one line, like a halacha
      if (part.amidah) foldAdditions(items);
      const ipl = (it) => strip(it.html || '').replace(/[\u0591-\u05C7]/g, '').replace(/\s+/g, ' ').trim();
      // Mincha of a fast: the half kaddish after Ashrei comes after the Torah is returned, right before the Amidah
      if (part.holdKaddish && ctx.fast) {
        const k = items.findIndex((it) => /^יתגדל/.test(ipl(it)));
        if (k >= 0) heldKaddish = items.splice(k);
      }
      // Mincha of a fast: the Shacharit Torah service without what belongs to the morning only
      // (Kel Erech Apayim, the half kaddish after the reading, the Yehi Ratzon prayers)
      if (part.fastMincha) {
        let skip = false;
        for (let q = 0; q < items.length; q++) {
          const t = ipl(items[q]);
          if (/^יהי רצון מלפני אבינו שבשמים/.test(t)) skip = true;
          if (/^יהללו/.test(t)) skip = false;
          if (skip || /^(אל ארך אפים|יתגדל|בעלמא|יהא שמה|יתברך וישתבח|לעלא)/.test(t)) { items.splice(q, 1); q--; }
        }
      }
      // the reading itself goes right after the oleh's first blessing ("...ונתן לנו את תורתו"), not after the whole service
      const at = part.reading && !readDone ? items.findIndex((it) => /בחר בנו מכל העמים ונתן לנו את תורתו/.test(strip(it.html || '').replace(/[\u0591-\u05C7]/g, ''))) : -1;
      if (at >= 0) {
        let rd = '';
        try { rd = await readingHtml(getLeyningOnDate(ctx.hd, isIsrael()), false, S.megMode === 'tikkun' ? 'tikkun' : 'regular', true); } catch (e) { /* no reading */ }
        let rest = items.slice(at + 1);
        if (part.fastMincha) {
          // the haftara "דרשו" with its blessings (Ashkenaz and Sefard), then the Torah goes back, then the half kaddish
          const back = rest.findIndex((it) => /^יהללו/.test(ipl(it)));
          const before = back >= 0 ? rest.slice(0, back) : rest, after = back >= 0 ? rest.slice(back) : [];
          rest = [];
          rd += itemsToHtml(before) + (S.nusach !== 'edot' ? await fastHaftara(ctx) : '') + (after.length ? itemsToHtml(after) : await returnTorah(ctx)) + itemsToHtml(heldKaddish);
          heldKaddish = [];
        }
        body += itemsToHtml(items.slice(0, at + 1)) + rd + itemsToHtml(rest);
        readDone = true;
      } else body += itemsToHtml(part.amidah ? groupRepetition(items) : items);
      if (part.omer && ctx.omer) body += omerButton(ctx.hd, ctx.omer);
    }
    if (part.reading && !readDone) {
      try { body += await readingHtml(getLeyningOnDate(ctx.hd, isIsrael()), false, S.megMode === 'tikkun' ? 'tikkun' : 'regular', true); } catch (e) { /* no reading */ }
    }
    if (!/class="tx/.test(body)) continue;
    const anchor = 'sec' + n++;
    const title = typeof part.t === 'function' ? part.t(ctx) : part.t;
    toc.push([anchor, title]);
    html += `<section id="${anchor}"><h2 class="ph">${title}</h2>${body}</section>`;
  }
  const banner = dayBanner(ctx);
  $('main').innerHTML = (banner ? `<div class="banner">${banner}</div>` : '') + html + '<div class="end">תם ונשלם</div>';
  $('#jumpBtn').onclick = () => openJump(toc);
  wireRead(() => renderPrayer(id));
}

// Mincha of a fast day: the haftara (Isaiah 55:6–56:8) with its blessings; after it only the blessings up to "מגן דוד"
const HAFT_BEFORE = 'בָּרוּךְ אַתָּה יְהֹוָה אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם אֲשֶׁר בָּחַר בִּנְבִיאִים טוֹבִים וְרָצָה בְדִבְרֵיהֶם הַנֶּאֱמָרִים בֶּאֱמֶת. בָּרוּךְ אַתָּה יְהֹוָה הַבּוֹחֵר בַּתּוֹרָה וּבְמשֶׁה עַבְדּוֹ וּבְיִשְׂרָאֵל עַמּוֹ וּבִנְבִיאֵי הָאֱמֶת וָצֶדֶק:';
const HAFT_AFTER = [
  'בָּרוּךְ אַתָּה יְהֹוָה אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם צוּר כָּל הָעוֹלָמִים צַדִּיק בְּכָל הַדּוֹרוֹת הָאֵל הַנֶּאֱמָן הָאוֹמֵר וְעוֹשֶׂה הַמְדַבֵּר וּמְקַיֵּם שֶׁכָּל דְּבָרָיו אֱמֶת וָצֶדֶק. נֶאֱמָן אַתָּה הוּא יְהֹוָה אֱלֹהֵינוּ וְנֶאֱמָנִים דְּבָרֶיךָ וְדָבָר אֶחָד מִדְּבָרֶיךָ אָחוֹר לֹא יָשׁוּב רֵיקָם כִּי אֵל מֶלֶךְ נֶאֱמָן וְרַחֲמָן אָתָּה. בָּרוּךְ אַתָּה יְהֹוָה הָאֵל הַנֶּאֱמָן בְּכָל דְּבָרָיו:',
  'רַחֵם עַל צִיּוֹן כִּי הִיא בֵּית חַיֵּינוּ וְלַעֲלוּבַת נֶפֶשׁ תּוֹשִׁיעַ בִּמְהֵרָה בְיָמֵינוּ. בָּרוּךְ אַתָּה יְהֹוָה מְשַׂמֵּחַ צִיּוֹן בְּבָנֶיהָ:',
  'שַׂמְּחֵנוּ יְהֹוָה אֱלֹהֵינוּ בְּאֵלִיָּהוּ הַנָּבִיא עַבְדֶּךָ וּבְמַלְכוּת בֵּית דָּוִד מְשִׁיחֶךָ. בִּמְהֵרָה יָבֹא וְיָגֵל לִבֵּנוּ. עַל כִּסְאוֹ לֹא יֵשֵׁב זָר וְלֹא יִנְחֲלוּ עוֹד אֲחֵרִים אֶת כְּבוֹדוֹ. כִּי בְשֵׁם קָדְשְׁךָ נִשְׁבַּעְתָּ לּוֹ שֶׁלֹּא יִכְבֶּה נֵרוֹ לְעוֹלָם וָעֶד. בָּרוּךְ אַתָּה יְהֹוָה מָגֵן דָּוִד:',
];
async function fastHaftara(ctx) {
  const tx = (h) => `<p class="tx">${transformHtml(h, ctx, S)}</p>`;
  return `<div class="block-title">הפטרה: ״דרשו״ (ישעיה נה–נו)</div><p class="lbl">המפטיר מברך לפני ההפטרה:</p>${tx(HAFT_BEFORE)}` +
    await modeText('Isaiah', '55:6', '56:8') +
    `<p class="lbl">ואחרי ההפטרה:</p>${HAFT_AFTER.map(tx).join('')}`;
}
// the Torah goes back to the ark: Yehalelu, Psalm 24, "ובנחה יאמר" (all verses), for a nusach whose Torah service in the siddur stops before it
async function returnTorah() {
  await Promise.all(['Psalms', 'Numbers', 'Proverbs', 'Lamentations'].map((b) => loadBook(b)));
  const v = (b, f, t) => refText(b, f, t).replace(/<sup>[^<]*<\/sup>/g, '');
  return `<div class="block-title">החזרת ספר התורה</div><p class="lbl">החזן אוחז את ספר התורה ואומר:</p><p class="tx">${v('Psalms', '148:13', '148:13')}</p>` +
    `<p class="lbl">והקהל עונים:</p><p class="tx">${v('Psalms', '148:14', '148:14')}</p><p class="tx">${v('Psalms', '24:1', '24:10')}</p>` +
    `<p class="lbl">כשמניחים את ספר התורה בארון:</p><p class="tx">${v('Numbers', '10:36', '10:36')} ${v('Psalms', '132:8', '132:10')} ${v('Proverbs', '4:2', '4:2')} ${v('Proverbs', '3:18', '3:18')} ${v('Proverbs', '3:17', '3:17')} ${v('Lamentations', '5:21', '5:21')}</p>`;
}

function unSmall(x) {
  let s = String(x);
  const text = s.replace(/<[^>]+>/g, '').trim();
  // a name and its instruction: "כתר" + "בחזרת הש״ץ: אומרים כתר" → "כתר – בחזרת הש״ץ…"
  s = s.replace(/^((?:<\/?small>\s*)+)([^<]{2,24}?)\s*<small>/, (m, a, t) => (t.trim() ? `${a}${t.trim()} – <small>` : m));
  // the prayer itself (long, with vowels) loses the small letters wrapped around all of it
  if (/^\s*<small>/.test(s) && /[\u05B0-\u05BC]/.test(text) && text.length > 60) {
    while (/^\s*<small>/.test(s) && /<\/small>\s*$/.test(s)) s = s.replace(/^\s*<small>/, '').replace(/<\/small>\s*$/, '');
  }
  // "קו״ח:" and "חזן:" marks ran straight into the words after them
  s = s.replace(/:\s*<\/small>(?=[^\s<])/g, ':</small> ').replace(/(קו"ח|חזן):(?=[^\s<])/g, '$1: ');
  return s;
}
function evalPart(cond, ctx) {
  return cond.split('&').every((c) => (c[0] === '!' ? !ctx[c.slice(1)] : !!ctx[c]));
}

function dayBanner(ctx) {
  const a = [];
  if (ctx.rc) a.push('ראש חודש');
  if (ctx.chanukah) a.push('חנוכה');
  if (ctx.purim) a.push('פורים');
  if (ctx.minorFast) a.push('תענית ציבור');
  if (ctx.tishabav) a.push('תשעה באב');
  if (ctx.ayt) a.push('עשרת ימי תשובה');
  if (ctx.cholhamoed) a.push('חול המועד');
  if (!a.length) return '';
  return 'היום ' + a.join(' · ') + ' – התוספות מסומנות באדום';
}

function openJump(toc) {
  const d = document.createElement('div');
  d.className = 'sheet';
  d.innerHTML = `<div class="sheet-in" role="dialog" aria-label="קפיצה"><p class="sheet-t">קפיצה אל</p>${toc.map(([a, t]) => `<button data-a="${a}">${t}</button>`).join('')}<button class="close">סגור</button></div>`;
  document.body.appendChild(d);
  d.onclick = (e) => {
    const a = e.target.closest('button');
    if (e.target === d || (a && a.classList.contains('close'))) { d.remove(); return; }
    if (a && a.dataset.a) { d.remove(); const el = document.getElementById(a.dataset.a); if (el) el.scrollIntoView(); }
  };
}

/* ---------------- home ---------------- */
function currentPrayer(z, now) {
  if (z.chatzot && now < z.chatzot) return 'shacharit';
  if (z.sunset && now < z.sunset) return 'mincha';
  return 'maariv';
}

const HE_FIX = [[/Dirshu Amud HaYomi/g, 'עמוד יומי (דרשו)'], [/Kitzur Shulchan Arukh/g, 'קיצור שולחן ערוך'], [/Arukh HaShulchan/g, 'ערוך השולחן'],
  [/Book II\b/g, 'חלק ב׳'], [/Book I\b/g, 'חלק א׳'], [/Daf Yomi/g, 'דף יומי'], [/Mishna Yomi/g, 'משנה יומית'], [/Chofetz Chaim/g, 'חפץ חיים'], [/Shemirat HaLashon/g, 'שמירת הלשון']];
function evName(ev) {
  if (!ev) return '';
  if (S.lang === 'en') return ev.render('en');
  let t = ev.render('he');
  for (const [re, he] of HE_FIX) t = t.replace(re, he);
  return t;
}
// "119:97-176" → "קי״ט צ״ז–קע״ו", "1-9" → "א׳–ט׳", "119:1-119:96" → "קי״ט א׳–צ״ו"
function psalmsHe(t) {
  const g = (n) => gematriya(+n);
  return t
    .replace(/(\d+):(\d+)-(\d+):(\d+)/, (_, a, b, c, d) => a === c ? `${g(a)} ${g(b)}–${g(d)}` : `${g(a)} ${g(b)} – ${g(c)} ${g(d)}`)
    .replace(/(\d+):(\d+)-(\d+)/, (_, a, b, c) => `${g(a)} ${g(b)}–${g(c)}`)
    .replace(/(\d+)-(\d+)/, (_, a, b) => `${g(a)}–${g(b)}`)
    .replace(/\d+/g, (n) => g(n));
}
// the learning tracks come with ordinary digits ("נגעים 7:5-8:1", "פרק 9-11"): in Hebrew they get Hebrew numerals
function heNums(t) {
  const g = (n) => gematriya(+n);
  return String(t)
    .replace(/(\d+)[:.](\d+)-(\d+)[:.](\d+)/g, (_, a, b, c, d) => (a === c ? `${g(a)}:${g(b)}–${g(d)}` : `${g(a)}:${g(b)} – ${g(c)}:${g(d)}`))
    .replace(/(\d+)[:.](\d+)-(\d+)/g, (_, a, b, c) => `${g(a)}:${g(b)}–${g(c)}`)
    .replace(/(\d+)[:.](\d+)/g, (_, a, b) => `${g(a)}:${g(b)}`)
    .replace(/(\d+)-(\d+)/g, (_, a, b) => `${g(a)}–${g(b)}`)
    .replace(/\d+/g, (n) => g(n))
    .replace(/([\u05D0-\u05EA\u05F3\u05F4])-(?=[\u05D0-\u05EA])/g, '$1–');
}
function learnName(key, ev) {
  const t = evName(ev);
  if (S.lang === 'en') return t.replace(/-E$/, '–end');
  return key === 'psalms' ? psalmsHe(t) : heNums(t);
}
function learningLine(key, hd) {
  try { return learnName(key, DailyLearning.lookup(key, hd, true)); } catch (e) { return ''; }
}

const DEDICATION = { title: 'לעילוי נשמת', rel: 'סבי', name: 'יהודה בן ר׳ נפתלי הרץ\u00A0ז״ל', date: 'נלב״ע ח׳ באלול תש״ס (2000)', end: 'תנצב״ה' };
const CANDLE_SVG = `<svg viewBox="0 0 200 260" width="170" height="221" aria-hidden="true"><defs><radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#FFD27A" stop-opacity=".55"/><stop offset=".45" stop-color="#FFB347" stop-opacity=".18"/><stop offset="1" stop-color="#FFB347" stop-opacity="0"/></radialGradient><radialGradient id="fl" cx="50%" cy="72%" r="60%"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".25" stop-color="#FFF3B0"/><stop offset=".6" stop-color="#FFC233"/><stop offset="1" stop-color="#FF7A00"/></radialGradient><linearGradient id="wax" x1="0" x2="1"><stop offset="0" stop-color="#E9E4D8"/><stop offset=".45" stop-color="#FFFDF7"/><stop offset="1" stop-color="#D9D2C2"/></linearGradient><linearGradient id="glass" x1="0" x2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".10"/><stop offset=".2" stop-color="#FFFFFF" stop-opacity=".35"/><stop offset=".5" stop-color="#FFFFFF" stop-opacity=".06"/><stop offset=".85" stop-color="#FFFFFF" stop-opacity=".22"/><stop offset="1" stop-color="#FFFFFF" stop-opacity=".08"/></linearGradient><linearGradient id="waxg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#FFF6E0"/><stop offset="1" stop-color="#E8DCC0"/></linearGradient></defs><circle cx="100" cy="92" r="95" fill="url(#glow)"/><rect x="58" y="112" width="84" height="130" rx="10" fill="url(#waxg)"/><ellipse cx="100" cy="114" rx="42" ry="7" fill="#FFF8E8"/><ellipse cx="100" cy="114" rx="22" ry="4" fill="#FFE7A8" opacity=".9"/><rect x="98.5" y="92" width="3" height="22" rx="1.5" fill="#3B2F25"/><path class="f" d="M100 40 C112 62 118 78 112 92 C108 102 92 102 88 92 C82 78 88 62 100 40Z" fill="url(#fl)"/><path d="M100 70 C104 78 105 86 102 92 C100 95 99 95 98 92 C95 86 96 78 100 70Z" fill="#FFFFFF" opacity=".85"/><rect x="52" y="100" width="96" height="150" rx="14" fill="url(#glass)" stroke="#FFFFFF" stroke-opacity=".35" stroke-width="2"/><rect x="60" y="106" width="8" height="134" rx="4" fill="#FFFFFF" opacity=".25"/></svg>`;
const DEDICATION_EN = { title: 'In loving memory of', rel: 'my grandfather', first: 'YEHUDA', mid: 'son of R. Naftali Hertz', last: 'WASSERTEIL', date: 'Passed away 8 Elul 5760 (2000)', end: 'May his soul be bound up in the bond of life' };
function renderHome() {
  const now = NOW();
  const { hd, evening, z } = nowHDate(S.city, now);
  const civil = new HDate(now);
  const ctx = ctxFor(null, now);
  const cur = currentPrayer(z, now);
  const pbtn = (id, ic, col, sub) => `<a class="pbtn ${cur === id ? 'on' : ''}" href="#p-${id}" style="--c:${COL[col][0]};--t:${COL[col][1]}">
    <span class="pi">${icon(ic, 24)}</span><b>${P[id].title}</b><small>${sub}</small></a>`;
  const rows = [];
  const row = (ic, col, label, val, red, href) => rows.push(`<${href ? `a href="${href}"` : 'div'} class="row" style="--c:${COL[col][0]};--t:${COL[col][1]}"><span class="ri">${icon(ic, 18)}</span><span class="rl">${label}</span><span class="rv${red ? ' red' : ''}">${val}</span></${href ? 'a' : 'div'}>`);
  for (const ev of eventsOn(hd)) row('star', 'pink', 'היום', eventLabel(ev, hd.getFullYear()), false, '#calendar');
  { const nx = todaysMinyanim(now).find((x) => x.at > now); if (nx) row('pin', 'blue', 'המניין הבא', `${MIN_PR[nx.m.pr] || ''} · ${esc(nx.m.name)} · ${hhmm(nx.at)}`, false, '#minyan'); }
  for (const a of avelList()) { const x = avelInfo(a, hd); if (x.day > 0 && (a.rel === 'parent' ? hd.abs() <= x.kaddish.abs() : hd.abs() <= x.shloshim.abs())) row('candles', 'indigo', 'לעילוי נשמת', `${esc(a.name)} · יום ${x.day}${a.rel === 'parent' ? ` · קדיש עד ${hebDate(x.kaddish).replace(/\s*תש.*$/, '')}` : ''}`, false, '#avel'); }
  if (meatEnd()) row('timer', 'red', 'בשרי', `עוד ${leftText(meatEnd() - Date.now())} · עד ${hhmm(meatEnd())}`, false, '#meat');
  row('drop', 'sky', 'בעמידה', (ctx.winter ? 'משיב הרוח' : 'מוריד הטל') + ' · ' + (ctx.talumatar ? 'ותן טל ומטר' : 'ותן ברכה'), true);
  if (ctx.rc) row('moonfull', 'purple', 'ראש חודש', 'יעלה ויבוא · הלל · מוסף', true);
  if (ctx.chanukah) row('candles', 'blue', 'חנוכה', 'על הניסים · הלל שלם', true);
  if (ctx.minorFast) row('heart', 'pink', 'תענית ציבור', 'עננו · סליחות · אבינו מלכנו', true);
  if (isYahrzeit(hd)) row('candles', 'amber', 'יום השנה לסבי', 'תהילים ומשניות לעילוי נשמתו', false, '#azkara');
  if (ctx.ayt) row('heart', 'pink', 'עשרת ימי תשובה', 'זכרנו לחיים · המלך הקדוש', true);
  row('list', 'amber', 'תחנון', ctx.tachanun ? 'אומרים' : 'לא אומרים');
  if (ctx.torah || dayCtx(ctx.hd, { prayer: 'shacharit' }).torah) row('scroll', 'orange', 'קריאת התורה', 'בשחרית', false, '#p-shacharit');
  const ps = learningLine('psalms', civil);
  row('book', 'green', 'תהילים יומי', ps.replace(/^תְּהִלִּים\s*/, '') || '—', false, '#tehillim-day');
  if (S.learning.includes('dirshudafhalacha')) row('scroll', 'purple', 'משנה ברורה יומי', learningLine('dirshudafhalacha', civil).replace(/^[^:]*:\s+/, ''), false, '#learn');

  // special buttons that appear only when relevant
  const special = [];
  const eveCtx = dayCtx(civil.next(), { walled: cityInfo(S.city).walled, purim: S.purim, nusach: S.nusach });
  if (ctx.selichot) special.push(tile('#selichot', 'heart', 'pink', 'סליחות', 'סליחות להיום'));
  else if (ctx.minorFast) special.push(tile('#selichot', 'heart', 'pink', 'סליחות', 'סליחות לתענית'));
  if (eveCtx.chanukah && (evening || now.getHours() >= 12)) special.push(tile('#s-chanukah', 'candles', 'blue', 'הדלקת נרות חנוכה', 'הלילה: נר ' + gematriya(eveCtx.chanukahDay)));
  if (ctx.purim) special.push(tile('#megilla-Esther', 'scroll', 'amber', 'מגילת אסתר', 'עם הברכות'));
  if (ctx.tishabav) special.push(tile('#read-Lamentations', 'scroll', 'red', 'מגילת איכה', ''));
  const omerCtx = evening ? ctx : eveCtx;
  if (omerCtx.omer && (evening || now.getHours() >= 15)) special.push(tile('#s-omer', 'star', 'green', 'ספירת העומר', 'הלילה ' + omerCtx.omer + ' לעומר' + (omerDone(omerCtx.hd.getFullYear(), omerCtx.omer) ? ' · ✓ ספרתם' : ' · עוד לא סומן')));
  {
    const ep = nextErevPesach(), bn = ep.getDay() === 6 ? new HDate(ep.abs() - 1) : ep;
    if (hd.abs() === bn.abs() && evening) special.push(tile('#s-bedika', 'search', 'amber', 'בדיקת חמץ', 'הלילה'));
    if (hd.abs() === bn.abs() && !evening) special.push(tile('#s-biur', 'flame', 'red', 'ביעור חמץ', (() => { const c = chametzTimes(S.city, now); return c ? 'אכילה עד ' + hhmm(c.eatMga) + ' / ' + hhmm(c.eatGra) : ''; })()));
    if (hd.getMonth() === months.NISAN && hd.getDate() >= 1 && hd.getDate() <= 12 && !evening) special.push(tile('#s-nasi', 'scroll', 'green', 'פרשת הנשיא', 'של היום'));
    if (sukkotDay(hd) >= 2) { special.push(tile('#hoshanot', 'scroll', 'blue', sukkotDay(hd) === 7 ? 'הושענא רבה' : 'הושענות', 'של היום')); special.push(tile('#s-lulav', 'leaf', 'green', 'נטילת לולב')); }
    if (needsEruv(hd) && !evening) special.push(tile('#s-eruv', 'plate', 'orange', 'עירוב תבשילין', 'היום, לפני החג'));
  }
  if (ykkFor(now) && !evening) special.push(tile('#p-mincha', 'heart', 'red', 'יום כיפור קטן', 'נוהגים לומר במנחה'));
  if ((now.getDay() === 5 || eveCtx.yomtov) && !evening) special.push(tile('#prep', 'list', 'amber', now.getDay() === 5 ? 'הכנות לשבת' : 'הכנות לחג', `${prepDone().length}/${prepItems().length} מוכנים`));
  if (ctx.levana) special.push(tile('#s-levana', 'moonfull', 'indigo', 'קידוש לבנה', 'אפשר לברך'));

  const sub = `יום ${DOW[now.getDay()]} · ${esc(placeName())}${evening ? ' · אור ל' : ''}`;
  page(hebDate(hd), `
    <div class="pgrid">${pbtn('shacharit', 'sun', 'blue', 'עד חצות')}${pbtn('mincha', 'sunset', 'orange', 'עד השקיעה')}${pbtn('maariv', 'moon', 'indigo', 'בלילה')}</div>
    ${special.length ? `<div class="grid2">${special.join('')}</div>` : ''}
    <section class="card"><h2>היום</h2>${countdownRow()}${rows.join('')}</section>
    <div class="grid2">${tile('#s-birkat', 'plate', 'orange', 'ברכת המזון')}${tile('#s-meein', 'leaf', 'green', 'מעין שלוש')}${tile('#s-derech', 'route', 'teal', 'תפילת הדרך')}${tile('#s-nefashot', 'drop', 'sky', 'בורא נפשות')}</div>
    <div class="grid3">${tile('#compass', 'compass', 'indigo', 'מצפן')}${tile('#meat', 'timer', 'red', 'בשרי-חלבי')}${tile('#calendar', 'calendar', 'teal', 'לוח שנה')}</div>
    ${S.lang === 'en' ? `<p class="dedic">${DEDICATION_EN.title} ${DEDICATION_EN.rel}, <b>Yehuda son of R. Naftali Hertz Wasserteil</b> <span style="white-space:nowrap">· 8 Elul 5760 (2000)</span></p>` : `<a class="dedic" href="#azkara">${DEDICATION.title} ${DEDICATION.rel}, <b>${DEDICATION.name}</b> <span style="white-space:nowrap">· ${DEDICATION.date} · ${DEDICATION.end}</span></a>`}
  `, { sub, nav: 'home', right: `<a class="hbtn" href="#zmanim" aria-label="זמני היום">${icon('clock', 22)}</a>` });
  tickCountdown();
}

/* ---------------- menu & other prayers ---------------- */
const OTHER_PATHS = {
  sefard: {
    birkat: ['Birchat HaMazon', 'Birchat HaMazon'], meein: ['Blessings', "Me'ein Shalosh"], nefashot: ['Blessings', 'Borei Nefashot'],
    asher: ['Weekday Shacharit', 'Morning Blessings'], derech: ['Blessings', "Traveler's Prayer"], bedtime: ['Bedtime Shema'],
    levana: ['Kiddush Levanah'], chanukah: ['Chanukah', 'Menorah Lighting'], sheva: ['Various Blessings', 'Sheva Berachot'],
    brit: ['Various Blessings', 'Circumcision'], omer: ['Weekday Maariv', 'Sefirat HaOmer'],
    bedika: ['Nissan', 'Search for Hametz'], biur: ['Nissan', 'Burning Hametz'], korban: ['Nissan', 'Pesach Offering'], nasi: ['Nissan', "The'Nasi' Readings"],
    eruv: ['Eruv Tavshilin'], lulav: ['Shaking Lulav'], sukkah: ['Holidays', 'Prayer Upon Entering Sukkah'],
  },
  ashkenaz: {
    birkat: ['Berachot', 'Birkat HaMazon'], meein: ['Berachot', 'Birkat Hanehenin', 'Eating'], nefashot: ['Berachot', 'Birkat Hanehenin', 'Eating'],
    asher: ['Weekday', 'Shacharit', 'Preparatory Prayers', 'Asher Yatzar'], derech: ['Berachot', 'Tefillat HaDerech'],
    bedtime: ['Weekday', 'Maariv', "Keri'at Shema al Hamita"], levana: ['Weekday', 'Maariv', 'Birkat HaLevana'],
    chanukah: ['Festivals', 'Chanukah'], omer: ['Weekday', 'Maariv', 'Sefirat HaOmer'],
    lulav: ['Festivals', 'Sukkot', 'Blessing on Lulav'], sukkah: ['Festivals', 'Sukkot', 'Prayers in the Sukkah'],
  },
  edot: {
    birkat: ['Post Meal Blessing'], meein: ['Al Hamihya'], nefashot: ['Blessings on Enjoyments'], asher: ['Preparatory Prayers', 'Morning Blessings'],
    derech: ['Assorted Blessings and Prayers', "Traveler's Prayer"], bedtime: ['Bedtime Shema'], levana: ['Blessing of the Moon'],
    chanukah: ['Hanukkah', 'Menorah Lighting'], sheva: ['Assorted Blessings and Prayers', 'Sheva Berachot'],
    brit: ['Assorted Blessings and Prayers', 'Brit Mila'], omer: ['Counting of the Omer'],
  },
};
const OTHER_TITLES = {
  birkat: 'ברכת המזון', meein: 'מעין שלוש', nefashot: 'בורא נפשות', asher: 'ברכות השחר ואשר יצר', derech: 'תפילת הדרך',
  bedtime: 'קריאת שמע על המיטה', levana: 'קידוש לבנה', chanukah: 'הדלקת נרות חנוכה', sheva: 'שבע ברכות', brit: 'ברית מילה', omer: 'ספירת העומר',
  reiya: 'ברכות הראייה, השמיעה והריח',
  bedika: 'בדיקת חמץ', biur: 'ביעור חמץ', korban: 'סדר קרבן פסח', nasi: 'פרשת הנשיא', eruv: 'עירוב תבשילין', lulav: 'נטילת לולב', sukkah: 'כניסה לסוכה ואושפיזין',
};
const EVENING = new Set(['chanukah', 'omer', 'bedika']);
// pages put together from several places; parts a nusach lacks come from Nusach Sefard (the blessings are the same)
const SF = (k) => ['sefard', ['Blessings', k]];
const SF_PRAISE = SF('Various Blessings of Praise');
const SF_SMELL = [SF('Fragrant Spices'), SF('Fragrant Herbs'), SF('Fragrant Shrubs'), SF('Fragrant Fruit'), SF('Fragrant Oils')];
const MULTI = {
  reiya: {
    sefard: [SF('Lightning & Thunder'), SF('Seeing Rainbow'), SF('Seeing Ocean'), SF('Blossoming Fruit Tree'), SF_PRAISE, ...SF_SMELL, SF('Shehecheyanu')],
    ashkenaz: [['ashkenaz', ['Berachot', 'Birkat Hanehenin', 'Blessings on Sights Sounds and Smells']], SF('Blossoming Fruit Tree'), SF_PRAISE, SF('Shehecheyanu')],
    edot: [['edot', ['Assorted Blessings and Prayers', 'Blessings on Lighting and Thunder']], ['edot', ['Assorted Blessings and Prayers', 'Rainbow']], SF('Seeing Ocean'), SF('Blossoming Fruit Tree'), SF_PRAISE, ...SF_SMELL, SF('Shehecheyanu')],
  },
};

function renderMenu() {
  page('תפילות וכלים', `
    <label class="search">${icon('search', 20)}<input id="q" type="search" placeholder="חיפוש: תהילים, ברכת המזון, הפטרה…" aria-label="חיפוש"></label>
    <h2 class="mgh">תפילות וברכות</h2>
    <div class="grid2 mgrid" id="mg">
      ${tile('#p-shacharit', 'sun', 'blue', 'שחרית')}${tile('#p-mincha', 'sunset', 'orange', 'מנחה')}${tile('#p-maariv', 'moon', 'indigo', 'ערבית')}
      ${tile('#s-birkat', 'plate', 'orange', 'ברכת המזון')}${tile('#s-meein', 'leaf', 'green', 'מעין שלוש')}${tile('#s-nefashot', 'drop', 'sky', 'בורא נפשות')}
      ${tile('#s-asher', 'heart', 'pink', 'אשר יצר')}${tile('#s-derech', 'route', 'teal', 'תפילת הדרך')}${tile('#brachot', 'bolt', 'orange', 'ברכות', 'ראייה, שמיעה, ריח, אוכל')}${tile('#s-bedtime', 'bed', 'indigo', 'ק״ש על המיטה')}
      ${tile('#s-levana', 'moonfull', 'purple', 'קידוש לבנה')}${tile('#tzara', 'shield', 'red', 'תפילה לעת צרה')}
      ${tile('#torah', 'scroll', 'blue', 'קריאת התורה')}${tile('#haftara', 'scroll', 'amber', 'הפטרת השבוע')}${tile('#megillot', 'scroll', 'orange', 'מגילות')}${tile('#chatzot', 'moon', 'indigo', 'תיקון חצות')}
      ${tile('#selichot', 'heart', 'red', 'סליחות')}${tile('#s-sheva', 'star', 'pink', 'שבע ברכות')}${tile('#s-brit', 'star', 'blue', 'ברית מילה')}
      ${tile('#s-omer', 'star', 'green', 'ספירת העומר')}${tile('#s-chanukah', 'candles', 'blue', 'נרות חנוכה')}
    </div>
    <h2 class="mgh">חגים, זמנים וכלים</h2>
    <div class="grid2 mgrid" id="mg2">
      ${tile('#moadim', 'calendar', 'green', 'חגים ומועדים', 'פסח, סוכות, חנוכה')}${tile('#zmanim', 'clock', 'sky', 'זמני היום')}${tile('#calendar', 'calendar', 'teal', 'לוח שנה')}${tile('#compass', 'compass', 'indigo', 'מצפן לתפילה')}${tile('#bookmarks', 'bookmark', 'amber', 'הסימניות שלי')}${tile('#meat', 'timer', 'red', 'בשרי-חלבי')}${tile('#prep', 'list', 'amber', 'הכנות לשבת', 'שעון שבת ועוד')}${tile('#minyan', 'pin', 'blue', 'בתי כנסת ומניינים')}${tile('#food', 'leaf', 'green', 'מה מברכים?', 'ברכות על מאכלים')}${tile('#avel', 'candles', 'indigo', 'אבלות וקדיש')}${tile('#maaser', 'heart', 'teal', 'מעשר כספים')}
    </div>
    <button type="button" class="linkbtn arrange" id="arrange">✎ לסדר את הריבועים</button>
    <section class="card sres" id="zr" hidden></section>
    <section class="card sres" id="sr" hidden></section>`, { nav: 'menu' });
  orderMenu();
  let tm = 0;
  $('#q').oninput = (e) => {
    const q = e.target.value.trim();
    document.querySelectorAll('.mgrid .tile').forEach((t) => { t.style.display = !q || t.textContent.includes(q) ? '' : 'none'; });
    document.querySelectorAll('.mgrid').forEach((g) => { const h = g.previousElementSibling; if (h && h.classList.contains('mgh')) h.hidden = !!q && ![...g.children].some((t) => t.style.display !== 'none'); });
    searchTimes(q);
    clearTimeout(tm);
    tm = setTimeout(() => searchSiddur(q), 250);
  };
}

/* ---------------- arranging the menu: hold a tile, then drag the tiles into the order you like ---------------- */
function orderMenu() {
  const g = $('main');
  const grids = [...document.querySelectorAll('.mgrid')];
  if (!grids.length) return;
  const order = Array.isArray(S.menuOrder) ? S.menuOrder : [];
  for (const gr of grids) {
    const tiles = [...gr.querySelectorAll('.tile')];
    const pos = (t) => { const i = order.indexOf(t.getAttribute('href')); return i < 0 ? 1000 + tiles.indexOf(t) : i; };
    tiles.sort((a, b) => pos(a) - pos(b)).forEach((t) => gr.appendChild(t));
  }
  let hold = 0, editing = false, drag = null, moved = false;
  const saveOrder = () => { S.menuOrder = [...g.querySelectorAll('.mgrid .tile')].map((t) => t.getAttribute('href')); save(); };
  const bar = document.createElement('div');
  bar.className = 'mg-bar';
  bar.hidden = true;
  bar.innerHTML = '<span>גררו את הריבועים לסדר שאתם רוצים</span><span><button type="button" class="no" data-reset>לסדר המקורי</button><button type="button" data-done>סיום</button></span>';
  grids[0].previousElementSibling.before(bar);
  const start = () => { editing = true; grids.forEach((x) => x.classList.add('editing')); bar.hidden = false; try { navigator.vibrate && navigator.vibrate(30); } catch (e) { /* no vibration */ } };
  const stop = () => { editing = false; grids.forEach((x) => x.classList.remove('editing')); bar.hidden = true; saveOrder(); };
  bar.onclick = (e) => {
    if (e.target.closest('[data-done]')) { stop(); toast('הסדר נשמר'); }
    if (e.target.closest('[data-reset]')) { S.menuOrder = []; save(); renderMenu(); toast('חזר לסדר המקורי'); }
  };
  g.addEventListener('pointerdown', (e) => {
    const t = e.target.closest('.mgrid .tile');
    if (!t) return;
    moved = false;
    if (!editing) { clearTimeout(hold); hold = setTimeout(start, 500); return; }
    e.preventDefault();
    drag = t; t.classList.add('dragging'); g.setPointerCapture(e.pointerId);
  });
  g.addEventListener('pointermove', (e) => {
    if (!editing) { clearTimeout(hold); return; }
    if (!drag) return;
    moved = true;
    const over = document.elementFromPoint(e.clientX, e.clientY);
    const t = over && over.closest('.mgrid .tile');
    if (!t || t === drag || t.parentNode !== drag.parentNode) return;
    const all = [...drag.parentNode.querySelectorAll('.tile')];
    if (all.indexOf(t) < all.indexOf(drag)) t.before(drag); else t.after(drag);
  });
  const end = () => { clearTimeout(hold); if (drag) { drag.classList.remove('dragging'); drag = null; saveOrder(); } };
  g.addEventListener('pointerup', end);
  g.addEventListener('pointercancel', end);
  // while arranging, a tap does not open the page
  g.addEventListener('click', (e) => { if (!e.target.closest('.mgrid')) return; if (editing || moved) { e.preventDefault(); e.stopPropagation(); } }, true);
  // on phones a long press on a link opens the phone's own menu and cancels the touch: that long press starts arranging too
  g.addEventListener('contextmenu', (e) => { if (!e.target.closest('.mgrid .tile')) return; e.preventDefault(); if (!editing) start(); });
  g.querySelectorAll('.mgrid .tile').forEach((t) => t.setAttribute('draggable', 'false'));
  const arr = $('#arrange');
  if (arr) arr.onclick = () => (editing ? stop() : start());
}

async function renderOther(id) {
  const title = OTHER_TITLES[id];
  if (!title) return renderHome();
  page(title, '<p class="loading">טוען…</p>', { back: '#menu', nav: false, cls: 'reading' });
  // a prayer the chosen nusach lacks falls back to Nusach Sefard
  let key = S.nusach, path = (OTHER_PATHS[S.nusach] || {})[id];
  if (!path) { key = 'sefard'; path = OTHER_PATHS.sefard[id] || []; }
  const sid = await load(key);
  const now = NOW();
  const civil = new HDate(now);
  const ci = cityInfo(S.city);
  const hd = EVENING.has(id) ? (now.getHours() >= 12 ? civil.next() : civil) : nowHDate(S.city, now).hd;
  const ctx = dayCtx(hd, { walled: ci.walled, purim: S.purim, nusach: S.nusach });
  if (id === 'omer' && !ctx.omer) { $('main').innerHTML = '<p class="empty">ספירת העומר מתחילה בליל ט״ז בניסן.</p>'; return; }
  if (MULTI[id]) {
    const parts = MULTI[id][S.nusach] || MULTI[id].sefard;
    let h = '';
    for (const [k, pth] of parts) {
      const src = await load(k);
      const ps = flatten(getPath(src, pth) || []);
      if (!ps.length) continue;
      const enSrc = showEn() ? await load('en_' + k).catch(() => null) : null;
      const pe = showEn() ? fixEnglish(k, pth, ps, enSrc ? flatten(getPath(enSrc, pth) || []) : null) : null;
      h += itemsToHtml(renderSegments(ps, ctx, S, { en: pe }));
    }
    $('main').innerHTML = h;
    return;
  }
  let segs = flatten(getPath(sid, path) || []);
  if (id === 'nasi') {
    // only today's prince (1–12 Nisan); otherwise the whole order
    const d = hd.getMonth() === months.NISAN ? hd.getDate() : 0;
    const heads = segs.map((x, i) => (/^\s*ליום\s/.test(String(x).replace(/<[^>]+>/g, '')) ? i : -1)).filter((i) => i >= 0);
    if (d >= 1 && d <= heads.length) segs = segs.slice(0, 3).concat(segs.slice(heads[d - 1], heads[d] || segs.length));
  }
  if (id === 'biur') {
    const ep = nextErevPesach(), ct = chametzTimes(S.city, ep.greg());
    if (ct) $('main').dataset.pre = `<section class="card ctimes"><h2>ערב פסח ${hebDate(ep).replace(/\s*תש.*$/, '')} · ${esc(placeName())}</h2><div class="crow"><span>סוף זמן אכילת חמץ</span><b>${hhmm(ct.eatMga)} (מג״א) · ${hhmm(ct.eatGra)} (גר״א)</b></div><div class="crow"><span>סוף זמן ביעור חמץ</span><b>${hhmm(ct.burnMga)} (מג״א) · ${hhmm(ct.burnGra)} (גר״א)</b></div></section>`;
  }
  const enSid = showEn() ? await load('en_' + key).catch(() => null) : null;
  const enSegs = enSid ? flatten(getPath(enSid, path) || []) : null;
  const stopAt = segs.findIndex((x) => /^\s*דיני שכחה:?\s*$/.test(strip(x)));
  const pre = $('main').dataset.pre || '';
  delete $('main').dataset.pre;
  $('main').innerHTML = pre + itemsToHtml(renderSegments(segs, ctx, S, { to: stopAt > 0 ? stopAt - 1 : undefined, omer: id === 'omer' ? ctx.omer : 0, en: enSegs && enSegs.length === segs.length ? enSegs : null }));
  if (id === 'omer' && ctx.omer) $('main').insertAdjacentHTML('beforeend', omerButton(ctx.hd, ctx.omer));
  if (id === 'chanukah') markChanukah(ctx.chanukah ? ctx.chanukahDay : 0);
  if (id === 'nasi') await nasiReading(id);
}

// the prince of each day (Numbers 7) as a reading: plain, with cantillation, or beside Ashurit script
const NASI_RANGE = (d) => (d === 1 ? ['7:1', '7:17'] : d <= 12 ? [`7:${18 + 6 * (d - 2)}`, `7:${23 + 6 * (d - 2)}`] : ['7:84', '8:4']);
const HEB_NUM = (t) => { const v = { א: 1, ב: 2, ג: 3, ד: 4, ה: 5, ו: 6, ז: 7, ח: 8, ט: 9, י: 10 }; let n = 0; for (const ch of t.replace(/[^א-ת]/g, '')) n += v[ch] || 0; return n; };
async function nasiReading() {
  const main = $('main');
  const plain = (e) => e.textContent.replace(/[\u0591-\u05C7]/g, '').replace(/\s+/g, ' ').trim();
  const VERSE = /קערת כסף|ויהי ביום כלות|זאת חנכת המזבח|כל הבקר לעלה|ביום .{0,12} נשיא|ויקריבו נשיאי ישראל/;
  let day = 0;
  const done = new Set();
  for (const el of [...main.querySelectorAll('p.tx, p.lbl')]) {
    const t = plain(el);
    const m = t.match(/^ליום (\S{1,3})['׳]? (?:ל?ניסן|בניסן)/);
    if (m) { day = HEB_NUM(m[1]); continue; }
    if (!day || !el.classList.contains('tx') || /^יהי רצון/.test(t) || !VERSE.test(t)) continue;
    if (done.has(day)) { el.remove(); continue; }
    done.add(day);
    const [b, e] = NASI_RANGE(day);
    const box = document.createElement('div');
    box.innerHTML = await modeText('Numbers', b, e);
    el.replaceWith(...box.childNodes);
  }
  if (done.size) { main.insertAdjacentHTML('afterbegin', megSeg()); wireRead(() => route()); }
}

// Selling chametz: what it is, until when, how
function renderMechira() {
  const ep = nextErevPesach();
  const ct = chametzTimes(S.city, ep.greg());
  const day = hebDate(ep).replace(/\s*תש.*$/, '');
  page('מכירת חמץ', `
    <section class="card"><h2>${icon('calendar', 18)} השנה</h2>
      <div class="crow"><span>ערב פסח</span><b>${day} · ${gdate(ep)}</b></div>
      ${ct ? `<div class="crow"><span>סוף זמן ביעור חמץ</span><b>${hhmm(ct.burnMga)} · ${hhmm(ct.burnGra)}</b></div>` : ''}
      <p class="hint">עד אז המכירה כבר צריכה להיות סגורה. הרבנים מבקשים לסדר אותה כמה ימים לפני.</p></section>
    <section class="card"><h2>${icon('book', 18)} מה זה</h2>
      <p>מי שנשאר ברשותו חמץ שלא יבער לפני פסח – אוכל, משקאות, מוצרים עם חמץ – מוכר אותו לגוי דרך הרב, כדי לא לעבור על ״בל ייראה ובל יימצא״. אחרי החג הרב קונה אותו בחזרה.</p></section>
    <section class="card"><h2>${icon('list', 18)} איך מסדרים</h2>
      <ol class="steps">
        <li>ממלאים <b>שטר הרשאה</b> – ייפוי כוח לרב למכור את החמץ שלכם: אצל רב הקהילה, במועצה הדתית או באתר של הרבנות.</li>
        <li>כותבים את הכתובת ואת המקומות שבהם החמץ נמצא (ארון, מחסן, משרד), וגם אם תהיו בפסח במקום אחר.</li>
        <li>אוספים את החמץ שנמכר למקום אחד, סוגרים ומסמנים – ולא פותחים אותו כל הפסח.</li>
        <li>אחרי פסח מחכים כשעה אחרי צאת החג, עד שהרב קונה את החמץ בחזרה, ורק אז משתמשים בו.</li>
      </ol></section>
    <p class="hint">החמץ שנשאר בבית אחרי ארוחת הבוקר של ערב פסח – שורפים או מבטלים, לא מוכרים. לשאלות – לרב הקהילה.</p>`, { back: '#moadim', nav: false });
}

// Chanukah lighting: tonight's candle and how many blessings, and the blessings themselves in a clear box;
// "שהחיינו" stands out on the first night and is greyed on the others
function markChanukah(day) {
  const main = $('main');
  const ps = [...main.querySelectorAll('p.tx')];
  const pl = (e) => e.textContent.replace(/[֑-ׇ]/g, '').replace(/\s+/g, ' ').trim();
  let found = 0;
  for (let i = 0; i < ps.length && found < 3; i++) {
    const t = pl(ps[i]);
    if (/^הנרות הללו/.test(t)) break;
    if (!/^ברוך אתה/.test(t)) continue;
    const els = [ps[i]];
    let all = t;
    if (t.length < 45 && ps[i + 1]) { els.push(ps[i + 1]); all += ' ' + pl(ps[i + 1]); }
    const kind = /להדליק/.test(all) ? 1 : /שעשה נ/.test(all) ? 2 : /שהחי/.test(all) ? 3 : 0;
    if (!kind) continue;
    found++;
    const wrap = document.createElement('div');
    wrap.className = 'brk' + (kind === 3 && day ? (day === 1 ? ' first' : ' off') : '');
    els[0].before(wrap);
    els.forEach((e) => wrap.appendChild(e));
    const lbl = kind === 1 ? 'ברכה ראשונה' : kind === 2 ? 'ברכה שנייה' : (day && day !== 1 ? 'רק בלילה הראשון – הלילה לא מברכים' : 'ברכה שלישית – רק בלילה הראשון');
    wrap.insertAdjacentHTML('afterbegin', `<span class="brk-n">${lbl}</span>`);
    if (els.length > 1) i++;
  }
  const top = day
    ? `<div class="chn-top"><b>הלילה: נר ${gematriya(day)}</b><span>מברכים <b>${day === 1 ? 'שלוש ברכות' : 'שתי ברכות'}</b>${day === 1 ? ' – להדליק, שעשה ניסים ושהחיינו' : ' – להדליק ושעשה ניסים'}</span></div>`
    : '<div class="chn-top"><span>בלילה הראשון מברכים <b>שלוש ברכות</b>, ובשאר הלילות <b>שתיים</b> (בלי שהחיינו)</span></div>';
  main.insertAdjacentHTML('afterbegin', top);
}

/* ---------------- blessings: categories at the top, a card per blessing, search ---------------- */
function renderBrachot() {
  const en = S.lang === 'en';
  const L = (he, e) => (en ? e : he);
  const ctx = dayCtx(nowHDate(S.city, NOW()).hd, { walled: cityInfo(S.city).walled, purim: S.purim, nusach: S.nusach });
  const norm = (x) => x.replace(/<[^>]+>/g, '').replace(/[\u0591-\u05C7]/g, '').toLowerCase();
  const card = (b) => {
    const edot = S.nusach === 'edot' && b.edot;
    const note = edot ? b.edotNote : b.note;
    const c = COL[b.color] || COL.blue;
    const head = `<span class="bico" style="--c:${c[0]};--t:${c[1]}">${icon(b.icon, 22)}</span><span class="bhd"><b>${L(b.he, b.en)}</b><small>${L(note[0], note[1])}</small></span>`;
    const key = norm([b.he, b.en, note[0], note[1], b.text || '', b.tr || ''].join(' ')).replace(/ברוך אתה יהוה אלהינו מלך העולם,?/g, '').replace(/blessed are you, lord our god, king of the universe,?/g, '');
    if (b.link) return `<a class="bcard blink" href="${b.link}" data-k="${esc(key)}"><div class="brow">${head}<span class="bgo">${icon('back', 18)}</span></div></a>`;
    const he = transformHtml(edot ? b.edot : b.text, ctx, S);
    return `<div class="bcard" data-k="${esc(key)}"><div class="brow">${head}</div><p class="tx">${he}</p>${showEn() || en ? enText(b.tr) : ''}</div>`;
  };
  const chips = `<button class="bchip on" data-cat="all" style="--c:${COL.blue[0]}">${L('הכל', 'All')}</button>` + BRACHOT_CATS.map((c) => `<button class="bchip" data-cat="${c.id}" style="--c:${COL[c.color][0]}">${icon(c.icon, 16)}${L(c.he, c.en)}</button>`).join('');
  const secs = BRACHOT_CATS.map((c) => `<section class="bsec" id="bc-${c.id}"><h2 class="bsh" style="--c:${COL[c.color][0]}">${icon(c.icon, 18)}${L(c.he, c.en)}</h2>${BRACHOT.filter((b) => b.cat === c.id).map(card).join('')}</section>`).join('');
  page(L('ברכות', 'Blessings'), `
    <div class="bbar"><label class="search">${icon('search', 20)}<input id="bq" type="search" placeholder="${L('חיפוש: ברק, מלך, שהכל…', 'Search: lightning, king, Shehakol…')}" aria-label="${L('חיפוש ברכה', 'Search a blessing')}"></label><nav class="bchips" aria-label="${L('קטגוריות', 'Categories')}">${chips}</nav></div>
    ${en ? '' : `<a class="row" href="#food" style="--c:#16A34A;--t:#F0FDF4"><span class="ri">${icon('leaf', 18)}</span><span class="rl">מה מברכים על מאכל?</span><span class="rv">במבה, אורז, תמרים…</span></a>`}
    ${secs}<p class="empty bnone" hidden>${L('לא נמצאה ברכה', 'No blessing found')}</p>`, { back: '#menu', nav: 'menu', cls: 'reading brachot' });
  const bar = $('.bbar');
  const top = () => (document.querySelector('.hd') || { offsetHeight: 0 }).offsetHeight;
  bar.style.top = top() + 'px';
  // a category chip shows that category alone, so the page ends where the category ends; "All" shows everything
  const setOn = (id) => document.querySelectorAll('.bchip').forEach((x) => x.classList.toggle('on', x.dataset.cat === id));
  let cat = 'all';
  const show = () => {
    const q = norm($('#bq').value.trim());
    let any = false;
    document.querySelectorAll('.bsec').forEach((sec) => {
      let n = 0;
      const inCat = cat === 'all' || sec.id === 'bc-' + cat;
      sec.querySelectorAll('.bcard').forEach((c) => { const ok = inCat && (!q || c.dataset.k.includes(q)); c.hidden = !ok; if (ok) n++; });
      sec.hidden = !n; if (n) any = true;
    });
    $('.bnone').hidden = any;
  };
  document.querySelectorAll('.bchip').forEach((b) => b.addEventListener('click', () => {
    cat = b.dataset.cat; setOn(cat); show();
    window.scrollTo({ top: 0 });
  }));
  $('#bq').addEventListener('input', () => { if ($('#bq').value.trim() && cat !== 'all') { cat = 'all'; setOn(cat); } show(); });
}

async function renderTzara() {
  page('תפילה לעת צרה', '<p class="loading">טוען…</p>', { back: '#menu', nav: false, cls: 'reading' });
  const [ps, sid] = await Promise.all([loadBook(('Psalms')), load('sefard')]);
  let h = '';
  for (const c of [20, 83, 121, 130, 142]) h += `<h3 class="sh">תהילים ${gematriya(c)}</h3><p class="tx">${refText('Psalms', c + ':1', c + ':' + ps[c - 1].length)}</p>`;
  const ach = sid['Weekday Shacharit']['Torah Reading'].find((s) => /אַחֵֽינוּ כָּל בֵּית יִשְׂרָאֵל/.test(s));
  if (ach) h += `<h3 class="sh">אחינו</h3><p class="tx">${ach}</p>`;
  $('main').innerHTML = h;
}

async function renderChatzot() {
  page('תיקון חצות', '<p class="loading">טוען…</p>', { back: '#menu', nav: false, cls: 'reading' });
  const d = await load('chatzot');
  const ctx = ctxFor(null);
  const T = { 'LeShem Yichud': 'לשם יחוד', 'Tikkun Rachel': 'תיקון רחל', 'Tikkun Leah': 'תיקון לאה' };
  $('main').innerHTML = Object.entries(d).map(([k, v]) => `<h2 class="ph">${T[k] || k}</h2>${itemsToHtml(renderSegments(v, ctx, S))}`).join('');
}

// Selichot with the English under each passage when the translation is switched on
async function selichotHtml(segs, ctx) {
  segs = segs.filter((x) => typeof x === 'string');
  let en = null;
  if (showEn()) {
    await prepareEnglish(load).catch(() => null);
    addPairs(await load('en_selichot').catch(() => null));
    en = segs.map((x) => englishFor(x));
  }
  return itemsToHtml(renderSegments(segs, ctx, S, { en }));
}

async function renderSelichot() {
  page('סליחות', '<p class="loading">טוען…</p>', { back: '#home', nav: false, cls: 'reading' });
  const ctx = ctxFor(null);
  const sel = await load('selichot');
  const HE = {
    'First Day': 'יום ראשון', 'Second Day': 'יום שני', 'Third Day': 'יום שלישי', 'Fourth Day': 'יום רביעי', 'Fifth Day': 'יום חמישי',
    'Sixth Day': 'יום שישי', 'Seventh Day': 'יום שביעי', 'Erev Rosh Hashana': 'ערב ראש השנה', 'Fast of Gedaliah': 'צום גדליה',
    'Second Day of the Ten Days of Penitence': 'יום ב׳ של עשי״ת', 'Third Day of the Ten Days of Penitence': 'יום ג׳ של עשי״ת',
    'Fourth Day of the Ten Days of Penitence': 'יום ד׳ של עשי״ת', 'Fifth Day of the Ten Days of Penitence': 'יום ה׳ של עשי״ת', 'Yom Kippur Eve': 'ערב יום כיפור',
  };
  // the four public fasts: from the URL, or by themselves on the fast day
  const FAST_HE = { Gedaliah: 'צום גדליה', Tevet: 'עשרה בטבת', Esther: 'תענית אסתר', Tamuz: 'שבעה עשר בתמוז' };
  const hashArg = location.hash.includes('-') ? decodeURIComponent(location.hash.slice(location.hash.indexOf('-') + 1)) : '';
  const todayFast = ctx.minorFast ? ['Tevet', 'Esther', 'Tamuz', 'Gedaliah'].find((x) => ctx.descs.some((d) => d.includes(x === 'Tamuz' ? 'Tam' : x))) : null;
  const fastKey = hashArg.startsWith('fast-') ? hashArg.slice(5) : (!hashArg && todayFast ? todayFast : null);
  if (fastKey && FAST_HE[fastKey]) {
    const ref = (FAST_SEL[S.nusach] || FAST_SEL.sefard)[fastKey];
    let segs = [];
    if (ref === 'polin') segs = flatten(sel['Fast of Gedaliah']);
    else if (ref) segs = flatten(getPath(await load(S.nusach), ref) || []);
    $('main').innerHTML = `<h2 class="ph">סליחות ל${FAST_HE[fastKey]}</h2>` + (segs.length ? await selichotHtml(segs, ctx) : '<p class="empty">אין סליחות לצום הזה בנוסח הזה.</p>');
    return;
  }
  const fastList = `<h2 class="ph">תעניות ציבור</h2><div class="list">${Object.keys(FAST_HE).map((k) => `<a href="#selichot-fast-${k}">${FAST_HE[k]}</a>`).join('')}</div>`;
  if (S.nusach === 'edot') {
    if (hashArg !== 'all' && !ctx.selichot) {
      $('main').innerHTML = `<p class="empty">היום לא אומרים סליחות. לפי מנהג עדות המזרח הסליחות של אלול יופיעו לבד במסך הבית מב׳ באלול ועד ערב יום כיפור.</p>
        ${fastList}<h2 class="ph">ימי הרחמים</h2><div class="list"><a href="#selichot-all">סליחות אלול ועשרת ימי תשובה</a></div>`;
      return;
    }
    const em = await load('selichot_edot');
    const intro = '';
    $('main').innerHTML = intro + await selichotHtml(flatten(em), ctx);
    return;
  }
  let key = ctx.selichot ? selichotKey(ctx.hd) : (location.hash.includes('-') ? decodeURIComponent(location.hash.slice(location.hash.indexOf('-') + 1)).replace(/_/g, ' ') : null);
  if (key && !sel[key]) key = null;
  if (!key) {
    $('main').innerHTML = `<p class="empty">היום לא אומרים סליחות. בימים שאומרים – בתעניות ציבור, וממוצאי השבת שלפני ראש השנה ועד ערב יום כיפור – הן יופיעו לבד במסך הבית.</p>
      ${fastList}<h2 class="ph">ימי הרחמים</h2><div class="list">${Object.keys(sel).map((k) => `<a href="#selichot-${k.replace(/ /g, '_')}">${HE[k] || k}</a>`).join('')}</div>`;
    return;
  }
  const node = sel[key];
  const segs = flatten(node);
  $('main').innerHTML = `<h2 class="ph">${HE[key] || key}</h2>` + await selichotHtml(segs, ctx);
}

/* ---------------- tehillim & tanakh ---------------- */
const WEEK = [[1, 29], [30, 50], [51, 72], [73, 89], [90, 106], [107, 119], [120, 150]];
function renderTehillimMenu() {
  const civil = new HDate(NOW());
  const today = learningLine('psalms', civil).replace(/^תְּהִלִּים\s*/, '');
  const w = WEEK[NOW().getDay()];
  let grid = '';
  for (let i = 1; i <= 150; i++) grid += `<a class="num" href="#tehillim-${i}">${gematriya(i)}</a>`;
  page('תהילים', `
    <div class="grid2">${tile('#tehillim-day', 'book', 'green', 'תהילים יומי', 'היום: ' + today)}${tile('#tehillim-week', 'list', 'teal', 'לפי ימי השבוע', `יום ${DOW[NOW().getDay()]}: ${gematriya(w[0])}–${gematriya(w[1])}`)}</div>
    <section class="card"><h2>בחר פרק</h2><div class="nums">${grid}</div></section>`, { back: '#books', nav: 'books' });
}

async function renderTehillim(arg) {
  const ps = await loadBook(('Psalms'));
  let ranges = [];
  let title = 'תהילים';
  if (arg === 'day') {
    const ev = DailyLearning.lookup('psalms', new HDate(NOW()), true);
    const m = ev && ev.getDesc().match(/(\d+)(?::(\d+))?-(\d+)(?::(\d+))?/);
    if (m) {
      const c1 = +m[1], v1 = +(m[2] || 1), c2 = +m[3], v2 = m[4] ? +m[4] : ps[c2 - 1].length;
      ranges = [[c1, v1, c2, v2]];
      title = 'תהילים יומי';
    }
  } else if (arg === 'tikkun') {
    ranges = [16, 32, 41, 42, 59, 77, 90, 105, 137, 150].map((c) => [c, 1, c, ps[c - 1].length]);
    title = 'תיקון הכללי';
  } else if (arg === 'week') {
    const w = WEEK[NOW().getDay()];
    ranges = [[w[0], 1, w[1], ps[w[1] - 1].length]];
    title = 'תהילים – יום ' + DOW[NOW().getDay()];
  } else {
    const c = Math.min(150, Math.max(1, +arg || 1));
    ranges = [[c, 1, c, ps[c - 1].length]];
    title = 'תהילים ' + gematriya(c);
  }
  let h = '';
  for (const [c1, v1, c2, v2] of ranges) {
    for (let c = c1; c <= c2; c++) {
      h += `<h3 class="sh">פרק ${gematriya(c)}</h3><p class="tx">${refText('Psalms', c + ':' + (c === c1 ? v1 : 1), c + ':' + (c === c2 ? v2 : ps[c - 1].length))}</p>`;
    }
  }
  const one = /^\d+$/.test(arg) ? +arg : null;
  const pager = one ? `<div class="pager">${one > 1 ? `<a href="#tehillim-${one - 1}">→ פרק ${gematriya(one - 1)}</a>` : '<span></span>'}${one < 150 ? `<a href="#tehillim-${one + 1}">פרק ${gematriya(one + 1)} ←</a>` : ''}</div>` : '';
  page(title, h + pager + (arg === 'day' && S.learning.includes('psalms') ? learnBtn('psalms') : ''), { back: arg === 'tikkun' || arg === 'day' ? '#learn' : '#tehillim', nav: false, cls: 'reading' });
}

/* ---------------- the five megillot: plain, with cantillation, or cantillation beside the scroll's script ---------------- */
const MEGILLOT = ['Esther', 'Ruth', 'Lamentations', 'Ecclesiastes', 'Song_of_Songs'];
const MEG_MODES = [['regular', 'רגיל'], ['taamim', 'עם טעמים'], ['tikkun', 'טעמים מול כתב אשורית']];
const megKey = (b) => b.replace(/ /g, '_');
const wireMeg = (rerender) => document.querySelectorAll('.seg button[data-mode]').forEach((bt) => { bt.onclick = () => { S.megMode = bt.dataset.mode; save(); rerender(); }; });
function megSeg() {
  const mode = S.megMode || 'regular';
  return `<div class="seg" role="group" aria-label="תצוגה">${MEG_MODES.map(([k, l]) => `<button data-mode="${k}" class="${k === mode ? 'on' : ''}">${l}</button>`).join('')}</div>${mode === 'tikkun' ? '<p class="hint">מימין: עם ניקוד וטעמים. משמאל: בכתב אשורית, כמו במגילה.</p>' : ''}`;
}
// every reading (megillot, haftara, Tanakh, the Torah reading in the prayers): plain, with cantillation, or cantillation beside Ashurit script
const HAS_TAAM = (b) => megKey(b) !== 'Psalms';
async function modeText(book, b, e, mode = S.megMode || 'regular') {
  const tk = 'taamim_' + megKey(book);
  await loadBook(book);
  if (mode !== 'regular' && HAS_TAAM(book)) { try { await load(tk); } catch (err) { /* plain text instead */ } }
  const ta = mode !== 'regular' && HAS_TAAM(book) ? window.D[tk] : null;
  if (mode === 'tikkun' && ta) {
    return verseList(book, b, e).map(([c, v]) => {
      const verse = (ta[c - 1] || [])[v - 1] || '';
      const stam = verse.replace(/\u05BE/g, ' ').replace(/[\u05C0\u05C3]/g, '').replace(ALL_MARKS, '').replace(/&thinsp;/g, '').replace(/\s+/g, ' ');
      return `<div class="tk"><p class="tx taam"><sup>${gematriya(v)}</sup>${verse}</p><p class="tx stam">${stam}</p></div>`;
    }).join('');
  }
  return `<p class="tx${ta ? ' taam' : ''}">${refText(book, b, e, ta ? tk : undefined)}</p>`;
}
// the three-way switch above a reading; after a change the page is drawn again at the same place
function wireRead(rerender) {
  document.querySelectorAll('.seg button[data-mode]').forEach((bt) => {
    bt.onclick = async () => { const y = window.scrollY; S.megMode = bt.dataset.mode; save(); await rerender(); window.scrollTo(0, y); };
  });
}
async function megText(book) {
  const mode = S.megMode || 'regular';
  const t = await loadBook(book);
  const tk = 'taamim_' + megKey(book);
  if (mode !== 'regular') { try { await load(tk); } catch (e) { /* plain text instead */ } }
  const ta = window.D[tk];
  return t.map((ch, i) => {
    const c = i + 1;
    let body;
    if (mode === 'tikkun' && ta) {
      body = ch.map((_, v) => {
        const verse = (ta[i] || [])[v] || '';
        const stam = verse.replace(/\u05BE/g, ' ').replace(/[\u05C0\u05C3]/g, '').replace(ALL_MARKS, '').replace(/\s+/g, ' ');
        return `<div class="tk"><p class="tx taam"><sup>${gematriya(v + 1)}</sup>${verse}</p><p class="tx stam">${stam}</p></div>`;
      }).join('');
    } else body = `<p class="tx${mode === 'taamim' && ta ? ' taam' : ''}">${refText(book, c + ':1', c + ':' + ch.length, mode === 'taamim' && ta ? tk : undefined)}</p>`;
    return `<h3 class="sh">פרק ${gematriya(c)}</h3>${body}`;
  }).join('');
}
async function renderBook(book) {
  page(HEB_BOOK[book] || book, '<p class="loading">טוען…</p>', { back: '#megillot', nav: false, cls: 'reading' });
  if (MEGILLOT.includes(megKey(book))) { const y = window.scrollY; $('main').innerHTML = megSeg() + await megText(book); wireMeg(() => renderBook(book)); if (y) window.scrollTo(0, y); return; }
  const t = await loadBook((book));
  $('main').innerHTML = t.map((ch, i) => `<h3 class="sh">פרק ${gematriya(i + 1)}</h3><p class="tx">${refText(book, (i + 1) + ':1', (i + 1) + ':' + ch.length)}</p>`).join('');
}

async function renderMegilla() {
  page('מגילת אסתר', '<p class="loading">טוען…</p>', { back: '#home', nav: false, cls: 'reading' });
  const [sid, t] = await Promise.all([load('sefard'), loadBook(('Esther'))]);
  const ctx = ctxFor(null);
  const blessings = sid.Purim['Megillah Reading'];
  const before = itemsToHtml(renderSegments(blessings, ctx, S, { to: 5 }));
  const after = itemsToHtml(renderSegments(blessings, ctx, S, { from: 7 }));
  void t;
  const text = await megText('Esther');
  $('main').innerHTML = `${megSeg()}<h2 class="ph">ברכות לפני הקריאה</h2>${before}<h2 class="ph">המגילה</h2>${text}<h2 class="ph">אחרי הקריאה</h2>${after}`;
  wireMeg(() => renderMegilla());
}

function renderMegillot() {
  page('מגילות', `<div class="grid2">
    ${tile('#megilla-Esther', 'scroll', 'amber', 'מגילת אסתר', 'פורים')}${tile('#read-Lamentations', 'scroll', 'red', 'איכה', 'תשעה באב')}
    ${tile('#read-Ruth', 'scroll', 'green', 'רות', 'שבועות')}${tile('#read-Song_of_Songs', 'scroll', 'pink', 'שיר השירים', 'פסח')}
    ${tile('#read-Ecclesiastes', 'scroll', 'teal', 'קהלת', 'סוכות')}</div>`, { back: '#menu', nav: 'menu' });
}

async function renderHaftara() {
  page('הפטרת השבוע', '<p class="loading">טוען…</p>', { back: '#menu', nav: false, cls: 'reading' });
  let d = new HDate(NOW());
  while (d.getDay() !== 6) d = d.next();
  const ley = getLeyningOnDate(d, isIsrael());
  if (!ley || !ley.haft) { $('main').innerHTML = '<p class="empty">לא נמצאה הפטרה לשבת הקרובה.</p>'; return; }
  const parts = Array.isArray(ley.haft) ? ley.haft : [ley.haft];
  await Promise.all(parts.map((p) => loadBook((p.k))));
  const name = ley.name && ley.name.he ? ley.name.he : '';
  const texts = await Promise.all(parts.map((p) => modeText(p.k, p.b, p.e)));
  $('main').innerHTML = `${megSeg()}<div class="banner">שבת ${hebDate(d)} · ${esc(name)}</div>` +
    parts.map((p, i) => `<h3 class="sh">${HEB_BOOK[p.k] || p.k}</h3>${texts[i]}`).join('');
  wireRead(() => renderHaftara());
}


/* ---------------- Torah reading & Tanakh ---------------- */
const TANAKH = [
  ['תורה', ['Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy']],
  ['נביאים', ['Joshua', 'Judges', 'I Samuel', 'II Samuel', 'I Kings', 'II Kings', 'Isaiah', 'Jeremiah', 'Ezekiel', 'Hosea', 'Joel', 'Amos', 'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi']],
  ['כתובים', ['Psalms', 'Proverbs', 'Job', 'Song of Songs', 'Ruth', 'Lamentations', 'Ecclesiastes', 'Esther', 'Daniel', 'Ezra', 'Nehemiah', 'I Chronicles', 'II Chronicles']],
];
const bookName = (b) => (S.lang === 'en' ? b : (HEB_BOOK[b] || b).replace(/^מגילת /, ''));
const slug = (x) => x.replace(/ /g, '_');

function nextShabbat() {
  let d = new HDate(NOW());
  while (d.getDay() !== 6) d = d.next();
  return d;
}

function renderTorahMenu() {
  const shab = nextShabbat();
  const ley = getLeyningOnDate(shab, isIsrael());
  const cur = ley && ley.parsha ? ley.parsha.join('-') : null;
  const todayHd = nowHDate(S.city, NOW()).hd;
  const today = getLeyningOnDate(todayHd, isIsrael());
  // the weekday reading is part of the weekly parasha (and appears in Shacharit), so show it only when it is a different reading (Rosh Chodesh, fast, festival)
  const todayName = today && today.name && today.name.he;
  const todayTile = today && (today.weekday || today.fullkriyah) && todayHd.getDay() !== 6 && todayName && !(ley && ley.name && ley.name.he === todayName)
    ? tile('#torah-today', 'scroll', 'orange', 'הקריאה של היום', esc(todayName)) : '';
  const list = parshiot.map((p) => {
    let he = p;
    try { he = getLeyningForParsha(p).name[S.lang === 'en' ? 'en' : 'he']; } catch (e) { /* keep */ }
    return `<a class="pname" href="#parasha-${slug(p)}">${esc(he)}</a>`;
  }).join('');
  page('קריאת התורה', `<div class="grid2">
      ${cur ? tile('#parasha-' + slug(cur), 'book', 'blue', 'פרשת השבוע', esc(ley.name.he)) : ''}${todayTile}</div>
    <section class="card"><h2>כל הפרשות</h2><div class="pnames">${list}</div></section>`, { back: '#menu', nav: 'menu' });
}

async function renderParasha(name) {
  page('קריאת התורה', '<p class="loading">טוען…</p>', { back: '#torah', nav: false, cls: 'reading' });
  let ley;
  try { ley = name === 'today' ? getLeyningOnDate(nowHDate(S.city, NOW()).hd, isIsrael()) : getLeyningForParsha(name); } catch (e) { ley = null; }
  if (!ley) { $('main').innerHTML = '<p class="empty">לא נמצאה קריאה.</p>'; return; }
  const shabbat = name !== 'today';
  const mode = S.torahMode || 'regular';
  const modes = [['regular', 'רגיל'], ['shnayim', 'שניים מקרא ואחד תרגום'], ['tikkun', 'טעמים מול ספר תורה']];
  let h = `<div class="banner">${esc(ley.name && ley.name.he ? (shabbat ? 'פרשת ' : '') + ley.name.he : '')}</div>
    <div class="seg" role="group" aria-label="תצוגה">${modes.map(([k, l]) => `<button data-mode="${k}" class="${k === mode ? 'on' : ''}">${l}</button>`).join('')}</div>
    ${mode !== 'tikkun' ? `<label class="tgl"><input type="checkbox" id="taamT" ${S.taamim ? 'checked' : ''}> להציג טעמי המקרא</label>` : ''}`;
  if (mode === 'tikkun') h += '<p class="hint">מימין: עם ניקוד וטעמים. משמאל: בכתב סת״ם, כמו בספר התורה.</p>';
  h += await readingHtml(name === 'today' ? ley : { ...ley, weekday: null }, shabbat, mode);
  const haft = shabbat ? (S.nusach === 'edot' && ley.seph ? ley.seph : ley.haft) : null;
  if (haft) {
    const parts = Array.isArray(haft) ? haft : [haft];
    await Promise.all(parts.map((p) => loadBook((p.k))));
    h += '<h2 class="ph">הפטרה</h2>' + parts.map((p) => `<h3 class="sh">${HEB_BOOK[p.k] || p.k}</h3><p class="tx">${refText(p.k, p.b, p.e)}</p>`).join('');
  }
  $('main').innerHTML = h;
  document.querySelectorAll('.seg button').forEach((bt) => { bt.onclick = () => { S.torahMode = bt.dataset.mode; save(); renderParasha(name); }; });
  const tt = $('#taamT'); if (tt) tt.onchange = () => { S.taamim = tt.checked; save(); renderParasha(name); };
}

function renderTanakh() {
  page('תנ״ך', TANAKH.map(([title, books]) => `<section class="card"><h2>${title}</h2><div class="pnames">${books.map((b) => `<a class="pname" href="#tn-${slug(b)}">${bookName(b)}</a>`).join('')}</div></section>`).join(''), { back: '#books', nav: 'books' });
}

async function renderTanakhBook(book) {
  page(bookName(book), '<p class="loading">טוען…</p>', { back: '#tanakh', nav: false });
  const t = await loadBook((book));
  $('main').innerHTML = `<section class="card"><h2>בחר פרק</h2><div class="nums">${t.map((_, i) => `<a class="num" href="#tc-${slug(book)}.${i + 1}">${gematriya(i + 1)}</a>`).join('')}</div></section>`;
}

async function renderTanakhChapter(arg) {
  const k = arg.lastIndexOf('.');
  const book = arg.slice(0, k), c = +arg.slice(k + 1) || 1;
  page(bookName(book) + ' ' + (S.lang === 'en' ? c : gematriya(c)), '<p class="loading">טוען…</p>', { back: '#tn-' + slug(book), nav: false, cls: 'reading' });
  window.scrollTo(0, 0);
  const t = await loadBook((book));
  const ch = t[c - 1] || [];
  const pager = `<div class="pager">${c > 1 ? `<a href="#tc-${slug(book)}.${c - 1}">→ פרק ${gematriya(c - 1)}</a>` : '<span></span>'}${c < t.length ? `<a href="#tc-${slug(book)}.${c + 1}">פרק ${gematriya(c + 1)} ←</a>` : ''}</div>`;
  $('main').innerHTML = (HAS_TAAM(book) ? megSeg() : '') + await modeText(book, c + ':1', c + ':' + ch.length) + pager;
  wireRead(() => renderTanakhChapter(arg));
}


/* ---------------- Kitzur Shulchan Arukh ---------------- */
async function renderKitzurIndex() {
  page('קיצור שולחן ערוך', '<p class="loading">טוען…</p>', { back: '#books', nav: 'books' });
  const t = await load('kitzur');
  const bare = (x) => strip(x).replace(/[֑-ׇ]/g, '');
  const rows = t.map((sim, i) => {
    const first = bare(sim[0] || '').split(/\s+/).slice(0, 7).join(' ');
    return `<a class="krow" href="#ks-${i + 1}" data-i="${i}"><b>סימן ${gematriya(i + 1)}</b><span>${esc(first)}…</span></a>`;
  }).join('');
  const today = learningLine('kitzurshulchanaruch', new HDate(NOW())).replace(/^.*?\s(?=[א-ת])/, '');
  $('main').innerHTML = `${tile('#l-kitzurshulchanaruch', 'book', 'purple', 'הלימוד של היום', esc(today))}
    <label class="search">${icon('search', 20)}<input id="kq" type="search" placeholder="חיפוש בכל הספר: ציצית, ברכות…" aria-label="חיפוש"></label>
    <section class="card klist" id="kl">${rows}</section>`;
  const plain = t.map((sim) => bare(sim.join(' ')));
  $('#kq').oninput = (e) => {
    const q = e.target.value.trim().replace(/[֑-ׇ]/g, '');
    document.querySelectorAll('#kl .krow').forEach((r) => { r.style.display = !q || plain[+r.dataset.i].includes(q) ? '' : 'none'; });
  };
}

async function renderKitzurSiman(n) {
  const t = await load('kitzur');
  const i = Math.min(t.length, Math.max(1, +n || 1));
  page('קיצור שו״ע · סימן ' + gematriya(i), '', { back: '#kitzur', nav: false, cls: 'reading' });
  const sim = t[i - 1] || [];
  const ek = showEn() ? await load('en_kitzur').catch(() => null) : null;
  const pager = `<div class="pager">${i > 1 ? `<a href="#ks-${i - 1}">→ סימן ${gematriya(i - 1)}</a>` : '<span></span>'}${i < t.length ? `<a href="#ks-${i + 1}">סימן ${gematriya(i + 1)} ←</a>` : ''}</div>`;
  $('main').innerHTML = sim.map((x, k) => `<p class="tx"><sup>${gematriya(k + 1)}</sup>${x}</p>` + (ek ? enText(((ek[i - 1] || [])[k]) || '') : '')).join('') + pager;
  window.scrollTo(0, 0);
}

/* ---------------- learning ---------------- */
const LEARN = [
  ['dirshudafhalacha', 'משנה ברורה יומי (דרשו)'], ['psalms', 'תהילים יומי'], ['dafyomi', 'דף יומי'], ['dirshuamudyomi', 'עמוד יומי (דרשו)'],
  ['mishnayomi', 'משנה יומית'], ['rambam1', 'רמב״ם – פרק ליום'], ['rambam3', 'רמב״ם – 3 פרקים'], ['kitzurshulchanaruch', 'קיצור שולחן ערוך'],
  ['arukhhashulchanyomi', 'ערוך השולחן'], ['chofetzchaim', 'חפץ חיים'], ['shemirathalashon', 'שמירת הלשון'], ['nachyomi', 'נ״ך יומי'], ['tanyayomi', 'תניא יומי'],
];

async function renderLearn() {
  const hd = new HDate(NOW());
  const rows = S.learning.map((k) => {
    const name = (LEARN.find((x) => x[0] === k) || [k, k])[1];
    const v = learningLine(k, hd).replace(/^[^:]*:\s+/, '').replace(/^קיצור שולחן ערוך\s+/, 'סימן ');
    const href = k === 'dirshudafhalacha' ? '#mb' : k === 'psalms' ? '#tehillim-day' : '#l-' + k;
    return `<div class="lrow"><a href="${href}" class="row" style="--c:#A855F7;--t:#FAF5FF"><span class="ri">${icon('book', 18)}</span><span class="rl">${name}</span><span class="rv">${esc(v)}</span></a><button type="button" class="lchk${learned(k) ? ' on' : ''}" data-learn="${k}" aria-label="למדתי">✓</button></div>`;
  });
  // the last four weeks, one square a day
  const days = Array.from({ length: 28 }, (_, i) => { const d = NOW(); d.setDate(d.getDate() - 27 + i); return d; });
  const prog = S.learning.map((k) => {
    const name = (LEARN.find((x) => x[0] === k) || [k, k])[1];
    const set = new Set(learnedAll()[k] || []);
    const done = days.filter((d) => set.has(dayKey(d))).length;
    return `<div class="prog"><div class="prog-h"><b>${name}</b><small>${done} מתוך 28 ימים${streak(k) > 1 ? ` · רצף ${streak(k)}` : ''}</small></div><div class="prog-d">${days.map((d) => `<i class="${set.has(dayKey(d)) ? 'on' : ''}${d.getDay() === 6 ? ' sat' : ''}" title="${d.toLocaleDateString('he-IL')}"></i>`).join('')}</div></div>`;
  }).join('');
  page('לימוד יומי', `<section class="card"><h2>היום · ${hebDate(hd)}</h2>${rows.join('') || '<p class="empty">לא נבחר לימוד. בחר בהגדרות.</p>'}</section>
    ${prog ? `<section class="card"><h2>ההתקדמות שלי · 4 שבועות</h2>${prog}</section>` : ''}
    <section class="card"><a class="row" href="#tehillim-tikkun" style="--c:#16A34A;--t:#F0FDF4"><span class="ri">${icon('book', 18)}</span><span class="rl">תיקון הכללי</span><span class="rv">עשרה מזמורי תהילים</span></a></section>
    <p class="hint">את מסלולי הלימוד בוחרים בהגדרות. כל לימוד נפתח עם הטקסט המלא.</p>`, { nav: 'learn' });
}

const num = (x) => String(x).split(/[.:]/).map(Number);
const segs = (arr) => (arr || []).filter((x) => typeof x === 'string' && x.trim()).map((x) => `<p class="tx">${x}</p>`).join('');
function rangeParse(str) {
  // "9.1-9.2" | "4-6" | "28:1" -> [[a,b],[c,d]]
  const [a, b] = String(str).split('-');
  const A = num(a);
  let B = b && !/end|סוף/.test(b) ? num(b) : (b ? [A[0], 9999] : A);
  if (B.length === 1 && A.length === 2) B = [A[0], B[0]];
  return [A, B];
}

async function renderLearnItem(k) {
  setTimeout(() => { if (location.hash === '#l-' + k && $('main') && !$('main [data-learn]')) $('main').insertAdjacentHTML('beforeend', learnBtn(k)); }, 1500);
  const name = (LEARN.find((x) => x[0] === k) || [k, k])[1];
  page(name, '<p class="loading">טוען…</p>', { back: '#learn', nav: false, cls: 'reading' });
  const hd = new HDate(NOW());
  let ev;
  try { ev = DailyLearning.lookup(k, hd, true); } catch (e) { ev = null; }
  if (!ev) { $('main').innerHTML = '<p class="empty">אין לימוד היום במסלול הזה.</p>'; return; }
  const idx = await load('learn_index');
  let h = `<div class="banner">${esc(learnName(k, ev))}</div>`;
  const desc = ev.getDesc();
  try {
    if (k === 'dafyomi' || k === 'dirshuamudyomi') {
      const nm = k === 'dafyomi' ? ev.daf.name : ev.amud.name;
      const key = idx.bavli[nm];
      if (!key) throw new Error('missing');
      const t = await load(key);
      if (key.startsWith('mishnah_')) {
        h += t.map((ch, i) => `<h3 class="sh">פרק ${gematriya(i + 1)}</h3>${segs(ch)}`).join('');
      } else {
        const sides = k === 'dafyomi' ? [[ev.daf.blatt, 'a'], [ev.daf.blatt, 'b']] : [[ev.amud.amud, ev.amud.side]];
        for (const [d, sd] of sides) {
          const i = 2 * d - 2 + (sd === 'b' ? 1 : 0);
          h += `<h3 class="sh">דף ${gematriya(d)} עמוד ${sd === 'a' ? 'א' : 'ב'}</h3>${segs(t[i])}`;
        }
      }
    } else if (k === 'mishnayomi') {
      for (const m of ev.mishnaYomi) {
        const t = await load(idx.mishnah[m.k]);
        const [c, v] = num(m.v);
        h += `<h3 class="sh">פרק ${gematriya(c)} משנה ${gematriya(v)}</h3><p class="tx">${(t[c - 1] || [])[v - 1] || ''}</p>`;
      }
    } else if (k === 'rambam1' || k === 'rambam3') {
      const list = k === 'rambam1' ? [ev.reading] : ev.readings;
      for (const r of list) {
        const t = await load(idx.rambam[r.name]);
        const [[a], [b]] = rangeParse(r.perek);
        for (let p = a; p <= b; p++) h += `<h3 class="sh">פרק ${gematriya(p)}</h3>${(t[p - 1] || []).map((x, i) => `<p class="tx"><sup>${gematriya(i + 1)}</sup>${x}</p>`).join('')}`;
      }
    } else if (k === 'kitzurshulchanaruch' || k === 'arukhhashulchanyomi') {
      if (k === 'arukhhashulchanyomi' && ev.reading.k !== 'Orach Chaim') throw new Error('missing');
      const t = await load(k === 'kitzurshulchanaruch' ? 'kitzur' : 'arukh_oc');
      const [[s1, f1], [s2, f2]] = rangeParse(k === 'kitzurshulchanaruch' ? ev.reading.b + '-' + (ev.reading.e || ev.reading.b) : ev.reading.v);
      for (let si = s1; si <= s2; si++) {
        const sim = t[si - 1] || [];
        const a = si === s1 ? f1 || 1 : 1, b = si === s2 ? f2 || sim.length : sim.length;
        h += `<h3 class="sh">סימן ${gematriya(si)}</h3>`;
        for (let f = a; f <= b; f++) if (sim[f - 1]) h += `<p class="tx"><sup>${gematriya(f)}</sup>${sim[f - 1]}</p>`;
      }
    } else if (k === 'chofetzchaim' || k === 'shemirathalashon') {
      const memo = ev.memo || desc;
      let t = await load(k === 'chofetzchaim' ? 'chafetz' : 'shemirat');
      let section = null, label = '';
      if (k === 'shemirathalashon') {
        const bk = /Book II/.test(memo) ? 'Book II' : 'Book I';
        const sub = Object.keys(t[bk]).filter((x) => x && memo.includes(x)).sort((x, y) => y.length - x.length)[0] || '';
        section = t[bk][sub]; label = sub;
      } else {
        const key = Object.keys(t).filter((x) => memo.startsWith(x)).sort((x, y) => y.length - x.length)[0] ||
          Object.keys(t).find((x) => memo.startsWith(x.split(' ')[0]));
        section = t[key];
        if (section && !Array.isArray(section)) {
          const sub = Object.keys(section).filter((x) => x && memo.includes(x)).sort((x, y) => y.length - x.length)[0];
          section = sub ? section[sub] : Object.values(section).map((v) => (Array.isArray(v) ? v : v[''] || Object.values(v).flat()));
        }
      }
      const m = memo.match(/([\d.]+)(?:-([\d.]+))?(?:\s|$)/);
      if (!section || !m) throw new Error('missing');
      const [b, e] = [num(m[1]), num(m[2] || m[1])];
      if (Array.isArray(section) && Array.isArray(section[0])) {
        for (let c = b[0]; c <= e[0]; c++) {
          const ch = section[c - 1] || [];
          const from = c === b[0] ? b[1] || 1 : 1, to = c === e[0] ? e[1] || ch.length : ch.length;
          h += `<h3 class="sh">פרק ${gematriya(c)}</h3>`;
          for (let v = from; v <= to; v++) if (ch[v - 1]) h += `<p class="tx"><sup>${gematriya(v)}</sup>${ch[v - 1]}</p>`;
        }
      } else if (Array.isArray(section)) {
        for (let v = b[0]; v <= e[0]; v++) if (section[v - 1]) h += `<p class="tx">${section[v - 1]}</p>`;
      }
    } else if (k === 'tanyayomi') {
      const t = await load('tanya');
      const key = Object.keys(t).find((x) => x.includes(ev.reading.book));
      let sec = t[key];
      if (!Array.isArray(sec)) sec = sec[''] || Object.values(sec).find(Array.isArray);
      const ch = Array.isArray(sec[0]) ? sec[ev.reading.chap - 1] : sec;
      h += `<h3 class="sh">פרק ${gematriya(ev.reading.chap)}</h3>${segs(ch)}`;
    } else if (k === 'nachyomi') {
      await loadBook((ev.k));
      const t = window.D[bookKey(ev.k)];
      h += `<h3 class="sh">${HEB_BOOK[ev.k] || ev.k} ${gematriya(ev.v)}</h3><p class="tx">${refText(ev.k, ev.v + ':1', ev.v + ':' + t[ev.v - 1].length)}</p>`;
    } else throw new Error('missing');
  } catch (e) {
    h += '<p class="empty">הטקסט של הלימוד הזה עדיין לא זמין באפליקציה.</p>';
  }
  $('main').innerHTML = h;
}

async function renderMB() {
  page('משנה ברורה יומי', '<p class="loading">טוען…</p>', { back: '#learn', nav: false, cls: 'reading' });
  const ev = DailyLearning.lookup('dirshudafhalacha', new HDate(NOW()), true);
  if (!ev || !ev.reading) { $('main').innerHTML = '<p class="empty">אין לימוד היום.</p>'; return; }
  const [s1, f1] = ev.reading.b.split(':').map(Number);
  const [s2, f2] = (ev.reading.e || ev.reading.b).split(':').map(Number);
  let h = `<div class="banner">${esc(learnName('dirshudafhalacha', ev))}</div>`;
  for (let s = s1; s <= s2; s++) {
    const chunk = await load('mb_' + Math.floor((s - 1) / 25));
    const sim = chunk[s] || [];
    const a = s === s1 ? f1 : 1, b = s === s2 ? f2 : sim.length;
    h += `<h2 class="ph">סימן ${gematriya(s)}</h2>`;
    for (let f = a; f <= b; f++) {
      const e = sim[f - 1];
      if (!e) continue;
      h += `<h3 class="sh">שולחן ערוך · סעיף ${gematriya(f)}</h3><p class="tx sa">${e.s.replace(/<i [^>]*><\/i>/g, '')}</p>`;
      if (e.m.length) h += `<div class="mbx"><p class="lbl">משנה ברורה</p>${e.m.map((c) => `<p class="mbc">${c}</p>`).join('')}</div>`;
    }
  }
  $('main').innerHTML = h + (S.learning.includes('dirshudafhalacha') ? learnBtn('dirshudafhalacha') : '');
}

/* ---------------- books (full texts) ---------------- */
function renderBooks() {
  page('ספרים', `
    <div class="grid2">
      ${tile('#tanakh', 'book', 'indigo', 'תנ״ך', 'תורה, נביאים וכתובים')}
      ${tile('#tehillim', 'book', 'green', 'תהילים', 'לפי פרקים, יום וחודש')}
      ${tile('#mbi', 'scroll', 'purple', 'משנה ברורה', 'שולחן ערוך אורח חיים')}
      ${tile('#kitzur', 'book', 'teal', 'קיצור שולחן ערוך', 'לפי סימנים')}
      ${tile('#mishna', 'book', 'blue', 'משנה', 'שישה סדרים, ופרקי אבות')}
      ${tile('#gemara', 'scroll', 'orange', 'גמרא', 'תלמוד בבלי, לפי דף')}
      ${tile('#rambam', 'book', 'sky', 'רמב״ם', 'משנה תורה')}
      ${tile('#sa', 'scroll', 'purple', 'שולחן ערוך', 'ארבעה חלקים')}
      ${tile('#chinuch', 'book', 'green', 'ספר החינוך', 'תרי״ג מצוות')}
      ${tile('#bih', 'scroll', 'amber', 'בן איש חי', 'הלכות לפי פרשות השבוע')}
      ${tile('#msy', 'heart', 'pink', 'מסילת ישרים', 'לרמח״ל')}
      ${tile('#otz', 'heart', 'red', 'אורחות צדיקים', 'שערי המידות')}
      ${tile('#bookmarks', 'bookmark', 'amber', 'הסימניות שלי', 'מקומות ששמרת')}
    </div>
    <p class="hint">הספרים המלאים. הלימוד היומי נמצא בלשונית ״לימוד״.</p>`, { nav: 'books' });
}
const MB_SIMANIM = 697;
function renderMBIndex() {
  let groups = '';
  for (let a = 1; a <= MB_SIMANIM; a += 50) {
    const b = Math.min(a + 49, MB_SIMANIM);
    let g = '';
    for (let i = a; i <= b; i++) g += `<a class="num" href="#mbs-${i}">${gematriya(i)}</a>`;
    groups += `<section class="card"><h2>סימנים ${gematriya(a)}–${gematriya(b)}</h2><div class="nums">${g}</div></section>`;
  }
  page('משנה ברורה', groups, { back: '#books', nav: 'books' });
}
async function renderMBSiman(n) {
  const s = Math.max(1, Math.min(MB_SIMANIM, +n || 1));
  page('משנה ברורה · סימן ' + gematriya(s), '<p class="loading">טוען…</p>', { back: '#mbi', nav: false, cls: 'reading' });
  const chunk = await load('mb_' + Math.floor((s - 1) / 25));
  const sim = chunk[s] || [];
  let h = '';
  sim.forEach((e, i) => {
    if (!e) return;
    h += `<h3 class="sh">שולחן ערוך · סעיף ${gematriya(i + 1)}</h3><p class="tx sa">${e.s.replace(/<i [^>]*><\/i>/g, '')}</p>`;
    if (e.m.length) h += `<div class="mbx"><p class="lbl">משנה ברורה</p>${e.m.map((c) => `<p class="mbc">${c}</p>`).join('')}</div>`;
  });
  const pager = `<div class="pager">${s > 1 ? `<a href="#mbs-${s - 1}">→ סימן ${gematriya(s - 1)}</a>` : '<span></span>'}${s < MB_SIMANIM ? `<a href="#mbs-${s + 1}">סימן ${gematriya(s + 1)} ←</a>` : ''}</div>`;
  $('main').innerHTML = (h || '<p class="empty">אין טקסט לסימן הזה.</p>') + pager;
  window.scrollTo(0, 0);
}

/* ---------------- library: Mishnah, Gemara, Rambam, Shulchan Arukh, Sefer HaChinukh, Mesilat Yesharim, Orchot Tzadikim ---------------- */
const SEDARIM = [
  ['זרעים', [['Berakhot', 'ברכות'], ['Peah', 'פאה'], ['Demai', 'דמאי'], ['Kilayim', 'כלאים'], ['Sheviit', 'שביעית'], ['Terumot', 'תרומות'], ['Maasrot', 'מעשרות'], ['Maaser_Sheni', 'מעשר שני'], ['Challah', 'חלה'], ['Orlah', 'ערלה'], ['Bikkurim', 'ביכורים']]],
  ['מועד', [['Shabbat', 'שבת'], ['Eruvin', 'עירובין'], ['Pesachim', 'פסחים'], ['Shekalim', 'שקלים'], ['Yoma', 'יומא'], ['Sukkah', 'סוכה'], ['Beitzah', 'ביצה'], ['Rosh_Hashanah', 'ראש השנה'], ['Taanit', 'תענית'], ['Megillah', 'מגילה'], ['Moed_Katan', 'מועד קטן'], ['Chagigah', 'חגיגה']]],
  ['נשים', [['Yevamot', 'יבמות'], ['Ketubot', 'כתובות'], ['Nedarim', 'נדרים'], ['Nazir', 'נזיר'], ['Sotah', 'סוטה'], ['Gittin', 'גיטין'], ['Kiddushin', 'קידושין']]],
  ['נזיקין', [['Bava_Kamma', 'בבא קמא'], ['Bava_Metzia', 'בבא מציעא'], ['Bava_Batra', 'בבא בתרא'], ['Sanhedrin', 'סנהדרין'], ['Makkot', 'מכות'], ['Shevuot', 'שבועות'], ['Eduyot', 'עדויות'], ['Avodah_Zarah', 'עבודה זרה'], ['Pirkei_Avot', 'אבות'], ['Horayot', 'הוריות']]],
  ['קדשים', [['Zevachim', 'זבחים'], ['Menachot', 'מנחות'], ['Chullin', 'חולין'], ['Bekhorot', 'בכורות'], ['Arakhin', 'ערכין'], ['Temurah', 'תמורה'], ['Keritot', 'כריתות'], ['Meilah', 'מעילה'], ['Tamid', 'תמיד'], ['Middot', 'מידות'], ['Kinnim', 'קינים']]],
  ['טהרות', [['Kelim', 'כלים'], ['Oholot', 'אהלות'], ['Negaim', 'נגעים'], ['Parah', 'פרה'], ['Tahorot', 'טהרות'], ['Mikvaot', 'מקואות'], ['Niddah', 'נדה'], ['Makhshirin', 'מכשירין'], ['Zavim', 'זבים'], ['Tevul_Yom', 'טבול יום'], ['Yadayim', 'ידים'], ['Oktzin', 'עוקצין']]],
];
const TRACTATE_HE = Object.fromEntries(SEDARIM.flatMap(([, l]) => l));
const BAVLI = ['Berakhot', 'Shabbat', 'Eruvin', 'Pesachim', 'Yoma', 'Sukkah', 'Beitzah', 'Rosh_Hashanah', 'Taanit', 'Megillah', 'Moed_Katan', 'Chagigah', 'Yevamot', 'Ketubot', 'Nedarim', 'Nazir', 'Sotah', 'Gittin', 'Kiddushin', 'Bava_Kamma', 'Bava_Metzia', 'Bava_Batra', 'Sanhedrin', 'Makkot', 'Shevuot', 'Avodah_Zarah', 'Horayot', 'Zevachim', 'Menachot', 'Chullin', 'Bekhorot', 'Arakhin', 'Temurah', 'Keritot', 'Meilah', 'Tamid', 'Niddah'];
const RAMBAM = [
  ['ספר המדע', [['Foundations_of_the_Torah', 'יסודי התורה'], ['Human_Dispositions', 'דעות'], ['Torah_Study', 'תלמוד תורה'], ['Foreign_Worship_and_Customs_of_the_Nations', 'עבודה זרה וחוקות הגויים'], ['Repentance', 'תשובה']]],
  ['ספר אהבה', [['Reading_the_Shema', 'קריאת שמע'], ['Prayer_and_the_Priestly_Blessing', 'תפילה וברכת כהנים'], ['Tefillin__Mezuzah_and_the_Torah_Scroll', 'תפילין ומזוזה וספר תורה'], ['Fringes', 'ציצית'], ['Blessings', 'ברכות'], ['Circumcision', 'מילה'], ['The_Order_of_Prayer', 'סדר התפילות']]],
  ['ספר זמנים', [['Sabbath', 'שבת'], ['Eruvin', 'עירובין'], ['Rest_on_the_Tenth_of_Tishrei', 'שביתת עשור'], ['Rest_on_a_Holiday', 'שביתת יום טוב'], ['Leavened_and_Unleavened_Bread', 'חמץ ומצה'], ['Shofar__Sukkah_and_Lulav', 'שופר וסוכה ולולב'], ['Sheqel_Dues', 'שקלים'], ['Sanctification_of_the_New_Month', 'קידוש החודש'], ['Fasts', 'תעניות'], ['Scroll_of_Esther_and_Hanukkah', 'מגילה וחנוכה']]],
  ['ספר נשים', [['Marriage', 'אישות'], ['Divorce', 'גירושין'], ['Levirate_Marriage_and_Release', 'יבום וחליצה'], ['Virgin_Maiden', 'נערה בתולה'], ['Woman_Suspected_of_Infidelity', 'סוטה']]],
  ['ספר קדושה', [['Forbidden_Intercourse', 'איסורי ביאה'], ['Forbidden_Foods', 'מאכלות אסורות'], ['Ritual_Slaughter', 'שחיטה']]],
  ['ספר הפלאה', [['Oaths', 'שבועות'], ['Vows', 'נדרים'], ['Nazariteship', 'נזירות'], ['Appraisals_and_Devoted_Property', 'ערכין וחרמין']]],
  ['ספר זרעים', [['Diverse_Species', 'כלאים'], ['Gifts_to_the_Poor', 'מתנות עניים'], ['Heave_Offerings', 'תרומות'], ['Tithes', 'מעשרות'], ['Second_Tithes_and_Fourth_Year_s_Fruit', 'מעשר שני ונטע רבעי'], ['First_Fruits_and_other_Gifts_to_Priests_Outside_the_Sanctuary', 'ביכורים ושאר מתנות כהונה'], ['Sabbatical_Year_and_the_Jubilee', 'שמיטה ויובל']]],
  ['ספר עבודה', [['The_Chosen_Temple', 'בית הבחירה'], ['Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein', 'כלי המקדש והעובדים בו'], ['Admission_into_the_Sanctuary', 'ביאת המקדש'], ['Things_Forbidden_on_the_Altar', 'איסורי המזבח'], ['Sacrificial_Procedure', 'מעשה הקרבנות'], ['Daily_Offerings_and_Additional_Offerings', 'תמידים ומוספים'], ['Sacrifices_Rendered_Unfit', 'פסולי המוקדשין'], ['Service_on_the_Day_of_Atonement', 'עבודת יום הכיפורים'], ['Trespass', 'מעילה']]],
  ['ספר קרבנות', [['Paschal_Offering', 'קרבן פסח'], ['Festival_Offering', 'חגיגה'], ['Firstlings', 'בכורות'], ['Offerings_for_Unintentional_Transgressions', 'שגגות'], ['Offerings_for_Those_with_Incomplete_Atonement', 'מחוסרי כפרה'], ['Substitution', 'תמורה']]],
  ['ספר טהרה', [['Defilement_by_a_Corpse', 'טומאת מת'], ['Red_Heifer', 'פרה אדומה'], ['Defilement_by_Leprosy', 'טומאת צרעת'], ['Those_Who_Defile_Bed_or_Seat', 'מטמאי משכב ומושב'], ['Other_Sources_of_Defilement', 'שאר אבות הטומאות'], ['Defilement_of_Foods', 'טומאת אוכלים'], ['Vessels', 'כלים'], ['Immersion_Pools', 'מקוואות']]],
  ['ספר נזיקין', [['Damages_to_Property', 'נזקי ממון'], ['Theft', 'גניבה'], ['Robbery_and_Lost_Property', 'גזילה ואבידה'], ['One_Who_Injures_a_Person_or_Property', 'חובל ומזיק'], ['Murderer_and_the_Preservation_of_Life', 'רוצח ושמירת נפש']]],
  ['ספר קניין', [['Sales', 'מכירה'], ['Ownerless_Property_and_Gifts', 'זכייה ומתנה'], ['Neighbors', 'שכנים'], ['Agents_and_Partners', 'שלוחין ושותפין'], ['Slaves', 'עבדים']]],
  ['ספר משפטים', [['Hiring', 'שכירות'], ['Borrowing_and_Deposit', 'שאלה ופיקדון'], ['Creditor_and_Debtor', 'מלווה ולווה'], ['Plaintiff_and_Defendant', 'טוען ונטען'], ['Inheritances', 'נחלות']]],
  ['ספר שופטים', [['The_Sanhedrin_and_the_Penalties_within_their_Jurisdiction', 'סנהדרין והעונשין המסורין להם'], ['Testimony', 'עדות'], ['Rebels', 'ממרים'], ['Mourning', 'אבל'], ['Kings_and_Wars', 'מלכים ומלחמות']]],
  ['הקדמה', [['Transmission_of_the_Oral_Law', 'הקדמת הרמב״ם'], ['Positive_Mitzvot', 'מצוות עשה'], ['Negative_Mitzvot', 'מצוות לא תעשה']]],
];
const RAMBAM_HE = Object.fromEntries(RAMBAM.flatMap(([, l]) => l));
const SA_PARTS = { oc: ['אורח חיים', 697], yd: ['יורה דעה', 403], eh: ['אבן העזר', 178], cm: ['חושן משפט', 427] };
const ORCHOT_GATES = ['הגאוה', 'הענוה', 'הבושה', 'העזות', 'האהבה', 'השנאה', 'הרחמים', 'האכזריות', 'השמחה', 'הדאגה', 'החרטה', 'הכעס', 'הרצון', 'הקנאה', 'הזריזות', 'העצלות', 'הנדיבות', 'הכילות', 'הזכירה', 'השכחה', 'השתיקה', 'השקר', 'האמת', 'החנופה', 'לשון הרע', 'התשובה', 'התורה', 'יראת שמים'];
const keyOf = (b) => String(b || '').replace(/ /g, '_');
const numList = (n, href, from = 1) => { let g = ''; for (let i = from; i <= n; i++) g += `<a class="num" href="${href(i)}">${gematriya(i)}</a>`; return `<div class="nums">${g}</div>`; };
const pagerOf = (cur, max, href, word, min = 1) => {
  const lab = (i) => (i === 0 ? 'הקדמה' : word + ' ' + gematriya(i));
  return `<div class="pager">${cur > min ? `<a href="${href(cur - 1)}">→ ${lab(cur - 1)}</a>` : '<span></span>'}${cur < max ? `<a href="${href(cur + 1)}">${lab(cur + 1)} ←</a>` : ''}</div>`;
};
const paras = (arr, numbered) => (arr || []).filter((x) => typeof x === 'string' && x.trim()).map((x, i) => `<p class="tx">${numbered ? `<sup>${gematriya(i + 1)}</sup>` : ''}${x}</p>`).join('');

// Mishnah
function renderMishnaIndex() {
  page('משנה', SEDARIM.map(([s, l]) => `<section class="card"><h2>סדר ${s}</h2><div class="list">${l.map(([k, he]) => `<a href="#mt-${k}">${he}</a>`).join('')}</div></section>`).join(''), { back: '#books', nav: 'books' });
}
async function renderMishnaTractate(b) {
  const k = keyOf(b);
  const he = TRACTATE_HE[k] || k;
  page('משנה · ' + he, '<p class="loading">טוען…</p>', { back: '#mishna', nav: 'books' });
  const t = await load(k === 'Pirkei_Avot' ? 'mishnah_Pirkei_Avot' : 'mishnah_Mishnah_' + k);
  $('main').innerHTML = `<section class="card"><h2>פרקים</h2>${numList(t.length, (i) => `#mc-${k}.${i}`)}</section>`;
}
async function renderMishnaChapter(b) {
  const [k0, c0] = keyOf(b).split('.');
  const k = k0, c = Math.max(1, +c0 || 1);
  const he = TRACTATE_HE[k] || k;
  page(`${he} פרק ${gematriya(c)}`, '<p class="loading">טוען…</p>', { back: '#mt-' + k, nav: false, cls: 'reading' });
  const t = await load(k === 'Pirkei_Avot' ? 'mishnah_Pirkei_Avot' : 'mishnah_Mishnah_' + k);
  $('main').innerHTML = paras(t[c - 1], true) + pagerOf(c, t.length, (i) => `#mc-${k}.${i}`, 'פרק');
}

// Gemara (Talmud Bavli): one page per daf, both sides
function renderGemaraIndex() {
  const bySeder = SEDARIM.map(([s, l]) => [s, l.filter(([k]) => BAVLI.includes(k))]).filter(([, l]) => l.length);
  page('גמרא', bySeder.map(([s, l]) => `<section class="card"><h2>סדר ${s}</h2><div class="list">${l.map(([k, he]) => `<a href="#gt-${k}">${he}</a>`).join('')}</div></section>`).join(''), { back: '#books', nav: 'books' });
}
async function renderGemaraTractate(b) {
  const k = keyOf(b);
  page('מסכת ' + (TRACTATE_HE[k] || k), '<p class="loading">טוען…</p>', { back: '#gemara', nav: 'books' });
  const t = await load('bavli_' + k);
  const last = Math.ceil(t.length / 2);
  $('main').innerHTML = `<section class="card"><h2>דפים</h2>${numList(last, (i) => `#gd-${k}.${i}`, 2)}</section>`;
}
async function renderGemaraDaf(b) {
  const [k, d0] = keyOf(b).split('.');
  const d = Math.max(2, +d0 || 2);
  page(`${TRACTATE_HE[k] || k} דף ${gematriya(d)}`, '<p class="loading">טוען…</p>', { back: '#gt-' + k, nav: false, cls: 'reading' });
  const t = await load('bavli_' + k);
  const last = Math.ceil(t.length / 2);
  let h = '';
  for (const [i, s] of [[2 * d - 2, 'א'], [2 * d - 1, 'ב']]) if ((t[i] || []).length) h += `<h3 class="sh">עמוד ${s}</h3>${paras(t[i])}`;
  $('main').innerHTML = (h || '<p class="empty">אין טקסט לדף הזה.</p>') + pagerOf(d, last, (i) => `#gd-${k}.${i}`, 'דף', 2);
}

// Rambam (Mishneh Torah)
function renderRambamIndex() {
  page('רמב״ם · משנה תורה', RAMBAM.map(([s, l]) => `<section class="card"><h2>${s}</h2><div class="list">${l.map(([k, he]) => `<a href="#rh-${k}">הלכות ${he}</a>`).join('')}</div></section>`).join(''), { back: '#books', nav: 'books' });
}
async function renderRambamHilchot(b) {
  const k = keyOf(b);
  const he = RAMBAM_HE[k] || k;
  page((/^(הקדמ|מצוות)/.test(he) ? '' : 'הלכות ') + he, '<p class="loading">טוען…</p>', { back: '#rambam', nav: 'books' });
  const t = await load('rambam_' + k);
  if (t.length === 1) { location.replace('#rp-' + k + '.1'); return; }
  $('main').innerHTML = `<section class="card"><h2>פרקים</h2>${numList(t.length, (i) => `#rp-${k}.${i}`)}</section>`;
}
async function renderRambamPerek(b) {
  const [k, p0] = keyOf(b).split('.');
  const p = Math.max(1, +p0 || 1);
  const he = RAMBAM_HE[k] || k;
  page(`${he} · פרק ${gematriya(p)}`, '<p class="loading">טוען…</p>', { back: '#rh-' + k, nav: false, cls: 'reading' });
  const t = await load('rambam_' + k);
  $('main').innerHTML = paras(t[p - 1], true) + pagerOf(p, t.length, (i) => `#rp-${k}.${i}`, 'פרק');
}

// Shulchan Arukh, four parts, 50 simanim to a data file
function renderSAIndex() {
  page('שולחן ערוך', `<div class="grid2">${Object.entries(SA_PARTS).map(([k, [he, n]]) => tile('#sap-' + k, 'scroll', k === 'oc' ? 'purple' : k === 'yd' ? 'teal' : k === 'eh' ? 'pink' : 'amber', he, n + ' סימנים')).join('')}</div>
    <p class="hint">שולחן ערוך עם הגהות הרמ״א (בכתב קטן). משנה ברורה על אורח חיים נמצאת בנפרד בלשונית ספרים.</p>`, { back: '#books', nav: 'books' });
}
function renderSAPart(b) {
  const k = keyOf(b);
  const [he, n] = SA_PARTS[k] || SA_PARTS.oc;
  let groups = '';
  for (let a = 1; a <= n; a += 50) groups += `<section class="card"><h2>סימנים ${gematriya(a)}–${gematriya(Math.min(n, a + 49))}</h2>${numList(Math.min(n, a + 49), (i) => `#sas-${k}.${i}`, a)}</section>`;
  page('שולחן ערוך · ' + he, groups, { back: '#sa', nav: 'books' });
}
async function renderSASiman(b) {
  const [k, s0] = keyOf(b).split('.');
  const [he, n] = SA_PARTS[k] || SA_PARTS.oc;
  const s = Math.max(1, Math.min(n, +s0 || 1));
  page(`${he} · סימן ${gematriya(s)}`, '<p class="loading">טוען…</p>', { back: '#sap-' + k, nav: false, cls: 'reading' });
  const chunk = await load(`sa_${k}_${Math.floor((s - 1) / 50)}`);
  const sim = chunk[(s - 1) % 50] || [];
  $('main').innerHTML = (sim.length ? paras(sim, true) : '<p class="empty">אין טקסט לסימן הזה.</p>') + pagerOf(s, n, (i) => `#sas-${k}.${i}`, 'סימן');
}

// Sefer HaChinukh: 613 mitzvot, 100 to a data file
function renderChinuchIndex() {
  let groups = `<section class="card"><div class="list"><a href="#chn-0">הקדמת המחבר</a></div></section>`;
  for (let a = 1; a <= 613; a += 100) groups += `<section class="card"><h2>מצוות ${gematriya(a)}–${gematriya(Math.min(613, a + 99))}</h2>${numList(Math.min(613, a + 99), (i) => `#chn-${i}`, a)}</section>`;
  page('ספר החינוך', groups, { back: '#books', nav: 'books' });
}
async function renderChinuch(b) {
  const m = Math.max(0, Math.min(613, +b || 0));
  page(m ? `ספר החינוך · מצווה ${gematriya(m)}` : 'ספר החינוך · הקדמה', '<p class="loading">טוען…</p>', { back: '#chinuch', nav: false, cls: 'reading' });
  if (!m) { const t = await load('chinuch_i'); $('main').innerHTML = paras(t.l) + paras(t.i) + pagerOf(0, 613, (i) => `#chn-${i}`, 'מצווה', 0); return; }
  const t = await load('chinuch_' + Math.floor((m - 1) / 100));
  $('main').innerHTML = paras(t[(m - 1) % 100]) + pagerOf(m, 613, (i) => `#chn-${i}`, 'מצווה', 0);
}

// Ben Ish Chai (Rabbi Yosef Chaim of Baghdad): two years of halachot by the weekly parasha, and the derashot
// #bih · #bih-1 / #bih-2 / #bih-d (lists) · #bih-1.5 (a parasha) · #bih-i (the introduction)
function bihThisWeek() {
  try { const ley = getLeyningOnDate(nextShabbat(), isIsrael()); return ley && ley.parsha ? ley.parsha : []; } catch (e) { return []; }
}
const bihIsThisWeek = (key, wk) => wk.length && (key === wk.join(' ') || wk.includes(key) || key.split(' ').some((k) => wk.includes(k)));
async function renderBenIshHai(b) {
  const PARTS = { 1: ['הלכות שנה א׳', 'bih_1'], 2: ['הלכות שנה ב׳', 'bih_2'], d: ['דרשות', 'bih_d'] };
  const wk = bihThisWeek();
  if (b === '') {
    page('בן איש חי', '<p class="loading">טוען…</p>', { back: '#books', nav: 'books' });
    const [y1, y2] = await Promise.all([load('bih_1'), load('bih_2')]);
    const now = [['1', y1], ['2', y2]].map(([k, y]) => { const i = y.findIndex((x) => bihIsThisWeek(x[0], wk)); return i < 0 ? '' : `<a href="#bih-${k}.${i + 1}">${PARTS[k][0]} · פרשת ${esc(y[i][1])}</a>`; }).join('');
    $('main').innerHTML = `${now ? `<section class="card"><h2>של השבוע</h2><div class="list">${now}</div></section>` : ''}
      <section class="card"><div class="list"><a href="#bih-1">הלכות שנה א׳<small>לפי פרשות השבוע, וגם הלכות חנוכה</small></a><a href="#bih-2">הלכות שנה ב׳</a><a href="#bih-d">דרשות על הפרשה</a><a href="#bih-i">הקדמה</a></div></section>
      <p class="hint">מאת רבי יוסף חיים מבגדאד. הטקסט מספריא.</p>`;
    return;
  }
  const [part, n] = b.split('.');
  if (part === 'i') {
    const t = await load('bih_d');
    page('בן איש חי · הקדמה', paras(t.i), { back: '#bih', nav: false, cls: 'reading' });
    return;
  }
  const P = PARTS[part];
  if (!P) { location.hash = '#bih'; return; }
  if (!n) page(`בן איש חי · ${P[0]}`, '<p class="loading">טוען…</p>', { back: '#bih', nav: 'books' });
  const raw = await load(P[1]);
  const list = part === 'd' ? raw.d : raw;
  if (!n) {
    $('main').innerHTML = `<section class="card"><div class="list">${list.map((x, i) => `<a href="#bih-${part}.${i + 1}"${bihIsThisWeek(x[0], wk) ? ' class="cur"' : ''}>${/^הלכות/.test(x[1]) ? esc(x[1]) : 'פרשת ' + esc(x[1])}${bihIsThisWeek(x[0], wk) ? '<small>הפרשה של השבוע</small>' : ''}</a>`).join('')}</div></section>`;
    return;
  }
  const i = Math.max(1, Math.min(list.length, +n || 1));
  const x = list[i - 1];
  const title = /^הלכות/.test(x[1]) ? x[1] : 'פרשת ' + x[1];
  let h;
  if (part === 'd') h = paras(x[2]);
  else {
    h = (x[2].length ? `<details class="hal"><summary><b>פתיחה</b> לפרשה</summary>${paras(x[2])}</details>` : '') +
      x[3].map((hal, k) => `<h3 class="sh">${gematriya(k + 1)}</h3>${paras(hal)}`).join('');
  }
  page(`בן איש חי · ${esc(title)}`, `<div class="banner">${esc(P[0])} · ${esc(title)}</div>` + h + pagerOf(i, list.length, (j) => `#bih-${part}.${j}`, part === 'd' ? 'דרשה' : 'פרשה'), { back: '#bih-' + part, nav: false, cls: 'reading' });
}

// Mesilat Yesharim and Orchot Tzadikim
async function renderMusar(book, b) {
  const isM = book === 'mesilat';
  const name = isM ? 'מסילת ישרים' : 'אורחות צדיקים';
  const t = await load(book);
  const pre = isM ? 'msy' : 'otz';
  const label = (i) => (i === 0 ? 'הקדמה' : isM ? `פרק ${gematriya(i)}` : `שער ${ORCHOT_GATES[i - 1] || gematriya(i)}`);
  if (b === '') {
    page(name, `<section class="card"><div class="list">${[0, ...t.c.map((_, i) => i + 1)].map((i) => `<a href="#${pre}-${i}">${label(i)}</a>`).join('')}</div></section>`, { back: '#books', nav: 'books' });
    return;
  }
  const i = Math.max(0, Math.min(t.c.length, +b || 0));
  page(`${name} · ${label(i)}`, paras(i === 0 ? t.i : t.c[i - 1]) + pagerOf(i, t.c.length, (j) => `#${pre}-${j}`, isM ? 'פרק' : 'שער', 0), { back: '#' + pre, nav: false, cls: 'reading' });
}

/* ---------------- quiet phone during prayer: vibrate or Do Not Disturb (Android app only) ---------------- */
const VIB_MIN = { shacharit: 45, mincha: 15, maariv: 20 };
let vibAskedAt = 0;
// force: opened from Settings by hand, so it is shown whatever the phone's state
function askVibrate(id, force) {
  const n = NATIVE_APP;
  if (!n || !n.vibrateFor || (!force && S.vibAsk === false)) return;
  const hasDnd = !!n.dndFor;
  let ringing = true, dndOn = false;
  try {
    ringing = n.ringerMode() === 2;
    dndOn = hasDnd && n.dndOn ? n.dndOn() : false;
    if (!force && +n.vibrateUntil() > Date.now()) return; // already quiet by this app
  } catch (e) { return; }
  // a phone that is already on vibrate or silent can still be offered Do Not Disturb; one already in Do Not Disturb is left alone
  if (!force && (dndOn || (!ringing && !hasDnd))) return;
  if (!force && Date.now() - vibAskedAt < 20 * 60000) return; // asked a moment ago
  vibAskedAt = Date.now();
  let kind = hasDnd && (S.quietKind === 'dnd' || !ringing) ? 'dnd' : 'vib';
  // the last time chosen for this prayer is suggested next time
  const last = (S.quietMin || {})[id];
  const rec = last || VIB_MIN[id] || 30;
  const dur = (m) => { const h = Math.floor(m / 60), r = m % 60; return (h ? (h === 1 ? 'שעה' : h === 2 ? 'שעתיים' : h + ' שעות') : '') + (h && r ? ' ו-' : '') + (r ? r + ' דק׳' : ''); };
  const d = document.createElement('div');
  d.className = 'sheet-bg';
  const title = () => (kind === 'dnd' ? 'להעביר את הטלפון ל"נא לא להפריע"?' : 'להעביר את הטלפון לרטט?');
  d.innerHTML = `<div class="wn vib" role="dialog" aria-label="שקט בזמן תפילה"><h2 id="vibt">${title()}</h2>
    ${hasDnd ? `<div class="vib-k" role="radiogroup"><button data-k="vib" role="radio">רטט</button><button data-k="dnd" role="radio">נא לא להפריע</button></div>` : ''}
    <p class="hint" id="vibh">הטלפון יחזור לבד למצב הרגיל אחרי הזמן שתבחרו.</p>
    <div class="vib-s"><div class="vib-v" id="vibv" aria-live="polite"></div>
      <input type="range" id="vibr" min="5" max="240" step="5" value="${Math.min(240, rec)}" aria-label="כמה זמן">
      <div class="vib-ends"><span>5 דק׳</span><span>4 שעות</span></div>
      <button class="vib-go" data-go>להשקיט</button></div>
    <button class="vib-long" data-m="720">עד שאחזיר בעצמי (לכל היותר 12 שעות)</button>
    <div class="vib-p" id="vibp" hidden><p>כדי שהסידור יוכל להפעיל "נא לא להפריע", צריך לאשר לו את זה פעם אחת בהגדרות הטלפון: מוצאים את "סידור" ברשימה ומפעילים. אחר כך חוזרים לכאן ובוחרים זמן.</p><button data-perm>לפתוח את ההגדרות</button></div>
    <label class="vib-n"><input type="checkbox" id="vibno"> לא לשאול שוב (אפשר להחזיר בהגדרות)</label>
    <div class="wn-b"><span></span><button data-m="0" class="no">לא תודה</button></div></div>`;
  const mark = () => {
    d.querySelectorAll('.vib-k button').forEach((x) => { const on = x.dataset.k === kind; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); if (x.dataset.k === 'vib' && !ringing) { x.disabled = true; x.textContent = 'רטט (כבר פועל)'; } });
    $('#vibt', d).textContent = title();
    $('#vibp', d).hidden = true;
  };
  mark();
  const showV = () => {
    const m = +$('#vibr', d).value;
    const t = fmtTime(new Date(Date.now() + m * 60000));
    $('#vibv', d).innerHTML = `<b>${dur(m)}</b> · עד ${t}`;
  };
  $('#vibr', d).addEventListener('input', showV);
  showV();
  d.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b && b.dataset.k) { if (b.disabled) return; kind = b.dataset.k; S.quietKind = kind; save(); mark(); return; }
    if (b && b.dataset.perm !== undefined) { try { n.askDndAccess(); } catch (err) { /* older app */ } return; }
    if (e.target !== d && !b) return;
    let m = b ? +b.dataset.m : 0;
    if (b && b.dataset.go !== undefined) m = +$('#vibr', d).value;
    if (m && kind === 'dnd') {
      let allowed = false;
      try { allowed = n.dndAllowed(); } catch (err) { allowed = false; }
      if (!allowed) { $('#vibp', d).hidden = false; return; }
    }
    if ($('#vibno', d) && $('#vibno', d).checked) { S.vibAsk = false; save(); }
    d.remove();
    if (!m) return;
    if (id && m < 720) { S.quietMin = { ...(S.quietMin || {}), [id]: m }; save(); }
    let ok = false;
    try { ok = kind === 'dnd' ? n.dndFor(m) : n.vibrateFor(m); } catch (err) { ok = false; }
    const until = fmtTime(new Date(Date.now() + m * 60000));
    toast(ok ? `${kind === 'dnd' ? '"נא לא להפריע" פועל' : 'הטלפון ברטט'} ${m >= 720 ? 'עד שתחזירו בהגדרות' : 'עד ' + until}` : 'הטלפון לא אפשר את השינוי');
  });
  if (force) { document.body.appendChild(d); return; }
  setTimeout(() => { if (!document.querySelector('.splash')) document.body.appendChild(d); else setTimeout(() => document.body.appendChild(d), 1400); }, 400);
}

/* ---------------- my location (GPS) ---------------- */
function getLocation(cb) {
  const n = NATIVE_APP;
  if (n && n.locate) {
    window.__loc = (lat, lon, err) => { window.__loc = null; cb(lat == null ? null : { lat, lon }, err); };
    try { n.locate(); } catch (e) { cb(null, 'error'); }
    return;
  }
  if (!navigator.geolocation) { cb(null, 'none'); return; }
  navigator.geolocation.getCurrentPosition((p) => cb({ lat: p.coords.latitude, lon: p.coords.longitude }), (e) => cb(null, e && e.code === 1 ? 'denied' : 'error'), { timeout: 20000, maximumAge: 30 * 60000 });
}
const LOC_ERR = { denied: 'לא ניתנה הרשאת מיקום', off: 'שירותי המיקום בטלפון כבויים', timeout: 'לא הצלחנו למצוא את המיקום – נסו שוב', error: 'לא הצלחנו למצוא את המיקום', none: 'הדפדפן לא תומך במיקום' };
function useMyLocation(done) {
  toast('מחפש את המיקום…');
  getLocation((l, err) => {
    if (!l) { toast(LOC_ERR[err] || LOC_ERR.error); if (done) done(false); return; }
    S.myLoc = { lat: +l.lat.toFixed(4), lon: +l.lon.toFixed(4), t: Date.now() };
    S.city = MYLOC; setMyLoc(S.myLoc); save();
    const ci = cityInfo(MYLOC);
    toast(ci.near ? `המיקום עודכן (ליד ${ci.near})` : 'המיקום עודכן');
    pushWidget(); if (notifOn()) scheduleReminders();
    if (done) done(true);
  });
}
const placeName = () => {
  const en = S.lang === 'en';
  if (S.city !== MYLOC) return en ? tr(S.city) : S.city;
  const c = cityInfo(MYLOC);
  if (en) return c.near ? `My location (near ${tr(c.near)})` : 'My location';
  return c.near ? `${MYLOC} (ליד ${c.near})` : MYLOC;
};

/* ---------------- prayer compass ---------------- */
const MIKDASH = [31.7781, 35.2354];
function bearingTo(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180, y = Math.sin((lon2 - lon1) * r) * Math.cos(lat2 * r);
  const x = Math.cos(lat1 * r) * Math.sin(lat2 * r) - Math.sin(lat1 * r) * Math.cos(lat2 * r) * Math.cos((lon2 - lon1) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}
const DIRS = ['צפון', 'צפון-מזרח', 'מזרח', 'דרום-מזרח', 'דרום', 'דרום-מערב', 'מערב', 'צפון-מערב'];
let compassOn = false;
function stopCompass() {
  if (!compassOn) return;
  compassOn = false;
  try { NATIVE_APP && NATIVE_APP.compassStop && NATIVE_APP.compassStop(); } catch (e) { /* older app */ }
  window.removeEventListener('deviceorientationabsolute', webHeading, true);
  window.removeEventListener('deviceorientation', webHeading, true);
}
function webHeading(e) {
  let h = null;
  if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading;
  else if (e.absolute && typeof e.alpha === 'number') h = (360 - e.alpha) % 360;
  if (h != null && window.__heading) window.__heading(h);
}
function startCompass() {
  compassOn = true;
  if (NATIVE_APP && NATIVE_APP.compassStart) { try { NATIVE_APP.compassStart(); return; } catch (e) { /* fall through */ } }
  window.addEventListener('deviceorientationabsolute', webHeading, true);
  window.addEventListener('deviceorientation', webHeading, true);
}
window.addEventListener('hashchange', () => { if (location.hash !== '#compass') stopCompass(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) stopCompass(); else if (location.hash === '#compass') startCompass(); });
function renderCompass() {
  const c = cityInfo(S.city);
  const b = bearingTo(c.lat, c.lon, MIKDASH[0], MIKDASH[1]);
  const km = distKm(c.lat, c.lon, MIKDASH[0], MIKDASH[1]);
  const near = c.mine && km < 0.4;
  const vague = !c.mine && km < 8; // by city inside Jerusalem the direction depends on the neighbourhood
  page('מצפן לתפילה', `<section class="card cmp">
      <div class="dial" id="dial"><svg viewBox="0 0 200 200" aria-hidden="true">
        <circle cx="100" cy="100" r="92" class="ring"/>
        ${[0, 90, 180, 270].map((a, i) => `<text x="100" y="24" transform="rotate(${a} 100 100)" class="nesw">${(S.lang === 'en' ? ['N', 'E', 'S', 'W'] : ['צ', 'מז', 'ד', 'מע'])[i]}</text>`).join('')}
        ${Array.from({ length: 36 }, (_, i) => `<line x1="100" y1="10" x2="100" y2="${i % 9 ? 16 : 20}" transform="rotate(${i * 10} 100 100)" class="tick"/>`).join('')}
        <g transform="rotate(${b} 100 100)"><path d="M100 28 L112 62 L100 54 L88 62 Z" class="arrow"/><line x1="100" y1="54" x2="100" y2="100" class="arrow-l"/></g>
        <circle cx="100" cy="100" r="5" class="hub"/>
      </svg></div>
      <div class="cmp-up" aria-hidden="true">▲</div>
      <p class="cmp-msg" id="cmsg">${near ? 'אתם ליד הר הבית' : 'מחפש את כיוון הטלפון…'}</p>${vague ? '<p class="hint warn">בירושלים הכיוון תלוי במקום שבו אתם עומדים. לחצו "לפי המיקום שלי" לכיוון מדויק.</p>' : ''}
      <p class="hint">הכיוון ל${near ? 'קודש הקודשים' : 'ירושלים ולהר הבית'}: ${Math.round(b)}° מהצפון (${DIRS[Math.round(b / 45) % 8]}) · ${km < 10 ? km.toFixed(1) : Math.round(km)} ק״מ · לפי ${esc(placeName())}</p>
    </section>
    <div class="grid2"><button type="button" class="qbtn" id="cloc">${icon('pin', 16)} לפי המיקום שלי</button><button type="button" class="qbtn" onclick="location.hash='#settings'">לבחור עיר</button></div>
    <p class="hint">החזיקו את הטלפון שטוח והרחק מברזל ומגנטים. אם הכיוון קופץ, הזיזו את הטלפון בצורת 8 כדי לכייל.</p>`, { back: '#home', nav: false });
  const dial = $('#dial'), msg = $('#cmsg');
  let got = false, cur = null;
  window.__heading = (h) => {
    if (!dial || !dial.isConnected) return;
    if (h == null) { msg.textContent = 'בטלפון הזה אין חיישן מצפן. הכיוון מופיע במספרים למטה.'; return; }
    got = true;
    // turn the shortest way, so the dial does not spin round at north
    cur = cur == null ? h : cur + ((((h - cur) % 360) + 540) % 360 - 180);
    dial.style.transform = `rotate(${-cur}deg)`;
    const off = ((b - h + 540) % 360) - 180;
    msg.textContent = near ? 'אתם ליד הר הבית' : Math.abs(off) < 6 ? '✓ אתם מכוונים לירושלים' : `סובבו ${off > 0 ? 'ימינה' : 'שמאלה'} ${Math.round(Math.abs(off))}°`;
    msg.classList.toggle('ok', Math.abs(off) < 6);
  };
  window.__compassAcc = (a) => { if (a < 2 && got) toast('המצפן לא מדויק – הזיזו את הטלפון בצורת 8'); };
  setTimeout(() => { if (!got && msg.isConnected && !near) msg.textContent = 'לא מתקבל כיוון מהטלפון. הכיוון מופיע במספרים למטה.'; }, 4000);
  $('#cloc').onclick = () => useMyLocation((ok) => { if (ok) renderCompass(); });
  startCompass();
}

/* ---------------- meat and dairy ---------------- */
const MEAT_K = 'siddur.meat';
const MEAT_OPTS = [[360, '6 שעות'], [301, '5 שעות ודקה'], [180, '3 שעות'], [60, 'שעה']];
const meatEnd = () => { try { const v = +localStorage.getItem(MEAT_K) || 0; return v > Date.now() ? v : 0; } catch (e) { return 0; } };
const hhmm = (d) => fmtTime(new Date(d));
function leftText(ms) {
  const m = Math.max(0, Math.ceil(ms / 60000)), h = Math.floor(m / 60), mm = m % 60;
  return h ? `${h}:${String(mm).padStart(2, '0')} שעות` : `${mm} דקות`;
}
function setMeat(end) {
  try { if (end) localStorage.setItem(MEAT_K, String(end)); else localStorage.removeItem(MEAT_K); } catch (e) { /* storage off */ }
  if (end && NATIVE_APP && NATIVE_APP.notifPermission) { try { if (NATIVE_APP.notifPermission() === 'ask') NATIVE_APP.askNotifPermission(); } catch (e) { /* older app */ } }
  scheduleReminders();
}
function renderMeat() {
  const mins = +S.meatMin || 360;
  const end = meatEnd();
  page('בשרי ← חלבי', end ? `<section class="card meat on">
      <p class="big" id="mleft">${leftText(end - Date.now())}</p>
      <p>עד שאפשר לאכול חלבי · בשעה <b>${hhmm(end)}</b></p>
      ${NATIVE_APP ? '<p class="hint">תקבלו התראה כשהזמן יעבור.</p>' : ''}
      <button type="button" class="qbtn" id="mstop">לבטל את הטיימר</button></section>`
    : `<section class="card meat">
      <p>אכלתם בשרי? לחצו ונודיע לכם כשאפשר לאכול חלבי.</p>
      <div class="mbtns"><button type="button" class="omer-btn on" data-ago="0">אכלתי עכשיו</button>
      <button type="button" class="omer-btn" data-ago="15">לפני רבע שעה</button><button type="button" class="omer-btn" data-ago="30">לפני חצי שעה</button><button type="button" class="omer-btn" data-ago="60">לפני שעה</button></div>
      <label>כמה זמן מחכים<select id="mmin">${MEAT_OPTS.map(([v, t]) => `<option value="${v}" ${v === mins ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <p class="hint">הזמן נמדד מסוף הסעודה. כל אחד לפי המנהג שלו.</p></section>`, { back: '#home', nav: false });
  if (end) {
    $('#mstop').onclick = () => { setMeat(0); renderMeat(); };
    const t = setInterval(() => { const el = $('#mleft'); if (!el) { clearInterval(t); return; } if (Date.now() >= end) { clearInterval(t); renderMeat(); return; } el.textContent = leftText(end - Date.now()); }, 20000);
  } else {
    $('#mmin').onchange = (e) => { S.meatMin = +e.target.value; save(); };
    document.querySelectorAll('[data-ago]').forEach((btn) => { btn.onclick = () => { setMeat(Date.now() - btn.dataset.ago * 60000 + (+S.meatMin || 360) * 60000); renderMeat(); }; });
  }
}

/* ---------------- what is next today: a countdown on the home page ---------------- */
function countdown(now) {
  const z = zmanim(S.city, now);
  const at = (label) => { const i = z.list.findIndex(([l]) => l === label); return i >= 0 ? z.times[i] : null; };
  const hd = new HDate(now);
  const walled = cityInfo(S.city).walled;
  const today = dayCtx(hd, { walled, purim: S.purim, nusach: S.nusach });
  const tomorrow = dayCtx(hd.next(), { walled, purim: S.purim, nusach: S.nusach });
  const candle = at('הדלקת נרות'), sunset = at('שקיעה'), tzeit = at('צאת הכוכבים');
  const fast = today.minorFast || today.tishabav;
  if (candle && now < candle) return [now.getDay() === 5 ? 'כניסת השבת' : 'כניסת החג', candle];
  if (fast && tzeit && now < tzeit) return ['סוף הצום', tzeit];
  if (sunset && now < sunset) return ['השקיעה', sunset];
  void tomorrow;
  return null;
}
function countdownRow() {
  const c = countdown(NOW());
  if (!c) return '';
  return `<div class="row cdown" style="--c:${COL.amber[0]};--t:${COL.amber[1]}"><span class="ri">${icon('clock', 18)}</span><span class="rl">עד ${c[0]}</span><span class="rv" id="cdv">${leftText(c[1] - NOW())} · ${hhmm(c[1])}</span></div>`;
}
let cdTimer = 0;
function tickCountdown() {
  clearInterval(cdTimer);
  cdTimer = setInterval(() => {
    const el = $('#cdv');
    if (!el) { clearInterval(cdTimer); return; }
    const c = countdown(NOW());
    if (!c) { el.closest('.row').remove(); clearInterval(cdTimer); return; }
    el.textContent = `${leftText(c[1] - NOW())} · ${hhmm(c[1])}`;
  }, 30000);
}

/* ---------------- my events: birthdays and yahrzeits by the Hebrew date ---------------- */
const EV_K = 'siddur.events';
const EV_TYPES = { birth: 'יום הולדת', yahr: 'יארצייט', other: 'אירוע' };
const myEvents = () => { try { return JSON.parse(localStorage.getItem(EV_K) || '[]'); } catch (e) { return []; } };
const saveEvents = (l) => { try { localStorage.setItem(EV_K, JSON.stringify(l)); } catch (e) { /* storage off */ } };
// the event's date in a given Hebrew year (Adar in a plain year, a 30th that this year lacks)
function eventDate(ev, hy) {
  let m = ev.m;
  const leap = HDate.isLeapYear(hy);
  if (!leap && m === months.ADAR_II) m = months.ADAR_I;
  if (leap && m === months.ADAR_I && !ev.leap) m = ev.type === 'yahr' ? months.ADAR_I : months.ADAR_II;
  const len = HDate.daysInMonth(m, hy);
  return new HDate(Math.min(ev.d, len), m, hy);
}
const eventsOn = (hd) => myEvents().filter((ev) => { const x = eventDate(ev, hd.getFullYear()); return x.getDate() === hd.getDate() && x.getMonth() === hd.getMonth(); });
const eventLabel = (ev, hy) => `${esc(ev.name)} · ${S.lang === 'en' ? tr(EV_TYPES[ev.type] || '') : EV_TYPES[ev.type] || ''}${ev.y && hy > ev.y ? ` (${hy - ev.y})` : ''}`;

/* ---------------- daily learning: "I learned today" ---------------- */
const LRN_K = 'siddur.learned';
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const learnedAll = () => { try { return JSON.parse(localStorage.getItem(LRN_K) || '{}'); } catch (e) { return {}; } };
const learned = (k, d = NOW()) => (learnedAll()[k] || []).includes(dayKey(d));
function setLearned(k, on) {
  const all = learnedAll(), set = new Set(all[k] || []), key = dayKey(NOW());
  if (on) set.add(key); else set.delete(key);
  all[k] = [...set].sort().slice(-800);
  try { localStorage.setItem(LRN_K, JSON.stringify(all)); } catch (e) { /* storage off */ }
}
function streak(k) {
  const set = new Set(learnedAll()[k] || []);
  const d = NOW();
  if (!set.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
const learnBtn = (k) => `<div class="omer-box"><button type="button" class="omer-btn${learned(k) ? ' on' : ''}" data-learn="${k}">${learned(k) ? '✓ למדתי היום' : 'סמנו: למדתי היום'}</button>${streak(k) > 1 ? `<small>רצף של ${streak(k)} ימים</small>` : ''}</div>`;
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('button[data-learn]');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const k = b.dataset.learn;
  setLearned(k, !learned(k));
  if (location.hash === '#learn') { const y = window.scrollY; renderLearn(); window.scrollTo(0, y); } else b.closest('.omer-box').outerHTML = learnBtn(k);
  toast(learned(k) ? 'כל הכבוד! נרשם שלמדתם היום' : 'הסימון בוטל');
}, true);

/* ---------------- the widget on the phone's home screen ---------------- */
const ZEN = { 'עלות השחר': 'Dawn', 'הנץ החמה': 'Sunrise', 'סוף זמן ק״ש (גר״א)': 'End of Shema', 'סוף זמן תפילה (גר״א)': 'End of Shacharit', 'חצות היום': 'Midday', 'מנחה גדולה': 'Mincha Gedola', 'פלג המנחה': 'Plag HaMincha', 'הדלקת נרות': 'Candle lighting', 'שקיעה': 'Sunset', 'צאת הכוכבים': 'Nightfall', 'צאת השבת / החג': 'Shabbat ends' };
function pushWidget() {
  const n = NATIVE_APP;
  if (!n || !n.widgetData) return;
  const days = [], items = [], periods = [];
  const now = NOW();
  const SHOW = ['עלות השחר', 'הנץ החמה', 'סוף זמן ק״ש (גר״א)', 'סוף זמן תפילה (גר״א)', 'חצות היום', 'מנחה גדולה', 'פלג המנחה', 'הדלקת נרות', 'שקיעה', 'צאת הכוכבים', 'צאת השבת / החג'];
  const SHORT = { 'סוף זמן ק״ש (גר״א)': 'סוף ק״ש', 'סוף זמן תפילה (גר״א)': 'סוף תפילה', 'צאת השבת / החג': 'צאת השבת' };
  for (let k = -1; k < 8; k++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, 12);
    const z = zmanim(S.city, date);
    const t = (l) => { const i = z.list.findIndex(([x]) => x === l); return i >= 0 && z.times[i] && !isNaN(z.times[i]) ? z.times[i].getTime() : null; };
    const start = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const sunset = t('שקיעה');
    // the Hebrew day begins at sunset
    const en = S.lang === 'en';
    const DEN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Shabbat'];
    days.push({ start, end: sunset || start + 864e5, heb: en ? `${DEN[date.getDay()]} · ${new HDate(date).render('en')}` : `יום ${DOW[date.getDay()]} · ${hebDate(new HDate(date))}` });
    if (sunset) days.push({ start: sunset, end: start + 864e5, heb: en ? `${DEN[(date.getDay() + 1) % 7]} night · ${new HDate(date).next().render('en')}` : `ליל ${DOW[(date.getDay() + 1) % 7]} · ${hebDate(new HDate(date).next())}` });
    for (const l of SHOW) { const v = t(l); if (v) items.push([en ? (ZEN[l] || l) : SHORT[l] || l, v]); }
    const alot = t('עלות השחר'), tef = t('סוף זמן תפילה (גר״א)'), chatz = t('חצות היום'), mg = t('מנחה גדולה'), tz = t('צאת הכוכבים');
    if (alot && tef) periods.push([en ? 'Shacharit' : 'זמן שחרית', alot, tef]);
    if (tef && chatz) periods.push([en ? 'Shacharit (bedieved, until midday)' : 'שחרית (בדיעבד, עד חצות)', tef, chatz]);
    if (mg && sunset) periods.push([en ? 'Mincha' : 'זמן מנחה', mg, sunset]);
    if (tz) periods.push([en ? 'Maariv' : 'זמן ערבית', tz, start + 864e5 + 3 * 3600e3]);
  }
  items.sort((a, b) => a[1] - b[1]);
  const words = S.lang === 'en' ? { now: 'Now: ', until: 'until ', open: 'Open the app to update the times', title: 'Zmanim', left: 'Time left' } : {};
  try { n.widgetData(JSON.stringify({ days, items, periods, ...ongoingData(now), ongoing: !!S.ongoing, words, h12: S.clock === '12' })); } catch (e) { /* older app */ }
}

/* ---------------- search: zmanim and screens ---------------- */
const TIME_WORDS = [
  [/עלות|שחר/, ['עלות השחר']], [/משיכיר|טלית|תפילין/, ['משיכיר']], [/נץ|זריחה|הנץ|ותיקין/, ['הנץ החמה']],
  [/שמע|ק"ש|ק״ש|קש/, ['סוף זמן ק״ש (מג״א)', 'סוף זמן ק״ש (גר״א)']], [/תפילה|שחרית/, ['סוף זמן תפילה (מג״א)', 'סוף זמן תפילה (גר״א)']],
  [/חצות/, ['חצות היום', 'חצות הלילה']], [/מנחה/, ['מנחה גדולה', 'מנחה קטנה', 'פלג המנחה']], [/פלג/, ['פלג המנחה']],
  [/נרות|הדלקה|כניסת|שבת/, ['הדלקת נרות', 'צאת השבת / החג']], [/שקיעה|שקיעת/, ['שקיעה']], [/צאת|כוכבים|לילה|ערבית|מוצא/, ['צאת הכוכבים', 'צאת השבת / החג']],
];
const SCREENS = [
  ['זמני היום', '#zmanim', 'זמנים'], ['לוח שנה', '#calendar', 'לוח תאריך חגים ממיר אירועים יום הולדת יארצייט'], ['מצפן לתפילה', '#compass', 'מצפן כיוון מזרח ירושלים'],
  ['חגים ומועדים', '#moadim', 'חגים מועדים פסח חמץ בדיקה ביעור סוכות סוכה לולב הושענות עירוב תבשילין נשיא חנוכה פורים'], ['מה מברכים?', '#food', 'ברכה ברכות מאכל אוכל מזונות האדמה העץ שהכל'], ['אבלות וקדיש', '#avel', 'אבל אבלות קדיש שלושים יארצייט נפטר'], ['מעשר כספים', '#maaser', 'מעשר חומש צדקה כספים'], ['גיבוי ושחזור', '#settings', 'גיבוי שחזור טלפון חדש'], ['בתי כנסת ומניינים', '#minyan', 'בית כנסת בתי מניין מניינים קרוב'], ['בשרי-חלבי', '#meat', 'בשרי חלבי טיימר בשר חלב'], ['הכנות לשבת', '#prep', 'שעון שבת הכנות פלטה מיחם'], ['הגדרות', '#settings', 'הגדרות נוסח עיר מיקום התראות גודל כתב'],
  ['לימוד יומי', '#learn', 'לימוד דף יומי משנה רמבם תהילים'], ['הסימניות שלי', '#bookmarks', 'סימניות'], ['אודות ומה חדש', '#about', 'אודות גרסה עדכון'],
];
function searchTimes(q) {
  const box = $('#zr');
  if (!box) return;
  q = (q || '').trim();
  if (q.length < 2) { box.hidden = true; return; }
  const z = zmanim(S.city, NOW());
  const labels = new Set();
  for (const [re, ls] of TIME_WORDS) if (re.test(q)) ls.forEach((l) => labels.add(l));
  z.list.forEach(([l]) => { if (l.includes(q)) labels.add(l); });
  const times = z.list.filter(([l]) => labels.has(l)).map(([l, t]) => `<a class="srow" href="#zmanim"><b>${esc(l)}</b><small>היום בשעה ${t} · ${esc(placeName())}</small></a>`);
  const scr = SCREENS.filter(([n, , w]) => n.includes(q) || w.split(' ').some((x) => x.startsWith(q) || q.includes(x))).map(([n, h]) => `<a class="srow" href="${h}"><b>${n}</b><small>מעבר למסך</small></a>`);
  const foods = foodMatch(q).slice(0, 6).map(foodRow);
  box.hidden = !times.length && !scr.length && !foods.length;
  box.innerHTML = (times.length ? '<h2>זמנים</h2>' + times.join('') : '') + (foods.length ? '<h2>מה מברכים</h2>' + foods.join('') : '') + (scr.length ? '<h2>מסכים</h2>' + scr.join('') : '');
}

/* ---------------- getting ready for Shabbat: a checklist and a reminder ---------------- */
const PREP_DEF = ['לכוון את שעון השבת', 'להדליק את הפלטה / המיחם', 'לנתק את נורת המקרר', 'להכין נרות שבת', 'להפריש חלה (אם אופים)', 'לכבות או להשתיק את הטלפון'];
const prepItems = () => (Array.isArray(S.prepItems) && S.prepItems.length ? S.prepItems : PREP_DEF);
// the checks belong to this week (or to this festival eve) and start fresh the next time
const prepKey = () => {
  const d = NOW();
  const erevChag = d.getDay() !== 5 && dayCtx(new HDate(d).next(), { nusach: S.nusach }).yomtov;
  if (!erevChag) d.setDate(d.getDate() + (5 - d.getDay() + 7) % 7);
  return 'siddur.prep.' + dayKey(d);
};
const prepDone = () => { try { return JSON.parse(localStorage.getItem(prepKey()) || '[]'); } catch (e) { return []; } };
function renderPrep() {
  const done = new Set(prepDone());
  const items = prepItems();
  const z = zmanim(S.city, NOW());
  const ci = z.list.findIndex(([l]) => l === 'הדלקת נרות');
  page('הכנות לשבת', `<section class="card prep">
      ${ci >= 0 ? `<p class="banner">הדלקת נרות היום: <b>${z.list[ci][1]}</b></p>` : ''}
      ${items.map((t, i) => `<label class="pchk${done.has(i) ? ' on' : ''}"><input type="checkbox" data-p="${i}" ${done.has(i) ? 'checked' : ''}><span>${esc(t)}</span><button type="button" class="xbtn" data-pdel="${i}" aria-label="מחיקה">✕</button></label>`).join('')}
      <div class="padd"><input id="pnew" placeholder="להוסיף משהו לרשימה" maxlength="60"><button type="button" class="omer-btn on" id="padd">הוספה</button></div>
      <p class="hint">${done.size} מתוך ${items.length} מוכנים. הסימונים מתאפסים לקראת השבת הבאה.</p></section>
    ${NATIVE_APP && NATIVE_APP.schedule ? `<section class="card form"><h2>${icon('bell', 18)} תזכורת</h2>
      <label>תזכורת לפני הדלקת נרות (שבת וחג)<select id="n-prep">${[[0, 'בלי'], [30, 'חצי שעה לפני'], [60, 'שעה לפני'], [90, 'שעה וחצי לפני'], [120, 'שעתיים לפני'], [180, 'שלוש שעות לפני']].map(([v, t]) => `<option value="${v}" ${+((S.notif || {}).prep || 0) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <small>ההתראה מגיעה ביום שישי ובערב חג בלבד, לפני כניסת השבת.</small></section>` : ''}`, { back: '#home', nav: false });
  const sv = (l) => { try { localStorage.setItem(prepKey(), JSON.stringify(l)); } catch (e) { /* storage off */ } };
  $('main').onclick = (e) => {
    const del = e.target.closest('[data-pdel]');
    if (del) { e.preventDefault(); const l = prepItems().slice(); l.splice(+del.dataset.pdel, 1); S.prepItems = l.length ? l : PREP_DEF; save(); sv([]); renderPrep(); return; }
  };
  document.querySelectorAll('[data-p]').forEach((c) => { c.onchange = () => { const l = new Set(prepDone()); if (c.checked) l.add(+c.dataset.p); else l.delete(+c.dataset.p); sv([...l]); renderPrep(); }; });
  $('#padd').onclick = () => { const t = $('#pnew').value.trim(); if (!t) return; S.prepItems = [...prepItems(), t]; save(); renderPrep(); };
  if ($('#n-prep')) $('#n-prep').onchange = (e) => {
    S.notif = { ...NOTIF_DEF, ...(S.notif || {}), prep: +e.target.value }; save();
    try { if (+e.target.value && NATIVE_APP.notifPermission() === 'ask') NATIVE_APP.askNotifPermission(); } catch (err) { /* older app */ }
    scheduleReminders(); toast(+e.target.value ? 'התזכורת נקבעה' : 'התזכורת בוטלה');
  };
}

/* ---------------- synagogues: nearby on the map, and my own minyanim ---------------- */
function openNearbyShuls() {
  const c = cityInfo(S.city);
  const n = NATIVE_APP;
  if (n && n.openMap) { try { n.openMap(c.lat, c.lon, 'בית כנסת'); return; } catch (e) { /* older app */ } }
  window.open(`https://www.google.com/maps/search/${encodeURIComponent('בית כנסת')}/@${c.lat},${c.lon},15z`, '_blank');
}
const MIN_K = 'siddur.minyanim';
const MIN_PR = { shacharit: 'שחרית', mincha: 'מנחה', maariv: 'ערבית', other: 'שיעור / אחר' };
const MIN_MODE = { fixed: 'בשעה קבועה', netz: 'דקות לפני הנץ', sunset: 'דקות לפני השקיעה', tzeit: 'דקות אחרי צאת הכוכבים' };
const myMinyanim = () => { try { return JSON.parse(localStorage.getItem(MIN_K) || '[]'); } catch (e) { return []; } };
const saveMinyanim = (l) => { try { localStorage.setItem(MIN_K, JSON.stringify(l)); } catch (e) { /* storage off */ } };
// when a minyan meets on a given day (a Date at noon), or null if not that day
function minyanAt(m, date) {
  if (!(m.days || []).includes(date.getDay())) return null;
  if (m.mode === 'fixed') { const [h, mi] = String(m.time || '').split(':').map(Number); if (isNaN(h)) return null; return new Date(date.getFullYear(), date.getMonth(), date.getDate(), h, mi || 0); }
  const z = zmanim(S.city, date);
  const t = (l) => { const i = z.list.findIndex(([x]) => x === l); return i >= 0 && z.times[i] && !isNaN(z.times[i]) ? z.times[i].getTime() : null; };
  const base = m.mode === 'netz' ? t('הנץ החמה') : m.mode === 'sunset' ? t('שקיעה') : t('צאת הכוכבים');
  if (!base) return null;
  const off = (+m.off || 0) * 60000;
  // relative times are rounded to five minutes, the way a shul posts them
  const ms = m.mode === 'tzeit' ? base + off : base - off;
  return new Date(Math.round(ms / 300000) * 300000);
}
function todaysMinyanim(now = NOW()) {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  return myMinyanim().map((m) => ({ m, at: minyanAt(m, date) })).filter((x) => x.at).sort((a, b) => a.at - b.at);
}
const minyanWhen = (m) => m.mode === 'fixed' ? m.time : `${m.off} ${MIN_MODE[m.mode]}`;
function renderMinyanim() {
  const now = NOW();
  const today = todaysMinyanim(now);
  const next = today.find((x) => x.at > now);
  const all = myMinyanim();
  page('בתי כנסת ומניינים', `
    <button type="button" class="qbtn wide" id="near">${icon('pin', 18)} בתי כנסת קרובים במפה</button>
    <section class="card"><h2>היום</h2>${today.length ? today.map((x) => `<div class="crow${x === next ? ' next' : ''}"><b>${hhmm(x.at)}</b><span>${MIN_PR[x.m.pr] || ''} · ${esc(x.m.name)}</span>${x === next ? '<small>הבא</small>' : ''}</div>`).join('') : '<p class="empty">אין מניינים שלך היום.</p>'}</section>
    <section class="card"><h2>המניינים שלי</h2>${all.map((m) => `<div class="crow"><span><b>${MIN_PR[m.pr] || ''}</b> · ${esc(m.name)}<br><small>${esc(minyanWhen(m))} · ${(m.days || []).map((d) => ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'][d]).join(' ')}${m.remind ? ` · תזכורת ${m.remind} דק׳ לפני` : ''}</small></span><button type="button" class="xbtn" data-mdel="${m.id}" aria-label="מחיקה">✕</button></div>`).join('') || '<p class="empty">עוד לא הוספתם. הוסיפו את בית הכנסת שלכם למטה.</p>'}</section>
    <section class="card form evadd-f"><h2>הוספת מניין</h2>
      <label>בית הכנסת<input id="mn-name" placeholder="למשל: בית הכנסת הגדול" maxlength="50"></label>
      <label>תפילה<select id="mn-pr">${Object.entries(MIN_PR).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
      <label>מתי<select id="mn-mode">${Object.entries(MIN_MODE).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
      <label id="mn-tl">השעה<input type="time" id="mn-time" value="07:00"></label>
      <label id="mn-ol" hidden>כמה דקות<input type="number" id="mn-off" value="15" min="0" max="180"></label>
      <div class="mdays">${['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳'].map((t, d) => `<label><input type="checkbox" value="${d}" checked> ${t}</label>`).join('')}</div>
      ${NATIVE_APP && NATIVE_APP.schedule ? `<label>תזכורת<select id="mn-rem">${[[0, 'בלי'], [5, '5 דקות לפני'], [10, '10 דקות לפני'], [15, 'רבע שעה לפני'], [30, 'חצי שעה לפני']].map(([v, t]) => `<option value="${v}" ${v === 10 ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}
      <button type="button" class="omer-btn on" id="mn-save">הוספה</button>
      <p class="hint">זמן לפני השקיעה או אחרי צאת הכוכבים משתנה כל יום לבד, ומעוגל ל-5 דקות.</p></section>`, { back: '#home', nav: false });
  $('#near').onclick = openNearbyShuls;
  $('#mn-mode').onchange = (e) => { $('#mn-tl').hidden = e.target.value !== 'fixed'; $('#mn-ol').hidden = e.target.value === 'fixed'; };
  $('#mn-pr').onchange = (e) => { const v = e.target.value; if (v === 'mincha') { $('#mn-mode').value = 'sunset'; $('#mn-mode').onchange({ target: $('#mn-mode') }); } else if (v === 'maariv') { $('#mn-mode').value = 'tzeit'; $('#mn-off').value = 0; $('#mn-mode').onchange({ target: $('#mn-mode') }); } };
  $('#mn-save').onclick = () => {
    const name = $('#mn-name').value.trim();
    if (!name) { toast('כתבו את שם בית הכנסת'); return; }
    const days = [...document.querySelectorAll('.mdays input:checked')].map((x) => +x.value);
    if (!days.length) { toast('בחרו לפחות יום אחד'); return; }
    const l = myMinyanim();
    l.push({ id: Date.now().toString(36), name, pr: $('#mn-pr').value, mode: $('#mn-mode').value, time: $('#mn-time').value, off: +$('#mn-off').value || 0, days, remind: $('#mn-rem') ? +$('#mn-rem').value : 0 });
    saveMinyanim(l);
    try { if ($('#mn-rem') && +$('#mn-rem').value && NATIVE_APP.notifPermission() === 'ask') NATIVE_APP.askNotifPermission(); } catch (e) { /* older app */ }
    scheduleReminders(); toast('המניין נוסף'); renderMinyanim();
  };
  $('main').onclick = (e) => {
    const d = e.target.closest('[data-mdel]');
    if (d) { saveMinyanim(myMinyanim().filter((m) => m.id !== d.dataset.mdel)); scheduleReminders(); toast('נמחק'); renderMinyanim(); }
  };
}

/* ---------------- what blessing on which food ---------------- */
const foodMatch = (q) => { q = noNikud(q || '').trim(); const lq = q.toLowerCase(); return q ? FOODS.filter((f) => noNikud(f.n).includes(q) || (FOOD_EN[f.n] || '').toLowerCase().includes(lq)) : []; };
const foodRow = (f) => `<div class="food"><b>${esc(f.n)}</b><span class="fr">לפניו: <em>${RISHONA_SHORT[f.f]}</em> · לאחריו: ${f.a === '-' ? '<em>אין</em>' : `<a href="${ACHRONA[f.a][1]}">${ACHRONA[f.a][0]}</a>`}</span>${f.note ? `<small>${esc(f.note)}</small>` : ''}</div>`;
function renderFood(arg) {
  const cat = arg && FOOD_CATS[arg] ? arg : '';
  page('מה מברכים?', `<label class="search">${icon('search', 20)}<input id="fq" type="search" placeholder="למשל: במבה, אורז, תמרים" aria-label="חיפוש מאכל"></label>
    <div class="chips">${['', ...Object.keys(FOOD_CATS)].map((k) => `<a class="chip${k === cat ? ' on' : ''}" href="#food${k ? '-' + k : ''}">${k ? FOOD_CATS[k] : 'הכל'}</a>`).join('')}</div>
    <section class="card" id="foodl"></section>
    <section class="card"><h2>נוסח הברכות</h2>${Object.entries(RISHONA).map(([k, t]) => `<p class="tx">${RISHONA_SHORT[k]}: בָּרוּךְ אַתָּה ה׳ אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם ${t}</p>`).join('')}
    <p class="hint">ברכה אחרונה רק אם אכלו כזית (כ-27 גרם) בתוך כ-4 דקות, או שתו רביעית (כ-86 מ״ל) בבת אחת. אלה הפסקים המקובלים; במקרה של ספק שאלו רב.</p></section>`, { back: '#brachot', nav: false });
  const draw = () => {
    const q = $('#fq').value;
    const list = q.trim() ? foodMatch(q) : FOODS.filter((f) => !cat || f.cat === cat);
    $('#foodl').innerHTML = list.length ? list.map(foodRow).join('') : `<p class="empty">לא מצאנו "${esc(q)}". נסו שם אחר, או שאלו רב.</p>`;
  };
  $('#fq').oninput = draw;
  draw();
}

/* ---------------- checking a backup file before anything from it is kept ----------------
   A backup may come from someone else, so nothing in it is trusted: only the app's own keys are taken,
   every value must have the expected shape and type, text is cut to size, and anything else is dropped.
   (Text is also escaped wherever it is shown.) */
const BK_MAX = 2e6;
const bkStr = (v, max) => typeof v === 'string' && v.length <= max;
const bkTxt = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, max) : '');
const bkNum = (v, lo, hi, def) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : def; };
const bkInt = (v, lo, hi, def) => { const n = bkNum(v, lo, hi, def); return Number.isInteger(n) ? n : def; };
const BK_ISO = /^\d{4}-\d{2}-\d{2}$/;
const BK_ID = /^[A-Za-z0-9_-]{1,24}$/;
const bkOne = (v, list, def) => (list.includes(v) ? v : def);
const bkArr = (v, max, fn) => (Array.isArray(v) ? v.slice(0, max).map(fn).filter((x) => x != null) : []);
function cleanSettings(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return {};
  const out = {};
  const learnKeys = LEARN.map((x) => x[0]);
  for (const [k, v] of Object.entries(o)) {
    switch (k) {
      // a city saved by its English name (the list was once translated in English mode) goes back to its Hebrew name
      case 'city': out.city = v === MYLOC || CITIES.some((c) => c[0] === v) ? v : ((CITIES.find((c) => tr(c[0]) === v) || [DEFAULTS.city])[0]); break;
      case 'purim': out.purim = bkOne(v, ['auto', '14', '15', 'both'], 'auto'); break;
      case 'chul': out.chul = v === true; break;
      case 'rt': out.rt = v === true; break;
      case 'atzmaut': out.atzmaut = v === true; break;
      case 'candleMin': out.candleMin = bkOne(String(v), ['auto', '18', '20', '22', '30', '40'], 'auto'); break;
      case 'clock': out.clock = bkOne(String(v), ['24', '12'], '24'); break;
      case 'nusach': out.nusach = bkOne(v, ['sefard', 'ashkenaz', 'edot'], 'sefard'); break;
      case 'lang': out.lang = bkOne(v, ['he', 'en'], 'he'); break;
      case 'gender': out.gender = bkOne(v, ['m', 'f'], 'm'); break;
      case 'hatima': out.hatima = bkOne(v, ['reg', 'har', 'both'], 'reg'); break;
      case 'quietKind': out.quietKind = bkOne(v, ['vib', 'dnd'], 'vib'); break;
      case 'menuOrder': out.menuOrder = bkArr(v, 80, (x) => (typeof x === 'string' && /^#[\w.-]{0,40}$/.test(x) ? x : null)); break;
      case 'megMode': out.megMode = bkOne(v, ['regular', 'taamim', 'tikkun'], 'regular'); break;
      case 'torahMode': if (bkStr(v, 20) && /^[a-z]+$/.test(v)) out.torahMode = v; break;
      case 'font': out.font = bkInt(v, 12, 48, DEFAULTS.font); break;
      case 'names': out.names = bkArr(v, 60, (x) => (typeof x === 'string' ? bkTxt(x, 80) : null)); break;
      case 'myPrayer': out.myPrayer = typeof v === 'string' ? v.slice(0, 1500) : ''; break;
      case 'learning': out.learning = bkArr(v, 20, (x) => (learnKeys.includes(x) ? x : null)); break;
      case 'prepItems': out.prepItems = bkArr(v, 30, (x) => (typeof x === 'string' && x.trim() ? bkTxt(x, 60) : null)); break;
      case 'notif': if (v && typeof v === 'object') { out.notif = {}; for (const n of Object.keys(NOTIF_DEF)) if (n in v) out.notif[n] = typeof v[n] === 'boolean' ? v[n] : bkNum(v[n], 0, 600, 0); } break;
      case 'checks': if (v && typeof v === 'object') { out.checks = {}; for (const n of ['mezuza', 'tefillin']) if (BK_ISO.test(v[n] || '')) out.checks[n] = v[n]; } break;
      case 'myLoc': if (v && typeof v === 'object') { const lat = bkNum(v.lat, -90, 90, null), lon = bkNum(v.lon, -180, 180, null); if (lat != null && lon != null) out.myLoc = { lat, lon, t: bkNum(v.t, 0, 1e14, 0) }; } break;
      case 'quietMin': if (v && typeof v === 'object') { out.quietMin = {}; for (const [a, b] of Object.entries(v).slice(0, 40)) if (/^[\w-]{1,30}$/.test(a)) out.quietMin[a] = bkInt(b, 0, 720, 30); } break;
      default:
        // other settings are simple switches and numbers
        if (!/^[A-Za-z]{1,20}$/.test(k)) break;
        if (typeof v === 'boolean') out[k] = v;
        else if (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e6) out[k] = v;
        else if (typeof v === 'string' && /^[\w.-]{0,20}$/.test(v)) out[k] = v;
    }
  }
  return out;
}
const CLEAN = {
  'siddur.settings': cleanSettings,
  'siddur.events': (v) => bkArr(v, 300, (e) => (e && BK_ID.test(e.id) ? { id: e.id, name: bkTxt(e.name, 60), type: bkOne(e.type, Object.keys(EV_TYPES), 'other'), d: bkInt(e.d, 1, 30, 1), m: bkInt(e.m, 1, 13, 1), leap: !!e.leap, y: bkInt(e.y, 0, 9999, 0) } : null)),
  'siddur.minyanim': (v) => bkArr(v, 60, (m) => (m && BK_ID.test(m.id) ? { id: m.id, name: bkTxt(m.name, 50), pr: bkOne(m.pr, Object.keys(MIN_PR), 'other'), mode: bkOne(m.mode, Object.keys(MIN_MODE), 'fixed'), time: /^\d{1,2}:\d{2}$/.test(m.time || '') ? m.time : '07:00', off: bkInt(m.off, 0, 300, 0), days: bkArr(m.days, 7, (d) => (Number.isInteger(d) && d >= 0 && d <= 6 ? d : null)), remind: bkInt(m.remind, 0, 120, 0) } : null)),
  'siddur.avel': (v) => bkArr(v, 30, (a) => (a && BK_ID.test(a.id) && BK_ISO.test(a.g || '') ? { id: a.id, name: bkTxt(a.name, 40), parent: bkTxt(a.parent, 40), g: a.g, after: !!a.after, rel: bkOne(a.rel, ['parent', 'other'], 'other') } : null)),
  'siddur.maaser': (v) => bkArr(v, 5000, (x) => (x && (x.k === 'in' || x.k === 'out') ? { t: bkInt(x.t, 0, 1e14, 0), k: x.k, v: bkNum(x.v, 0, 1e10, 0), n: bkTxt(x.n, 40) } : null)),
  'siddur.bookmarks': (v) => bkArr(v, 60, (b) => (b && /^#[\w.-]{0,60}$/.test(b.h) ? { h: b.h, t: bkTxt(b.t, 80), w: bkTxt(b.w, 60), y: bkNum(b.y, 0, 1, 0), d: bkInt(b.d, 0, 1e14, 0) } : null)),
  'siddur.learned': (v) => { const o = {}; if (v && typeof v === 'object' && !Array.isArray(v)) for (const k of LEARN.map((x) => x[0])) if (k in v) o[k] = bkArr(v[k], 1000, (d) => (BK_ISO.test(d) ? d : null)); return o; },
  'siddur.omer': (v) => { const o = {}; if (v && typeof v === 'object' && !Array.isArray(v)) for (const [y, l] of Object.entries(v)) if (/^\d{4}$/.test(y)) o[y] = bkArr(l, 49, (n) => (Number.isInteger(n) && n >= 1 && n <= 49 ? n : null)); return o; },
  'siddur.meat': (v) => bkNum(v, 0, 1e14, 0),
  'siddur.tour': () => 1,
};
// returns {key: text} of what may be stored, or null when the file is not a backup of this app
function cleanBackup(b) {
  if (!b || typeof b !== 'object' || b.app !== 'siddur' || !b.data || typeof b.data !== 'object' || Array.isArray(b.data)) return null;
  const out = {};
  for (const [k, raw] of Object.entries(b.data)) {
    if (typeof raw !== 'string' || raw.length > BK_MAX) continue;
    let v;
    try { v = JSON.parse(raw); } catch (e) { continue; }
    if (CLEAN[k]) out[k] = JSON.stringify(CLEAN[k](v));
    else if (/^siddur\.prep\.\d{4}-\d{2}-\d{2}$/.test(k)) out[k] = JSON.stringify(bkArr(v, 40, (n) => (Number.isInteger(n) && n >= 0 && n < 40 ? n : null)));
  }
  return out;
}

/* ---------------- backup: everything the app keeps on this phone ---------------- */
const SKIP_KEYS = new Set(['siddur.resume', 'siddur.updCheck', 'siddur.updSkip', 'siddur.seenVer']);
function backupText() {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith('siddur.') && !SKIP_KEYS.has(k)) data[k] = localStorage.getItem(k);
  }
  return JSON.stringify({ app: 'siddur', ver: APP_VER, at: new Date().toISOString(), data }, null, 1);
}
function makeBackup() {
  const text = backupText(), name = `siddur-backup-${dayKey(NOW())}.json`;
  if (NATIVE_APP && NATIVE_APP.backupSave) { try { NATIVE_APP.backupSave(name, text); return; } catch (e) { /* fall through */ } }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  toast('קובץ הגיבוי ירד');
}
window.__backupSaved = (ok) => toast(ok ? 'הגיבוי נשמר' : 'הגיבוי לא נשמר');
window.__restore = (text) => {
  let b = null;
  if (typeof text === 'string' && text.length <= 5e6) { try { b = JSON.parse(text); } catch (e) { b = null; } }
  const data = cleanBackup(b);
  if (!data || !Object.keys(data).length) { toast('זה לא קובץ גיבוי של הסידור'); return; }
  const n = Object.keys(data).length;
  const when = new Date(typeof b.at === 'string' ? b.at : NaN);
  const d = document.createElement('div');
  d.className = 'sheet-bg';
  d.innerHTML = `<div class="wn" role="dialog" aria-label="שחזור"><h2>לשחזר מהגיבוי?</h2><p class="hint">${isNaN(when) ? 'גיבוי' : `גיבוי מ-${esc(when.toLocaleString('he-IL'))}`} (${n} סוגי נתונים). ההגדרות, הסימניות, האירועים והמניינים שבטלפון יוחלפו במה שבגיבוי.</p><div class="wn-b"><button class="no" data-no>ביטול</button><button data-yes>לשחזר</button></div></div>`;
  d.onclick = (e) => {
    const yes = e.target.closest('[data-yes]');
    if (yes) {
      Object.keys(localStorage).filter((k) => k.startsWith('siddur.') && !SKIP_KEYS.has(k)).forEach((k) => localStorage.removeItem(k));
      Object.entries(data).forEach(([k, v]) => localStorage.setItem(k, v));
      location.hash = '#home'; location.reload(); return;
    }
    if (e.target === d || e.target.closest('[data-no]')) d.remove();
  };
  document.body.appendChild(d);
};
function openBackup() {
  if (NATIVE_APP && NATIVE_APP.backupOpen) { try { NATIVE_APP.backupOpen(); return; } catch (e) { /* fall through */ } }
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => { const f = inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => window.__restore(String(r.result)); r.readAsText(f); };
  inp.click();
}

/* ---------------- mourning: shloshim, eleven months of Kaddish, the yahrzeit ---------------- */
const AVEL_K = 'siddur.avel';
const avelList = () => { try { return JSON.parse(localStorage.getItem(AVEL_K) || '[]'); } catch (e) { return []; } };
const saveAvel = (l) => { try { localStorage.setItem(AVEL_K, JSON.stringify(l)); } catch (e) { /* storage off */ } };
const avelHd = (a) => { const [y, m, d] = a.g.split('-').map(Number); const h = new HDate(new Date(y, m - 1, d, 12)); return a.after ? h.next() : h; };
// the same day of the month, k Hebrew months later (Adar I and II count as two months)
function monthsLater(hd, k) {
  let f = new HDate(1, hd.getMonth(), hd.getFullYear());
  for (let i = 0; i < k; i++) f = new HDate(f.abs() + f.daysInMonth());
  return new HDate(Math.min(hd.getDate(), f.daysInMonth()), f.getMonth(), f.getFullYear());
}
function avelInfo(a, today) {
  const hd = avelHd(a);
  const day = today.abs() - hd.abs() + 1;
  const shiva = new HDate(hd.abs() + 6);
  const shloshim = new HDate(hd.abs() + 29);
  const kaddish = new HDate(monthsLater(hd, 11).abs() - 1);
  const year12 = monthsLater(hd, 12);
  const yahr = new HDate(hd.getDate(), hd.getMonth(), hd.getFullYear() + 1);
  return { hd, day, shiva, shloshim, kaddish, year12, yahr };
}
const gdate = (h) => h.greg().toLocaleDateString('he-IL');
const HEB_FINAL = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
const nameLetters = (n) => [...noNikud(n || '')].map((c) => HEB_FINAL[c] || c).filter((c) => ALEPH_BET.includes(c));
function renderAvel() {
  const today = nowHDate(S.city, NOW()).hd;
  const list = avelList();
  page('אבלות וקדיש', `${list.map((a) => {
    const x = avelInfo(a, today);
    const row = (t, h, done) => `<div class="crow${done ? ' past' : ''}"><span>${t}</span><small>${hebDate(h)} · ${gdate(h)}</small></div>`;
    return `<section class="card avel"><h2>${esc(a.name)}${a.parent ? ` <small>${esc(a.parent)}</small>` : ''}</h2>
      <p class="big">${x.day > 0 ? `היום ה-${x.day} מהפטירה` : ''}</p>
      ${row('יום הפטירה', x.hd, true)}
      ${row('סוף השבעה', x.shiva, today.abs() > x.shiva.abs())}
      ${row('סוף השלושים', x.shloshim, today.abs() > x.shloshim.abs())}
      ${a.rel === 'parent' ? row('קדיש: סוף 11 חודשים', x.kaddish, today.abs() > x.kaddish.abs()) + row('סוף 12 חודשי אבלות', x.year12, today.abs() >= x.year12.abs()) : ''}
      ${row('יארצייט ראשון', x.yahr, today.abs() > x.yahr.abs())}
      <div class="grid2"><a class="qbtn" href="#azkara-${a.id}">תהילים ומשניות לעילוי נשמתו</a><button type="button" class="qbtn" data-adel="${a.id}">מחיקה</button></div></section>`;
  }).join('')}
    <section class="card form"><h2>${list.length ? 'הוספת נפטר' : 'לעילוי נשמת'}</h2>
      <label>שם הנפטר<input id="av-name" placeholder="למשל: אברהם" maxlength="40"></label>
      <label>בן / בת (שם האב, לאל מלא רחמים)<input id="av-par" placeholder="למשל: בן יצחק" maxlength="40"></label>
      <div class="seg" role="group" aria-label="סוג התאריך"><button type="button" data-dk="h" class="on">תאריך עברי</button><button type="button" data-dk="g">תאריך לועזי</button></div>
      <div id="av-hd"><label>יום הפטירה (עברי)<span class="cv-h"><select id="av-d">${Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}" ${i + 1 === today.getDate() ? 'selected' : ''}>${S.lang === 'en' ? i + 1 : gematriya(i + 1)}</option>`).join('')}</select><select id="av-m"></select><select id="av-y">${Array.from({ length: 40 }, (_, i) => today.getFullYear() - i).map((y) => `<option value="${y}">${S.lang === 'en' ? y : gematriya(y).replace(/^ה׳?/, '')}</option>`).join('')}</select></span></label></div>
      <div id="av-gd" hidden><label>יום הפטירה (לועזי)<input type="date" id="av-g" value="${dayKey(NOW())}"></label>
      <label class="sw"><span>הפטירה הייתה אחרי השקיעה</span><input type="checkbox" id="av-after"></label></div>
      <label class="sw"><span>אבלות על אב או אם (קדיש 11 חודשים)</span><input type="checkbox" id="av-par1" checked></label>
      <p class="cv-out" id="av-h"></p>
      <button type="button" class="omer-btn on" id="av-save">שמירה</button>
      <p class="hint">היארצייט יתווסף לאירועים שלכם בלוח, עם תזכורת. השבעה והשלושים נמנים מיום הקבורה; כאן הם מחושבים מיום הפטירה. מנהגי הקדיש והאבלות שונים; שאלו רב.</p></section>`, { back: '#home', nav: false });
  let kind = 'h';
  const MNA = [[months.TISHREI, 'תשרי'], [months.CHESHVAN, 'חשוון'], [months.KISLEV, 'כסלו'], [months.TEVET, 'טבת'], [months.SHVAT, 'שבט'], [months.ADAR_I, 'אדר'], [months.ADAR_II, 'אדר ב׳'], [months.NISAN, 'ניסן'], [months.IYYAR, 'אייר'], [months.SIVAN, 'סיוון'], [months.TAMUZ, 'תמוז'], [months.AV, 'אב'], [months.ELUL, 'אלול']];
  const fillM = () => {
    const y = +$('#av-y').value, leap = HDate.isLeapYear(y), cur = +$('#av-m').value || today.getMonth();
    $('#av-m').innerHTML = MNA.filter(([v]) => leap || v !== months.ADAR_II).map(([v, t]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${leap && v === months.ADAR_I ? 'אדר א׳' : t}</option>`).join('');
  };
  // the chosen date as {g, after}: a Hebrew date is kept as the civil day on which it falls
  const picked = () => {
    if (kind === 'g') { const g = $('#av-g').value; return g ? { g, after: $('#av-after').checked } : null; }
    const y = +$('#av-y').value, m = +$('#av-m').value, d = Math.min(+$('#av-d').value, HDate.daysInMonth(m, y));
    return { g: dayKey(new HDate(d, m, y).greg()), after: false };
  };
  const show = () => {
    const p = picked();
    if (!p) return;
    const h = avelHd(p);
    $('#av-h').textContent = (kind === 'h' ? 'התאריך הלועזי: ' + gdate(h) : 'התאריך העברי: ' + hebDate(h)) + (h.abs() > today.abs() ? ' – התאריך עוד לא הגיע' : '');
  };
  fillM();
  $('#av-y').onchange = () => { fillM(); show(); };
  ['#av-d', '#av-m', '#av-after'].forEach((k) => { $(k).onchange = show; });
  $('#av-g').oninput = show;
  document.querySelectorAll('[data-dk]').forEach((b) => { b.onclick = () => {
    kind = b.dataset.dk;
    document.querySelectorAll('[data-dk]').forEach((x) => x.classList.toggle('on', x === b));
    $('#av-hd').hidden = kind !== 'h'; $('#av-gd').hidden = kind !== 'g'; show();
  }; });
  show();
  $('#av-save').onclick = () => {
    const name = $('#av-name').value.trim();
    const p = picked();
    if (!name || !p) { toast('כתבו שם ותאריך'); return; }
    if (avelHd(p).abs() > today.abs()) { toast('התאריך עוד לא הגיע'); return; }
    const a = { id: Date.now().toString(36), name, parent: $('#av-par').value.trim(), g: p.g, after: p.after, rel: $('#av-par1').checked ? 'parent' : 'other' };
    saveAvel([...avelList(), a]);
    const hd = avelHd(a);
    saveEvents([...myEvents(), { id: 'av' + a.id, name: a.name, type: 'yahr', d: hd.getDate(), m: hd.getMonth(), leap: HDate.isLeapYear(hd.getFullYear()), y: hd.getFullYear() }]);
    scheduleReminders(); toast('נשמר. יהי זכרו ברוך'); renderAvel();
  };
  $('main').onclick = (e) => {
    const d = e.target.closest('[data-adel]');
    if (!d) return;
    saveAvel(avelList().filter((a) => a.id !== d.dataset.adel));
    saveEvents(myEvents().filter((x) => x.id !== 'av' + d.dataset.adel));
    scheduleReminders(); renderAvel();
  };
}

/* ---------------- maaser kesafim ---------------- */
const MAASER_K = 'siddur.maaser';
const maaserList = () => { try { return JSON.parse(localStorage.getItem(MAASER_K) || '[]'); } catch (e) { return []; } };
const nis = (v) => '₪' + Math.round(v).toLocaleString('he-IL');
function renderMaaser() {
  const l = maaserList();
  const pct = +S.maaserPct || 10;
  const inc = l.filter((x) => x.k === 'in').reduce((a, x) => a + x.v, 0);
  const out = l.filter((x) => x.k === 'out').reduce((a, x) => a + x.v, 0);
  const owe = inc * pct / 100 - out;
  page('מעשר כספים', `<section class="card maaser">
      <div class="mrow"><span>הכנסות</span><b>${nis(inc)}</b></div>
      <div class="mrow"><span>${pct === 20 ? 'חומש' : 'מעשר'} (${pct}%)</span><b>${nis(inc * pct / 100)}</b></div>
      <div class="mrow"><span>נתתי</span><b>${nis(out)}</b></div>
      <div class="mrow tot ${owe > 0 ? 'owe' : 'ok'}"><span>${owe > 0 ? 'נשאר לתת' : 'נתתם יותר (זכות)'}</span><b>${nis(Math.abs(owe))}</b></div></section>
    <section class="card form"><h2>רישום</h2>
      <label>סכום<input type="number" id="ms-v" inputmode="decimal" min="0" placeholder="₪"></label>
      <label>הערה<input id="ms-n" maxlength="40" placeholder="למשל: משכורת, תרומה לישיבה"></label>
      <div class="grid2"><button type="button" class="qbtn" data-mk="in">+ הכנסה</button><button type="button" class="qbtn" data-mk="out">+ נתתי צדקה</button></div>
      <label>אחוז<select id="ms-p"><option value="10" ${pct === 10 ? 'selected' : ''}>מעשר – 10%</option><option value="20" ${pct === 20 ? 'selected' : ''}>חומש – 20%</option></select></label></section>
    <section class="card"><h2>היסטוריה</h2>${l.slice().reverse().slice(0, 60).map((x) => `<div class="crow"><span class="${x.k}">${x.k === 'in' ? 'הכנסה' : 'צדקה'} · ${nis(x.v)}${x.n ? ' · ' + esc(x.n) : ''}</span><small>${new Date(x.t).toLocaleDateString('he-IL')}</small><button type="button" class="xbtn" data-mdl="${x.t}" aria-label="מחיקה">✕</button></div>`).join('') || '<p class="empty">עוד אין רישומים.</p>'}</section>
    <p class="hint">הנתונים נשמרים רק בטלפון. כדאי לגבות מדי פעם (הגדרות ← גיבוי).</p>`, { back: '#home', nav: false });
  const sv = (x) => { try { localStorage.setItem(MAASER_K, JSON.stringify(x)); } catch (e) { /* storage off */ } };
  $('main').onclick = (e) => {
    const b = e.target.closest('[data-mk]');
    if (b) { const v = parseFloat($('#ms-v').value); if (!(v > 0)) { toast('כתבו סכום'); return; } sv([...maaserList(), { t: Date.now(), k: b.dataset.mk, v, n: $('#ms-n').value.trim() }]); renderMaaser(); return; }
    const d = e.target.closest('[data-mdl]');
    if (d) { sv(maaserList().filter((x) => String(x.t) !== d.dataset.mdl)); renderMaaser(); }
  };
  $('#ms-p').onchange = (e) => { S.maaserPct = +e.target.value; save(); renderMaaser(); };
}

/* ---------------- once-a-year (and once-a-month) reminders ---------------- */
// Yom Kippur Katan: the day before Rosh Chodesh, moved to Thursday when that day is Friday or Shabbat;
// not before Rosh Chodesh Tishrei, Cheshvan, Tevet or Iyar
function ykkFor(date) {
  for (let k = 1; k <= 3; k++) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + k, 12);
    const hd = new HDate(d);
    const first = hd.getDate() === 30 || (hd.getDate() === 1 && new HDate(hd.abs() - 1).getDate() !== 30);
    if (!first) continue;
    const month = hd.getDate() === 30 ? new HDate(hd.abs() + 1).getMonth() : hd.getMonth();
    if ([months.TISHREI, months.CHESHVAN, months.TEVET, months.IYYAR].includes(month)) return false;
    const erev = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 12);
    while (erev.getDay() === 5 || erev.getDay() === 6) erev.setDate(erev.getDate() - 1);
    return dayKey(erev) === dayKey(date);
  }
  return false;
}
const CHECK_YEARS = 3.5;
const nextCheck = (iso) => { if (!iso) return null; const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1 + 42, d, 10); };

/* ---------------- a standing notification with the next zman (Android) ---------------- */
function ongoingData(now) {
  const LBL = ['סוף זמן ק״ש (גר״א)', 'סוף זמן תפילה (גר״א)', 'חצות היום', 'הדלקת נרות', 'שקיעה', 'צאת הכוכבים'];
  const SH = S.lang === 'en' ? { 'סוף זמן ק״ש (גר״א)': 'End of Shema', 'סוף זמן תפילה (גר״א)': 'End of Shacharit', 'חצות היום': 'Midday', 'הדלקת נרות': 'Candle lighting', 'שקיעה': 'Sunset', 'צאת הכוכבים': 'Nightfall' } : { 'סוף זמן ק״ש (גר״א)': 'סוף זמן ק״ש', 'סוף זמן תפילה (גר״א)': 'סוף זמן תפילה' };
  const ong = [], quiet = [];
  const walled = cityInfo(S.city).walled;
  for (let k = -1; k < 8; k++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, 12);
    const z = zmanim(S.city, date);
    const t = (l) => { const i = z.list.findIndex(([x]) => x === l); return i >= 0 && z.times[i] && !isNaN(z.times[i]) ? z.times[i].getTime() : null; };
    for (const l of LBL) { const v = t(l); if (v) ong.push([SH[l] || l, v]); }
    // quiet from candle lighting to the end of Shabbat or the festival
    const candle = t('הדלקת נרות');
    if (candle) {
      let e = date;
      for (let j = 1; j < 4; j++) {
        const nd = new Date(date.getFullYear(), date.getMonth(), date.getDate() + j, 12);
        const rest = nd.getDay() === 6 || dayCtx(new HDate(nd), { walled, purim: S.purim, nusach: S.nusach }).yomtov;
        if (!rest) break;
        e = nd;
      }
      const ze = zmanim(S.city, e);
      const i = ze.list.findIndex(([x]) => x === 'צאת השבת / החג');
      quiet.push([candle - 60000, i >= 0 ? ze.times[i].getTime() : candle + 26 * 3600e3]);
    }
  }
  ong.sort((a, b) => a[1] - b[1]);
  return { ong, quiet };
}

/* ---------------- the festivals' weekday parts: Pesach eve, Sukkot, Chanukah, Purim ---------------- */
// Hoshanot for day n of Sukkot (1 = the first day, 7 = Hoshana Rabba)
const HOSH_ORDER = { // by the weekday of the first day (Nusach Sefard)
  1: ['למען אמתך', 'אבן שתיה', 'אערוך שועי', 'אום אני חומה', 'אל למושעות', 'אום נצורה'],
  2: ['למען אמתך', 'אבן שתיה', 'אערוך שועי', 'אל למושעות', 'אום נצורה', 'אדון המושיע'],
  4: ['למען אמתך', 'אבן שתיה', 'אום נצורה', 'אערוך שועי', 'אל למושעות', 'אדון המושיע'],
  6: ['אום נצורה', 'למען אמתך', 'אערוך שועי', 'אבן שתיה', 'אל למושעות', 'אדון המושיע'],
};
const ASH_HOSH = ['First Day of Sukkot', 'Second Day of Sukkot', 'Third Day of Sukkot', 'Fourth Day of Sukkot', 'Fifth Day of Sukkot', 'Sixth Day of Sukkot'];
function sukkotDay(hd) { return hd.getMonth() === months.TISHREI && hd.getDate() >= 15 && hd.getDate() <= 21 ? hd.getDate() - 14 : 0; }
async function renderHoshanot(arg) {
  const today = nowHDate(S.city, NOW()).hd;
  const n = +arg || sukkotDay(today) || 1;
  const first = new HDate(15, months.TISHREI, (sukkotDay(today) ? today : new HDate(15, months.TISHREI, today.getFullYear())).getFullYear());
  const dayDate = new HDate(first.abs() + n - 1);
  const shabbat = dayDate.getDay() === 6;
  const chips = [1, 2, 3, 4, 5, 6, 7].map((k) => `<a class="chip${k === n ? ' on' : ''}" href="#hoshanot-${k}">${k === 7 ? 'הושענא רבה' : 'יום ' + gematriya(k)}</a>`).join('');
  page('הושענות', `<div class="chips">${chips}</div><p class="loading">טוען…</p>`, { back: '#moadim', nav: false, cls: 'reading' });
  const ctx = dayCtx(dayDate, { walled: cityInfo(S.city).walled, purim: S.purim, nusach: S.nusach });
  let segs = [], note = '';
  if (S.nusach === 'ashkenaz') {
    const ash = await load('ashkenaz');
    const H = getPath(ash, ['Festivals', 'Sukkot', "Hosha'anot"]) || {};
    segs = flatten(n === 7 ? H["Hosha'ana Rabba"] : shabbat ? H['For Shabbat Chol Hamoed'] : H[ASH_HOSH[n - 1]] || []);
    note = S.lang === 'en' ? 'Nusach Ashkenaz' : 'נוסח אשכנז';
  } else {
    const sf = await load('sefard');
    if (n === 7) segs = flatten(getPath(sf, ['Sukkot', 'Hoshana Rabba']) || []);
    else {
      const seq = HOSH_ORDER[first.getDay()] || HOSH_ORDER[1];
      const name = seq[n - 1];
      if (name === 'אום נצורה') segs = flatten(getPath(sf, ['Sukkot', 'Sabbath']) || []);
      else {
        const all = flatten(getPath(sf, ['Sukkot', 'First Day & Chol HaMoed']) || []);
        const key = noNikud(strip(name)).split(' ')[0];
        const start = all.findIndex((x, i) => i > 5 && noNikud(strip(x)).replace(/^\s+/, '').startsWith(key));
        segs = all.slice(0, 6).concat(start > 0 ? all.slice(start, start + 4) : []).concat(all.slice(-1));
      }
      note = S.lang === 'en' ? `Nusach Sefard · today: ${name}` : `נוסח ספרד · היום: ${name}`;
    }
  }
  $('main').innerHTML = `<div class="chips">${chips}</div><p class="hint">${hebDate(dayDate)}${shabbat ? (S.lang === 'en' ? ' · Shabbat' : ' · שבת') : ''} · ${esc(note)}</p>` + (segs.length ? itemsToHtml(renderSegments(segs, ctx, S, {})) : '<p class="empty">לא נמצא נוסח להושענות של היום הזה.</p>');
}
// erev Yom Tov that needs an Eruv Tavshilin: a festival on Friday (or Thursday and Friday) right before Shabbat
function needsEruv(hd) {
  const yt = (h) => dayCtx(h, { nusach: S.nusach }).yomtov;
  if (yt(hd)) return false;
  let d = hd.next();
  if (!yt(d)) return false;
  while (yt(d) && d.getDay() !== 5) d = d.next();
  return d.getDay() === 5 && yt(d);
}
function nextErevPesach() {
  const t = nowHDate(S.city, NOW()).hd;
  let e = new HDate(14, months.NISAN, t.getFullYear());
  if (e.abs() < t.abs()) e = new HDate(14, months.NISAN, t.getFullYear() + 1);
  return e;
}
function renderMoadim() {
  const today = nowHDate(S.city, NOW()).hd;
  const ep = nextErevPesach();
  const ct = chametzTimes(S.city, ep.greg());
  // when 14 Nisan is Shabbat, the search is on Thursday night and the burning on Friday morning
  const bedikaNight = ep.getDay() === 6 ? new HDate(ep.abs() - 1) : ep;
  const row = (h, ic, c, t, sub) => `<a class="row" href="${h}" style="--c:${COL[c][0]};--t:${COL[c][1]}"><span class="ri">${icon(ic, 18)}</span><span class="rl">${t}</span>${sub ? `<span class="rv">${sub}</span>` : ''}</a>`;
  page('חגים ומועדים', `
    <section class="card"><h2>${icon('leaf', 18)} ערב פסח</h2>
      ${row('#s-bedika', 'search', 'amber', 'בדיקת חמץ', `ליל ${hebDate(bedikaNight).replace(/\s*תש.*$/, '')}`)}
      ${row('#s-biur', 'flame', 'red', 'ביעור חמץ וביטול', hebDate(ep.getDay() === 6 ? new HDate(ep.abs() - 1) : ep).replace(/\s*תש.*$/, ''))}
      ${row('#s-korban', 'scroll', 'blue', 'סדר קרבן פסח', 'אחרי מנחה')}
      ${ct ? `<div class="crow"><span>סוף זמן אכילת חמץ</span><b>${hhmm(ct.eatMga)} · ${hhmm(ct.eatGra)}</b></div><div class="crow"><span>סוף זמן ביעור</span><b>${hhmm(ct.burnMga)} · ${hhmm(ct.burnGra)}</b></div><p class="hint">${hebDate(ep)} (${ep.greg().toLocaleDateString('he-IL')}) · מג״א · גר״א · ${esc(placeName())}</p>` : ''}
      ${row('#s-nasi', 'scroll', 'green', 'פרשת הנשיא', 'א׳–י״ב בניסן')}
      ${row('#mechira', 'list', 'teal', 'מכירת חמץ', 'כדאי לסדר עד כמה ימים לפני')}</section>
    <section class="card"><h2>${icon('leaf', 18)} סוכות</h2>
      ${row('#s-sukkah', 'home', 'green', 'כניסה לסוכה ואושפיזין')}
      ${row('#s-lulav', 'leaf', 'green', 'נטילת לולב')}
      ${row('#hoshanot', 'scroll', 'blue', 'הושענות', sukkotDay(today) ? 'של היום' : 'לפי יום')}
      ${row('#hoshanot-7', 'scroll', 'indigo', 'הושענא רבה')}</section>
    <section class="card"><h2>${icon('candles', 18)} ועוד</h2>
      ${row('#s-eruv', 'plate', 'orange', 'עירוב תבשילין', 'כשחג חל ביום שישי')}
      ${row('#s-chanukah', 'candles', 'blue', 'הדלקת נרות חנוכה')}
      ${row('#megillot', 'scroll', 'orange', 'מגילת אסתר ומגילות')}</section>
    <p class="hint">תפילות שבת וחג (קידוש, ליל הסדר, תיקון ליל שבועות) לא נמצאות בסידור, כי לא משתמשים בו בשבת ובחג.</p>`, { back: '#menu', nav: false });
}

/* ---------------- Hebrew calendar: one month at a time ---------------- */
function renderCalendar(arg) {
  const off = parseInt(arg, 10) || 0;
  const now = NOW();
  const today = nowHDate(S.city, now).hd;
  // move whole Hebrew months from this one
  let m = new HDate(1, today.getMonth(), today.getFullYear());
  for (let k = 0; k < Math.abs(off); k++) m = off > 0 ? new HDate(m.abs() + m.daysInMonth()) : new HDate(1, new HDate(m.abs() - 1).getMonth(), new HDate(m.abs() - 1).getFullYear());
  const EN = S.lang === 'en';
  const num = (d) => (EN ? String(d) : gematriya(d));
  const info = monthInfo(m.getFullYear(), m.getMonth(), EN ? 'en' : 'he-x-NoNikud');
  const title = EN ? `${m.getMonthName()} ${m.getFullYear()}` : m.renderGematriya(true).replace(/^\S+\s+/, '').replace(/\s*תש/, ' תש');
  const g0 = info.first.greg(), g1 = new HDate(info.first.abs() + info.len - 1).greg();
  const loc = EN ? 'en-US' : 'he-IL';
  const gtitle = g0.toLocaleDateString(loc, { month: 'long' }) + (g0.getMonth() !== g1.getMonth() ? '–' + g1.toLocaleDateString(loc, { month: 'long' }) : '') + ' ' + g1.getFullYear();
  let cells = '';
  for (let i = 0; i < info.dow0; i++) cells += '<span class="cd empty"></span>';
  for (let d = 1; d <= info.len; d++) {
    const hd = new HDate(d, m.getMonth(), m.getFullYear());
    const ev = info.days[d] || [];
    const mine = eventsOn(hd);
    const kinds = [...new Set(ev.map((e) => e.kind))].filter((k) => k !== 'parsha').concat(mine.length ? ['mine'] : []);
    const isToday = hd.abs() === today.abs();
    const sat = hd.getDay() === 6;
    cells += `<button class="cd${isToday ? ' today' : ''}${sat ? ' sat' : ''}${kinds.includes('chag') ? ' chag' : ''}" data-d="${d}"><b>${num(d)}</b><small>${hd.greg().getDate()}</small>${kinds.length ? `<i>${kinds.map((k) => `<em class="k-${k}"></em>`).join('')}</i>` : ''}</button>`;
  }
  for (let d = 1; d <= info.len; d++) {
    const mine = eventsOn(new HDate(d, m.getMonth(), m.getFullYear()));
    if (mine.length) (info.days[d] = info.days[d] || []).push(...mine.map((x) => ({ t: eventLabel(x, m.getFullYear()).replace(/&[^;]+;/g, ''), kind: 'mine', id: x.id })));
  }
  const list = Object.entries(info.days).sort((a, b) => a[0] - b[0]).map(([d, ev]) => `<div class="crow" data-d="${d}"><b>${num(+d)}</b><span>${ev.map((e) => `<span class="k-${e.kind}">${esc(e.t)}</span>`).join(' · ')}</span></div>`).join('');
  page('לוח שנה', `<div class="cnav"><a href="#calendar-${off - 1}">→ חודש קודם</a>${off ? '<a href="#calendar">היום</a>' : '<span></span>'}<a href="#calendar-${off + 1}">חודש הבא ←</a></div>
    <section class="card cal"><h2>${title}<small>${gtitle}</small></h2>
      <div class="cgrid">${['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'שבת'].map((x) => `<span class="ch">${x}</span>`).join('')}${cells}</div>
      <div id="cday" class="cday" hidden></div></section>
    <section class="card"><h2>בחודש הזה</h2>${list || '<p class="empty">אין אירועים מיוחדים</p>'}</section>
    <section class="card"><h2>האירועים שלי</h2>${myEvents().map((x) => { const hy = today.getFullYear(); let nx = eventDate(x, hy); if (nx.abs() < today.abs()) nx = eventDate(x, hy + 1); return `<div class="crow"><span>${eventLabel(x, nx.getFullYear())}</span><small>${hebDate(nx).replace(/\s*תש.*$/, '')} · ${nx.greg().toLocaleDateString('he-IL')}</small><button type="button" class="xbtn" data-evdel="${x.id}" aria-label="מחיקה">✕</button></div>`; }).join('') || '<p class="empty">אין עדיין. בחרו יום בלוח ולחצו "הוספת אירוע".</p>'}</section>
    <section class="card form"><h2>ממיר תאריכים</h2>
      <label>תאריך לועזי<input type="date" id="cv-g" value="${dayKey(now)}"></label><p class="cv-out" id="cv-go"></p>
      <label>תאריך עברי<span class="cv-h"><select id="cv-d">${Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}" ${i + 1 === today.getDate() ? 'selected' : ''}>${num(i + 1)}</option>`).join('')}</select><select id="cv-m"></select><input type="number" id="cv-y" value="${today.getFullYear()}" min="3800" max="6000"></span></label><p class="cv-out" id="cv-ho"></p>
    </section>`, { back: '#home', nav: 'home' });
  const MN = [[months.TISHREI, 'תשרי'], [months.CHESHVAN, 'חשוון'], [months.KISLEV, 'כסלו'], [months.TEVET, 'טבת'], [months.SHVAT, 'שבט'], [months.ADAR_I, 'אדר'], [months.ADAR_II, 'אדר ב׳'], [months.NISAN, 'ניסן'], [months.IYYAR, 'אייר'], [months.SIVAN, 'סיוון'], [months.TAMUZ, 'תמוז'], [months.AV, 'אב'], [months.ELUL, 'אלול']];
  const fillMonths = () => {
    const hy = +$('#cv-y').value || today.getFullYear(), leap = HDate.isLeapYear(hy), cur = +$('#cv-m').value || today.getMonth();
    $('#cv-m').innerHTML = MN.filter(([v]) => leap || v !== months.ADAR_II).map(([v, t]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${leap && v === months.ADAR_I ? 'אדר א׳' : t}</option>`).join('');
  };
  const conv = () => {
    const g = $('#cv-g').value;
    if (g) { const [y, mo, d] = g.split('-').map(Number); const dt = new Date(y, mo - 1, d, 12); $('#cv-go').textContent = EN ? `${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Shabbat'][dt.getDay()]} · ${hebDate(new HDate(dt))} (after sunset: ${hebDate(new HDate(dt).next())})` : `יום ${DOW[dt.getDay()]} · ${hebDate(new HDate(dt))} (ואחרי השקיעה: ${hebDate(new HDate(dt).next())})`; }
    try {
      const hy = +$('#cv-y').value, hm = +$('#cv-m').value, hdd = Math.min(+$('#cv-d').value, HDate.daysInMonth(hm, hy));
      const x = new HDate(hdd, hm, hy), gd = x.greg();
      $('#cv-ho').textContent = EN ? `${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Shabbat'][gd.getDay()]} · ${gd.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })} (from sunset the day before)` : `יום ${DOW[gd.getDay()]} · ${gd.toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' })} (מהשקיעה של היום הקודם)`;
    } catch (e) { $('#cv-ho').textContent = ''; }
  };
  fillMonths(); conv();
  $('#cv-g').oninput = conv; $('#cv-d').onchange = conv; $('#cv-m').onchange = conv; $('#cv-y').oninput = () => { fillMonths(); conv(); };
  const show = (d) => {
    const hd = new HDate(+d, m.getMonth(), m.getFullYear());
    const g = hd.greg();
    const civilToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dayOff = Math.round((new Date(g.getFullYear(), g.getMonth(), g.getDate()) - civilToday) / 86400000);
    const ev = info.days[d] || [];
    document.querySelectorAll('.cd.sel').forEach((x) => x.classList.remove('sel'));
    const c = $(`.cd[data-d="${d}"]`); if (c) c.classList.add('sel');
    const box = $('#cday');
    box.hidden = false;
    box.innerHTML = `<b>${EN ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Shabbat'][hd.getDay()] : 'יום ' + DOW[hd.getDay()]} · ${hebDate(hd)}</b><small>${g.toLocaleDateString(loc)}</small>${ev.map((e) => `<p class="k-${e.kind}">${esc(e.t)}</p>`).join('')}<a href="#zmanim-${dayOff}">זמני היום הזה ←</a>
      <details class="evadd"><summary>+ הוספת אירוע ביום הזה</summary>
        <input id="ev-name" placeholder="שם (למשל: יום הולדת לשרה)" maxlength="60">
        <select id="ev-type">${Object.entries(EV_TYPES).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select>
        <label class="sw"><span>לספור שנים מהשנה הזאת</span><input type="checkbox" id="ev-year"></label>
        <button type="button" class="omer-btn on" id="ev-save">שמירה</button>
        <small>האירוע יחזור כל שנה באותו תאריך עברי.</small></details>`;
    $('#ev-save').onclick = () => {
      const name = $('#ev-name').value.trim();
      if (!name) { toast('כתבו שם לאירוע'); return; }
      const l = myEvents();
      l.push({ id: Date.now().toString(36), name, type: $('#ev-type').value, d: hd.getDate(), m: hd.getMonth(), leap: HDate.isLeapYear(hd.getFullYear()), y: $('#ev-year').checked ? hd.getFullYear() : 0 });
      saveEvents(l); scheduleReminders(); toast('האירוע נשמר');
      renderCalendar(arg); const c = $(`.cd[data-d="${d}"]`); if (c) c.click();
    };
  };
  $('main').onclick = (e) => {
    const del = e.target.closest('[data-evdel]');
    if (del) { saveEvents(myEvents().filter((x) => x.id !== del.dataset.evdel)); scheduleReminders(); toast('האירוע נמחק'); renderCalendar(arg); return; }
    const t = e.target.closest('[data-d]'); if (t && !e.target.closest('.cday')) show(t.dataset.d);
  };
  if (!off) show(today.getDate());
}

/* ---------------- the Omer: "I counted tonight" ---------------- */
const OMK = 'siddur.omer';
const omerDone = (hy, n) => { try { return (JSON.parse(localStorage.getItem(OMK) || '{}')[hy] || []).includes(n); } catch (e) { return false; } };
function setOmer(hy, n, on) {
  let all = {};
  try { all = JSON.parse(localStorage.getItem(OMK) || '{}'); } catch (e) { all = {}; }
  const set = new Set(all[hy] || []);
  if (on) set.add(n); else set.delete(n);
  all[hy] = [...set].sort((a, b) => a - b);
  try { localStorage.setItem(OMK, JSON.stringify(all)); } catch (e) { /* storage off */ }
  // tonight's reminder is no longer needed
  if (on) { try { NATIVE_APP && NATIVE_APP.cancelReminder && NATIVE_APP.cancelReminder(`omer-${hy}-${n}`); } catch (e) { /* older app */ } }
}
function omerButton(hd, n) {
  const hy = hd.getFullYear();
  const done = omerDone(hy, n);
  const count = (() => { try { return (JSON.parse(localStorage.getItem(OMK) || '{}')[hy] || []).length; } catch (e) { return 0; } })();
  return `<div class="omer-box"><button class="omer-btn${done ? ' on' : ''}" data-omer="${hy}:${n}">${done ? '✓ ספרתי הלילה' : 'סמנו: ספרתי הלילה'} · ${n} לעומר</button><small>סימנתם ${count} מתוך ${n} ימים${count < n ? '' : ' – כל הימים עד עכשיו'}</small></div>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-omer]');
  if (!b) return;
  const [hy, n] = b.dataset.omer.split(':').map(Number);
  setOmer(hy, n, !omerDone(hy, n));
  b.closest('.omer-box').outerHTML = omerButton(new HDate(1, months.NISAN, hy), n);
  toast(omerDone(hy, n) ? 'נרשם: ספרתם הלילה' : 'הסימון בוטל');
});

/* ---------------- reminders (Android app only) ---------------- */
const NOTIF_DEF = { mincha: 0, omer: false, chanukah: false, candles: 0, yahrzeit: false, prep: 0, annual: false };
const notifOn = () => Object.values({ ...NOTIF_DEF, ...(S.notif || {}) }).some(Boolean) || !!meatEnd() || myEvents().length > 0 || myMinyanim().some((m) => m.remind);
function scheduleReminders() {
  const n = NATIVE_APP;
  if (!n || !n.schedule) return;
  const cfg = { ...NOTIF_DEF, ...(S.notif || {}) };
  const out = [];
  const now = NOW();
  const tm = (d) => fmtTime(d);
  for (let k = 0; k < 14; k++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, 12);
    const z = zmanim(S.city, date);
    const at = (label) => { const i = z.list.findIndex(([l]) => l === label); return i >= 0 ? z.times[i] : null; };
    const sunset = at('שקיעה'), tzeit = at('צאת הכוכבים'), candle = at('הדלקת נרות'), motzash = at('צאת השבת / החג');
    const hd = new HDate(date);
    const eve = dayCtx(hd.next(), { walled: cityInfo(S.city).walled, purim: S.purim, nusach: S.nusach });
    const isRest = (h) => h.getDay() === 6 || dayCtx(h, { walled: cityInfo(S.city).walled, purim: S.purim, nusach: S.nusach }).yomtov;
    const restNow = isRest(hd), restNext = isRest(hd.next());
    const key = date.toISOString().slice(0, 10);
    // on Friday and before a festival, Mincha comes before candle lighting
    const mEnd = candle || sunset;
    if (cfg.mincha && sunset && date.getDay() !== 6 && !motzash) out.push({ id: 'mincha-' + key, at: mEnd.getTime() - cfg.mincha * 60000, title: 'מנחה', text: candle ? `הדלקת נרות היום ב-${tm(candle)}, השקיעה ב-${tm(sunset)}` : `השקיעה היום ב-${tm(sunset)}`, hash: '#p-mincha' });
    if (!restNow) {
      for (const m of myMinyanim()) {
        if (!m.remind) continue;
        const t = minyanAt(m, date);
        if (t) out.push({ id: `mn-${m.id}-${key}`, at: t.getTime() - m.remind * 60000, title: `${MIN_PR[m.pr] || 'מניין'} בעוד ${m.remind} דקות`, text: `${m.name} · ${hhmm(t)}`, hash: '#minyan' });
      }
    }
    if (cfg.annual && !restNow) {
      const mg = at('מנחה גדולה');
      if (hd.getMonth() === months.NISAN && hd.getDate() === 1) out.push({ id: 'ilanot-' + key, at: new Date(date.getFullYear(), date.getMonth(), date.getDate(), 9).getTime(), title: 'ברכת האילנות', text: 'מתחילת ניסן מברכים פעם בשנה על אילנות פורחים', hash: '#brachot' });
      if (hd.getMonth() === months.IYYAR && hd.getDate() === 29) out.push({ id: 'shelah-' + key, at: new Date(date.getFullYear(), date.getMonth(), date.getDate(), 9).getTime(), title: 'תפילת השל״ה', text: 'היום ערב ראש חודש סיוון – נוהגים לומר תפילת השל״ה על הילדים', hash: '#home' });
      { const ep = nextErevPesach(), bn = ep.getDay() === 6 ? new HDate(ep.abs() - 1) : ep, g = bn.greg();
        if (dayKey(g) === dayKey(date) && tzeit) out.push({ id: 'bedika-' + key, at: tzeit.getTime(), title: 'בדיקת חמץ', text: 'הלילה בודקים חמץ', hash: '#s-bedika' });
        const sell = new Date(g.getFullYear(), g.getMonth(), g.getDate() - 3, 10);
        if (dayKey(sell) === dayKey(date)) out.push({ id: 'mechira-' + key, at: sell.getTime(), title: 'מכירת חמץ', text: 'בעוד שלושה ימים ערב פסח – לסדר את מכירת החמץ', hash: '#moadim' });
        if (dayKey(g) === dayKey(date)) { const ct = chametzTimes(S.city, date); if (ct) out.push({ id: 'chametz-' + key, at: ct.eatMga.getTime() - 45 * 60000, title: 'סוף זמן אכילת חמץ', text: `אכילה עד ${hhmm(ct.eatMga)} (מג״א) / ${hhmm(ct.eatGra)} (גר״א), ביעור עד ${hhmm(ct.burnMga)} / ${hhmm(ct.burnGra)}`, hash: '#s-biur' }); } }
      if (needsEruv(hd)) out.push({ id: 'eruv-' + key, at: new Date(date.getFullYear(), date.getMonth(), date.getDate(), 10).getTime(), title: 'עירוב תבשילין', text: 'החג חל ביום שישי – לא לשכוח עירוב תבשילין היום', hash: '#s-eruv' });
      if (ykkFor(date) && mg) out.push({ id: 'ykk-' + key, at: mg.getTime(), title: 'יום כיפור קטן', text: 'נוהגים לומר במנחה תפילת יום כיפור קטן', hash: '#p-mincha' });
      for (const [k2, nm] of [['mezuza', 'בדיקת מזוזות'], ['tefillin', 'בדיקת תפילין']]) {
        const due = nextCheck((S.checks || {})[k2]);
        if (due && dayKey(due) === dayKey(date)) out.push({ id: k2 + '-' + key, at: due.getTime(), title: nm, text: 'עברו שלוש שנים וחצי מהבדיקה האחרונה', hash: '#settings' });
      }
    }
    if (cfg.prep && candle) out.push({ id: 'prep-' + key, at: candle.getTime() - cfg.prep * 60000, title: date.getDay() === 5 ? 'הכנות לשבת' : 'הכנות לחג', text: `${prepItems()[0] || 'שעון שבת'} · הדלקת נרות ב-${tm(candle)}`, hash: '#prep' });
    if (cfg.candles && candle) out.push({ id: 'candles-' + key, at: candle.getTime() - cfg.candles * 60000, title: 'הדלקת נרות', text: `הדלקת נרות היום ב-${tm(candle)}`, hash: '#zmanim' });
    // nothing may ring on Shabbat or a festival: no Omer reminder on their nights, and after them only once they are out
    const om = omerDay(hd.next());
    const omAt = restNow ? motzash : tzeit;
    if (cfg.omer && om && omAt && !restNext && !omerDone(hd.next().getFullYear(), om)) out.push({ id: `omer-${hd.next().getFullYear()}-${om}`, at: omAt.getTime(), title: 'ספירת העומר', text: `הלילה ${om} לעומר`, hash: '#s-omer' });
    if (cfg.chanukah && eve.chanukah) {
      const t = date.getDay() === 5 && candle ? new Date(candle.getTime() - 10 * 60000) : date.getDay() === 6 && motzash ? motzash : sunset;
      if (t) out.push({ id: 'chanukah-' + key, at: t.getTime(), title: 'נרות חנוכה', text: `הלילה נר ${gematriya(eve.chanukahDay)}`, hash: '#s-chanukah' });
    }
    // 8 Elul never falls on Shabbat (it is always Sunday, Monday, Wednesday or Friday)
    // my events: in the morning of the day; one that falls on Shabbat or a festival is announced the morning before
    for (const ev of eventsOn(hd)) if (!restNow) out.push({ id: `ev-${ev.id}-${key}`, at: new Date(date.getFullYear(), date.getMonth(), date.getDate(), 8, 30).getTime(), title: EV_TYPES[ev.type] || 'אירוע', text: `היום: ${ev.name}`, hash: '#calendar' });
    for (const ev of eventsOn(hd.next())) if (isRest(hd.next()) && !restNow) out.push({ id: `ev-${ev.id}-${key}`, at: new Date(date.getFullYear(), date.getMonth(), date.getDate(), 8, 30).getTime(), title: EV_TYPES[ev.type] || 'אירוע', text: `מחר: ${ev.name}`, hash: '#calendar' });
    if (cfg.yahrzeit && isYahrzeit(hd)) out.push({ id: 'yahrzeit-' + key, at: new Date(date.getFullYear(), date.getMonth(), date.getDate(), 9).getTime(), title: DEDICATION.title + ' ' + DEDICATION.rel, text: `היום יום השנה · ${DEDICATION.name}`, hash: '#azkara' });
  }
  if (meatEnd()) out.push({ id: 'meat', at: meatEnd(), title: 'אפשר לאכול חלבי', text: 'עבר הזמן מהסעודה הבשרית', hash: '#meat' });
  const en = S.lang === 'en';
  const list = out.filter((x) => x.at > Date.now()).map((x) => (en ? { ...x, title: tr(x.title), text: tr(x.text) } : x));
  try { n.schedule(JSON.stringify(list)); } catch (e) { /* older app */ }
}
window.__notifPerm = () => { if (location.hash === '#settings') renderSettings(); };
function notifPermText() {
  const n = NATIVE_APP;
  let st = 'granted';
  try { st = n.notifPermission(); } catch (e) { st = 'granted'; }
  if (st === 'granted' || !notifOn()) return '';
  if (st === 'ask') return '<p class="hint">כדי שההתראות יגיעו, צריך לאשר אותן פעם אחת. <button type="button" class="linkbtn" id="nperm">לאשר התראות</button></p>';
  return '<p class="hint">ההתראות חסומות בטלפון. <button type="button" class="linkbtn" id="nset">לפתוח את הגדרות ההתראות</button></p>';
}

/* ---------------- updates: a newer version on GitHub (Android app only) ---------------- */
const RELEASE_PREFIX = 'build-';
const APK_RE = /^siddur-(\d+)\.(\d+)\.(\d+)\.apk$/;
const newer = (a, b) => { for (let i = 0; i < 3; i++) { if (a[i] !== b[i]) return a[i] > b[i]; } return false; };
async function checkUpdate(manual) {
  const n = NATIVE_APP;
  if (!n || !n.openUrl) { if (manual) toast('בדיקת עדכונים פועלת באפליקציה'); return; }
  let last = 0;
  try { last = +localStorage.getItem('siddur.updCheck') || 0; } catch (e) { last = 0; }
  // every time the app is opened or comes back to the screen, at most once in 20 minutes
  if (!manual && (document.querySelector('.upd-sheet') || Date.now() - last < 20 * 60000)) return;
  const mine = String(APP_VER).split('.').map(Number);
  if (mine.length !== 3 || mine.some(isNaN)) return;
  let rel;
  try {
    const r = await fetch('https://api.github.com/repos/baksimha/siddur/releases?per_page=100', { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error(r.status);
    rel = await r.json();
  } catch (e) { if (manual) toast('אין חיבור לבדיקת עדכונים'); return; }
  try { localStorage.setItem('siddur.updCheck', String(Date.now())); } catch (e) { /* storage off */ }
  let best = null;
  for (const x of rel || []) {
    if (!String(x.tag_name || '').startsWith(RELEASE_PREFIX)) continue;
    for (const a of x.assets || []) {
      const m = String(a.name).match(APK_RE);
      if (!m) continue;
      const v = [+m[1], +m[2], +m[3]];
      if (!best || newer(v, best.v)) best = { v, url: a.browser_download_url };
    }
  }
  if (!best || !newer(best.v, mine)) { if (manual) toast('יש לכם את הגרסה האחרונה'); return; }
  const ver = best.v.join('.');
  // "later" hides this version for a day only, not for good
  let skip = '';
  try { skip = localStorage.getItem('siddur.updSkip') || ''; } catch (e) { skip = ''; }
  const [sv, st] = skip.split('|');
  if (!manual && sv === ver && Date.now() - (+st || 0) < 24 * 3600000) return;
  if (document.querySelector('.upd-sheet')) return;
  const d = document.createElement('div');
  d.className = 'sheet-bg upd-sheet';
  const inApp = !!n.installUpdate;
  d.innerHTML = `<div class="wn" role="dialog" aria-label="עדכון"><h2>יש גרסה חדשה: ${esc(ver)}</h2>
    <p class="hint" id="upd-msg">אצלכם גרסה ${esc(APP_VER)}. ${inApp ? 'העדכון יורד ומותקן מתוך האפליקציה. ייתכן שהטלפון ישאל "להתקין?" – לוחצים "התקנה". בסוף האפליקציה נסגרת לרגע; פותחים אותה שוב (או לוחצים על ההודעה "עודכן").' : 'לחיצה על "להוריד" מורידה את הקובץ בדפדפן; אחר כך פותחים אותו ומאשרים התקנה.'} כל ההגדרות נשמרות.</p>
    <div class="upd-bar" id="upd-bar" hidden><i></i></div>
    <div class="wn-b" id="upd-b"><button class="no" data-later>אחר כך</button><button data-get>${inApp ? 'לעדכן עכשיו' : 'להוריד'}</button></div></div>`;
  const msg = () => d.querySelector('#upd-msg');
  const bar = () => d.querySelector('#upd-bar');
  window.__upd = (pct) => {
    bar().hidden = false;
    bar().firstElementChild.style.width = (pct < 0 ? 50 : pct) + '%';
    msg().textContent = pct >= 100 ? 'ההורדה הסתיימה. בחלון של הטלפון לחצו "התקנה" (או "עדכון").' : `מוריד את הגרסה החדשה… ${pct >= 0 ? pct + '%' : ''}`;
  };
  window.__updResume = () => { msg().textContent = 'תודה! מתחיל להוריד…'; };
  window.__updErr = (why, code) => {
    d.querySelector('#upd-b').hidden = false;
    if (why === 'perm') { msg().textContent = 'פעם ראשונה בלבד: בחלון שנפתח הפעילו "אישור מהמקור הזה" וחזרו לאפליקציה – העדכון ימשיך לבד.'; d.querySelector('#upd-b').hidden = true; return; }
    bar().hidden = true;
    msg().textContent = why === 'install' ? (code === 3 ? 'ההתקנה בוטלה. אפשר לנסות שוב.' : 'הטלפון לא הצליח להתקין את העדכון. אפשר להוריד אותו בדפדפן.') : 'ההורדה נכשלה – בדקו את החיבור ונסו שוב.';
    d.querySelector('[data-get]').textContent = why === 'install' && code !== 3 ? 'להוריד בדפדפן' : 'לנסות שוב';
    if (why === 'install' && code !== 3) d.querySelector('[data-get]').dataset.browser = '1';
  };
  d.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (e.target !== d && !b) return;
    if (b && b.dataset.get !== undefined) {
      if (inApp && !b.dataset.browser) {
        d.querySelector('#upd-b').hidden = true;
        msg().textContent = 'מתחיל להוריד…';
        try { n.installUpdate(best.url); } catch (err) { /* older app */ }
        return;
      }
      try { n.openUrl(best.url); } catch (err) { /* older app */ }
    } else if (b || e.target === d) {
      if (d.querySelector('#upd-b').hidden) return; // downloading: keep the window
      try { localStorage.setItem('siddur.updSkip', ver + '|' + Date.now()); } catch (err) { /* storage off */ }
    }
    d.remove();
  });
  document.body.appendChild(d);
}

/* ---------------- a short tour: once, and again from "About" ---------------- */
const TOUR_K = 'siddur.tour';
function tourSlides() {
  const app = !!NATIVE_APP;
  const sl = [
    { ic: 'book', c: 'blue', t: 'ברוכים הבאים לסידור', b: `<p>הסידור מסדר את עצמו לפי היום: ראש חודש, חנוכה, תעניות, ימים שלא אומרים בהם תחנון – הכל מתחלף לבד, וגם עובר ליום הבא בשקיעה.</p>
      <div class="tr-hat"><b>חתימת הברכות</b>${hatSel()}</div>
      <label>הנוסח שלכם<select id="tr-nus"><option value="sefard">ספרד</option><option value="ashkenaz">אשכנז</option><option value="edot">עדות המזרח</option></select></label>
      <label>העיר (לזמני היום)<select id="tr-city"><option value="${MYLOC}">📍 ${MYLOC} (GPS)</option>${CITIES.map((c) => `<option value="${c[0]}" ${c[0] === S.city ? 'selected' : ''}>${c[0]}</option>`).join('')}</select></label>` },
    { ic: 'home', c: 'green', t: 'דף הבית', b: `<p>בראש הדף: התפילה של עכשיו, מה מיוחד היום, וכמה זמן נשאר עד השקיעה או כניסת שבת.</p>
      <p>בתפריט <b>תפילות וכלים</b> יש הכל, ושורת החיפוש מוצאת תפילות, זמנים (״שקיעה״) ואפילו מה מברכים על מאכל (״במבה״).</p>
      <p>בתוך תפילה: ▶ לגלילה אוטומטית, א+ להגדלת הכתב, וסימנייה.</p>
      <p>לחיצה ארוכה על ריבוע ב״תפילות וכלים״ – ואפשר לגרור ולסדר אותם כמו שנוח לכם.</p>` },
    { ic: 'compass', c: 'indigo', t: 'כלים שימושיים', b: `<div class="tr-grid">
      <span>${icon('compass', 22)}מצפן לתפילה</span><span>${icon('timer', 22)}בשרי-חלבי</span><span>${icon('list', 22)}הכנות לשבת</span>
      <span>${icon('pin', 22)}בתי כנסת ומניינים</span><span>${icon('calendar', 22)}לוח שנה ואירועים</span><span>${icon('leaf', 22)}מה מברכים?</span>
      <span>${icon('candles', 22)}אבלות וקדיש</span><span>${icon('heart', 22)}מעשר כספים</span><span>${icon('book', 22)}לימוד יומי</span></div>
      <p class="hint">כולם נמצאים ב״תפילות וכלים״.</p>` },
  ];
  if (app) sl.push({ ic: 'bell', c: 'amber', t: 'בטלפון', b: `<p><b>ווידג'ט:</b> לחיצה ארוכה על מקום ריק במסך הבית ← ווידג'טים ← סידור. מראה את התאריך העברי, התפילה של עכשיו והזמן הבא.</p>
      <p><b>קיצורי דרך:</b> לחיצה ארוכה על האייקון של האפליקציה – ברכת המזון, זמנים, מצפן.</p>
      <p><b>התראות:</b> מנחה, הדלקת נרות, ספירת העומר, מניינים ועוד – בהגדרות. אף התראה לא מגיעה בשבת ובחג.</p>
      <p><b>השקטת הטלפון:</b> כשפותחים תפילה, אפשר להעביר את הטלפון לרטט עד סוף התפילה.</p>` });
  sl.push({ ic: 'star', c: 'teal', t: 'וזהו!', b: `<p>${app ? 'עדכונים מגיעים מתוך האפליקציה – כשיש גרסה חדשה, תופיע הודעה עם כפתור "לעדכן עכשיו".' : 'הסידור עובד גם בדפדפן וגם כאפליקציה לאנדרואיד.'}</p>
      <p>כל הנתונים נשמרים בטלפון בלבד. בהגדרות יש <b>גיבוי ושחזור</b> – כדאי לשמור גיבוי, למשל לפני החלפת טלפון.</p>
      <p class="hint">אפשר לראות את הסיור שוב ב״אודות ומה חדש״.</p>` });
  return sl;
}
function tourSlidesEn() {
  const app = !!NATIVE_APP;
  const sl = [
    { ic: 'book', c: 'blue', t: 'Welcome to the Siddur', b: `<p>The siddur arranges itself by the day: Rosh Chodesh, Chanukah, fasts, days without Tachanun – everything changes by itself, and moves to the next day at sunset.</p>
      <div class="tr-hat"><b>Blessing endings</b>${hatSel()}</div>
      <label>Your nusach<select id="tr-nus"><option value="sefard">Sefard</option><option value="ashkenaz">Ashkenaz</option><option value="edot">Edot HaMizrach</option></select></label>
      <label>Your city (for zmanim)<select id="tr-city"><option value="${MYLOC}">📍 My location (GPS)</option>${CITIES.map((c) => `<option value="${c[0]}" ${c[0] === S.city ? 'selected' : ''}>${c[0]}</option>`).join('')}</select></label>` },
    { ic: 'home', c: 'green', t: 'The home page', b: `<p>At the top: the prayer for now, what is special today, and how long until sunset or Shabbat.</p>
      <p><b>All prayers</b> has everything, and its search finds prayers, zmanim ("שקיעה") and even the blessing on a food ("במבה").</p>
      <p>Inside a prayer: ▶ scrolls by itself, א+ makes the text bigger, and the bookmark saves your place.</p>
      <p>Hold a tile in "All prayers" – then drag the tiles into the order you like.</p>` },
    { ic: 'compass', c: 'indigo', t: 'Useful tools', b: `<div class="tr-grid">
      <span>${icon('compass', 22)}Prayer compass</span><span>${icon('timer', 22)}Meat → dairy</span><span>${icon('list', 22)}Shabbat prep</span>
      <span>${icon('pin', 22)}Synagogues</span><span>${icon('calendar', 22)}Calendar & events</span><span>${icon('leaf', 22)}Which blessing?</span>
      <span>${icon('candles', 22)}Mourning & Kaddish</span><span>${icon('heart', 22)}Maaser</span><span>${icon('book', 22)}Daily learning</span></div>
      <p class="hint">All of them are in "All prayers".</p>` },
  ];
  if (app) sl.push({ ic: 'bell', c: 'amber', t: 'On your phone', b: `<p><b>Widget:</b> hold an empty spot on the home screen → Widgets → Siddur. It shows the Hebrew date, the prayer for now and the next zman.</p>
      <p><b>Shortcuts:</b> hold the app's icon – Birkat HaMazon, zmanim, compass.</p>
      <p><b>Reminders:</b> Mincha, candle lighting, the Omer, minyanim and more – in Settings. Nothing rings on Shabbat or Yom Tov.</p>
      <p><b>Quiet phone:</b> when you open a prayer, the phone can go on vibrate until the end of the prayer.</p>` });
  sl.push({ ic: 'star', c: 'teal', t: 'That\'s it!', b: `<p>${app ? 'Updates come from inside the app – when there is a new version, a message with "Update now" appears.' : 'The siddur works in the browser and as an Android app.'}</p>
      <p>Everything is kept on this phone only. Settings has <b>Backup & restore</b> – worth saving a backup, e.g. before changing phones.</p>
      <p class="hint">You can see this tour again in "About & what's new".</p>` });
  return sl;
}
function showTour() {
  try { localStorage.setItem(TOUR_K, '1'); localStorage.setItem('siddur.seenVer', APP_VER); } catch (e) { /* storage off */ }
  const sl = S.lang === 'en' ? tourSlidesEn() : tourSlides();
  let i = 0;
  const d = document.createElement('div');
  d.className = 'tour-bg';
  const draw = () => {
    const x = sl[i], c = COL[x.c] || COL.blue;
    d.innerHTML = `<div class="tour" role="dialog" aria-label="סיור באפליקציה">
      <span class="tr-ic" style="--c:${c[0]};--t:${c[1]}">${icon(x.ic, 34)}</span><h2>${x.t}</h2><div class="tr-b">${x.b}</div>
      <div class="tr-dots">${sl.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="tr-nav">${i < sl.length - 1 ? `<button class="no" data-skip>${S.lang === 'en' ? 'Skip' : 'דילוג'}</button>` : '<span></span>'}<span>${i ? `<button class="no" data-prev>${S.lang === 'en' ? 'Back' : 'הקודם'}</button>` : ''}<button data-next>${i < sl.length - 1 ? (S.lang === 'en' ? 'Next' : 'הבא') : (S.lang === 'en' ? 'Start' : 'מתחילים')}</button></span></div></div>`;
    const nus = d.querySelector('#tr-nus');
    if (nus) {
      nus.value = S.nusach;
      nus.onchange = () => { S.nusach = nus.value; save(); };
      const city = d.querySelector('#tr-city');
      city.value = S.city;
      city.onchange = () => { if (city.value === MYLOC) useMyLocation((ok) => { if (!ok) city.value = S.city; }); else { S.city = city.value; save(); } };
    }
  };
  const close = () => { d.remove(); route(); };
  d.addEventListener('click', (e) => {
    if (e.target.closest('[data-next]')) { if (i < sl.length - 1) { i++; draw(); } else close(); }
    else if (e.target.closest('[data-prev]')) { i--; draw(); }
    else if (e.target.closest('[data-skip]')) close();
  });
  // swipe between slides (right-to-left reading: a swipe to the right goes forward)
  let x0 = null;
  d.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  d.addEventListener('touchend', (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) < 60 || e.target.closest('select,input')) return;
    if (dx > 0 && i < sl.length - 1) { i++; draw(); } else if (dx < 0 && i > 0) { i--; draw(); }
  });
  draw();
  document.body.appendChild(d);
}
window.__tour = () => showTour();
function showStartSheet() {
  let toured = false;
  try { toured = !!localStorage.getItem(TOUR_K); } catch (e) { toured = true; }
  if (!toured && !/^#(p-|s-|l-|azkara)/.test(location.hash)) showTour();
  else showWhatsNew();
}

/* ---------------- about and what's new ---------------- */
// the version is put in when the code is bundled (and again by the Android build); a plain copy of the site shows it too
const APP_VER = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '__APP_BUILD__';
// newest first; books: true marks what only the full siddur has (the Har HaBayit app has no Books tab)
const CHANGES = [
  { d: '30.12.2026', items: ['נוסח אשכנז: בסוף שחרית ״קוה אל ה׳״, אין כאלוהינו, פיטום הקטורת וקדיש דרבנן; ובשיר של יום מופיע רק המזמור של היום (ולא של כל ימי השבוע)'], en: ['Nusach Ashkenaz: at the end of Shacharit "Kaveh El Hashem", Ein Keloheinu, Pitum HaKetoret and Kaddish DeRabanan; and the Song of the Day shows only the psalm of the day (not those of the whole week)'] },
  { d: '26.12.2026', items: ['החלון של ״לעילוי נשמת״ בפתיחה נסגר אחרי שנייה וחצי'], en: ['The dedication window on opening closes after a second and a half'] },
  { d: '24.12.2026', items: ['ההתראה הקבועה עם הזמן הבא מופיעה רק כשהוא קרוב (עד שש שעות לפניו) – בלילה היא נעלמת, ולא מראה ״עוד 15 שעות לסוף זמן קריאת שמע״'], en: ['The standing notification with the next zman shows only when it is near (up to six hours before) – at night it goes away instead of counting down to tomorrow morning'] },
  { d: '20.12.2026', items: ['מנחה של תענית: קריאת התורה מלאה – הוצאת ספר התורה (ויהי בנסוע, בריך שמיה), ברכות העולים, הפטרת ״דרשו״ עם הברכות (ספרד ואשכנז), החזרת ספר התורה, ורק אז חצי קדיש לפני העמידה', 'מנחה של תענית: ברכת כהנים בחזרת הש״ץ (בכל הנוסחים), ובנוסח אשכנז ״שים שלום״ בלבד – בלי ״שלום רב״ לפניו', 'בעדות המזרח: ״בריך שמיה״ ופתיחת ההיכל לפני כל קריאת התורה'], en: ['Mincha of a fast: the full Torah service – taking out the Torah (Vayehi Binsoa, Brich Shmei), the blessings of the olim, the haftara "Dirshu" with its blessings (Sefard and Ashkenaz), returning the Torah, and only then the half kaddish before the Amidah', 'Mincha of a fast: Birkat Kohanim in the repetition (all nusachim), and in Ashkenaz only "Sim Shalom" – without "Shalom Rav" before it', 'Edot HaMizrach: "Brich Shmei" and opening the ark before every Torah reading'] },
  { d: '15.12.2026', items: ['תיקון: ״אתה חוננתנו״ בערבית מופיע רק במוצאי שבת ובמוצאי יום טוב, ולא בכל ערב'], en: ['Fix: "Atah Chonantanu" in Maariv appears only after Shabbat and Yom Tov, not every evening'] },
  { d: '14.12.2026 (4)', items: ['בהגדרות, ״זמנים ומנהגים״: כמה דקות לפני השקיעה מדליקים נרות, צאת הכוכבים לפי רבנו תם, הלל ובלי תחנון ביום העצמאות וביום ירושלים, ושעון של 24 או 12 שעות; ״מצב שליח ציבור״ הוא עכשיו רק כתב גדול, וחזרת הש״ץ נשארת סגורה'], en: ['In Settings, "Times and customs": how many minutes before sunset to light candles, nightfall according to Rabbeinu Tam, Hallel and no Tachanun on Yom HaAtzmaut and Yom Yerushalayim, and a 24- or 12-hour clock; "chazzan mode" is now just large print, and the repetition stays closed'] },
  { d: '14.12.2026 (3)', items: ['תיקון: בערב תשעה באב הסידור חשב שזה כבר הצום – עכשיו יש תחנון בשחרית ואין עננו ואבינו מלכנו', 'תיקון: תעניות שני-חמישי-שני (בה״ב) ותענית בכורות לא נחשבות תענית ציבור (בלי עננו בחזרה ובלי קריאת ויחל)', 'תיקון: בעדות המזרח ״ברכנו״ מתחלף ל״ברך עלינו״ בז׳ במרחשוון, ולא כבר בשמיני עצרת', 'תיקון: במצב אנגלית בחירת עיר נשמרה בשם האנגלי והזמנים חזרו לירושלים', 'תיקון: במסך הבית באנגלית הריבועים הקטנים יצאו מגבול המסך'], en: ['Fix: on the eve of Tisha BeAv the siddur treated the day as the fast; now Tachanun is said at Shacharit, with no Aneinu or Avinu Malkenu', 'Fix: the BeHaB fasts and the fast of the firstborn are not public fasts (no Aneinu in the repetition, no Vayechal reading)', 'Fix: in Edot HaMizrach "Barchenu" changes to "Barech Aleinu" on 7 Cheshvan, not already on Shemini Atzeret', 'Fix: in English mode a chosen city was saved by its English name and the times went back to Jerusalem', 'Fix: on the home screen in English the small tiles went past the edge of the screen'] },
  { d: '14.12.2026 (2)', items: ['קריאה בטעמים או מול כתב אשורית גם בהפטרה, בכל התנ״ך, בקריאת התורה שבתפילה ובפרשת הנשיא (כמו במגילות)', 'נרות חנוכה: למעלה כתוב איזה נר הלילה וכמה ברכות מברכים, והברכות מודגשות במסגרת; שהחיינו מסומן לבולט בלילה הראשון ומעומעם בשאר הלילות', 'מכירת חמץ: דף משלה – מה זה, עד מתי ואיך מסדרים'], en: ['Reading with cantillation or beside Ashurit script also in the haftara, the whole Tanakh, the Torah reading in the prayers and the Nasi reading (like the megillot)', 'Chanukah candles: at the top, the candle of tonight and how many blessings to say; the blessings are framed, and Shehecheyanu stands out on the first night and is greyed on the others', 'Selling chametz: its own page – what it is, the deadline and how to arrange it'] },
  { d: '14.12.2026', items: ['תפילה אישית בשמע קולנו: כותבים בהגדרות בקשה אישית, והיא מופיעה באדום בעמידה לפני ״כי אתה שומע תפילת כל פה״'], en: ['A personal prayer in Shema Koleinu: write your own request in Settings and it appears in red in the Amidah before "Ki Atah Shome\u2019a"'] },
  { d: '13.12.2026', items: ['ארון הספרים: בן איש חי – הלכות שנה א׳ ושנה ב׳ לפי פרשות השבוע, הדרשות וההקדמה, עם קיצור דרך לפרשה של השבוע'], en: ['Books: Ben Ish Chai – halachot of the 1st and 2nd year by the weekly parasha, the derashot and the introduction, with a shortcut to the parasha of this week'] },
  { d: '11.12.2026 (9)', items: ['בהגדרות: ״בן חוץ לארץ – שני ימים טובים״ – כל הלוח (יום טוב שני, חול המועד, קריאת התורה, הפרשה, ותן טל ומטר) לפי חוץ לארץ'], en: ['In Settings: "From abroad – two days of Yom Tov" – the whole calendar (second day of Yom Tov, Chol Hamoed, Torah reading, parsha, Tal Umatar) follows the Diaspora'] },
  { d: '11.12.2026 (8)', items: ['אפליקציה אחת לכולם: חתימת הברכות בנוסח הר הבית בלחיצה אחת – בראש ההגדרות ובסיור של הפתיחה הראשונה'], en: ['One app for everyone: the Temple Mount blessing endings in one tap – at the top of Settings and in the first-opening tour'] },
  { d: '11.12.2026 (7)', items: ['בלימוד היומי המספרים מופיעים באותיות (פרק ט׳–י״א, נגעים ז׳:ה׳ – ח׳:א׳), ושם המסכת או הסימן כבר לא נחתך'], en: ['In the daily learning, numbers in Hebrew are shown as Hebrew numerals, and the tractate or siman no longer gets cut off'] },
  { d: '11.12.2026 (6)', items: ['"מועדים" נקרא עכשיו "חגים ומועדים" – כי חנוכה ופורים הם לא מועד'], en: ['"Festivals" is now "Holidays and festivals", since Chanukah and Purim are not festivals'] },
  { d: '11.12.2026 (5)', items: ['עדכון מתוך האפליקציה בלי השאלה "להתקין?" של הטלפון (באנדרואיד 12 ומעלה, מהעדכון הבא), ואחריו הודעה "עודכן" לפתיחה מחדש'], en: ['Updating from inside the app without the phone\'s "Install?" question (Android 12 and later, from the next update), then an "Updated" notification to reopen it'] },
  { d: '11.12.2026 (4)', items: ['התפריט "כל התפילות" נקרא עכשיו "תפילות וכלים" ומחולק לשני חלקים: תפילות וברכות, ומועדים, זמנים וכלים'], en: ['The "All prayers" menu is now "Prayers & tools", in two parts: prayers and blessings, and holidays, times and tools'] },
  { d: '11.12.2026 (3)', items: ['הודעה על גרסה חדשה קופצת בכל כניסה לאפליקציה (גם כשחוזרים אליה מהרקע), ו״אחר כך״ דוחה רק ליום אחד'], en: ['A new version is announced every time you open the app (also when coming back to it), and “Later” only postpones it for a day'] },
  { d: '11.12.2026 (2)', items: ['מוסף לראש חודש (ספרד): התפילה בכתב רגיל ולא זעיר, וכותרות הכתר, מודים דרבנן ועל הניסים מופרדות מההוראה שאחריהן'], en: ['Musaf of Rosh Chodesh (Sefard): the prayer in normal size, not tiny, and the Keter, Modim DeRabanan and Al HaNisim titles separated from their instructions'] },
  { d: '11.12.2026', items: ['תוקן: בימים שאומרים הלל (ראש חודש, חנוכה) הופיע קדיש פעמיים לפני קריאת התורה, בנוסח ספרד ועדות המזרח'], en: ['Fixed: on Hallel days (Rosh Chodesh, Chanukah) Kaddish appeared twice before the Torah reading, in Sefard and Edot HaMizrach'] },
  { d: '10.12.2026 (15)', items: ['אבלות וקדיש: אפשר להזין את יום הפטירה בתאריך עברי, ונוסף סוף השבעה'], en: ['Mourning & Kaddish: the date of passing can be entered as a Hebrew date, and the end of Shiva was added'] },
  { d: '10.12.2026 (14)', items: ['תוקן: בחירת הלימודים היומיים בהגדרות לא נשמרה'], en: ['Fixed: choosing the daily learning in Settings was not saved'] },
  { d: '10.12.2026 (13)', items: ['בדיקת העדכונים מוצאת את הגרסה החדשה גם כשיש הרבה גרסאות ישנות'], en: ['The update check finds the new version even among many old ones'] },
  { d: '10.12.2026 (12)', items: ['כל האפליקציה באנגלית: מה מברכים, הלוח, המועדים, הכלים, אודות ומה חדש', 'לחיצה ארוכה על ריבוע עובדת גם בטלפונים שפותחים תפריט משלהם, ויש גם כפתור "לסדר את הריבועים"'],
    en: ['The whole app in English: foods, calendar, festivals, tools, About and What\'s new', 'Holding a tile works also on phones that open their own menu, and there is an "Arrange the tiles" button'] },
  { d: '10.12.2026 (11)', items: ['לחיצה ארוכה על ריבוע ב״כל התפילות״ – ואפשר לסדר את הריבועים בגרירה', 'כפתור "חזרה" מחזיר לרשימה שממנה נכנסתם (למשל למועדים), לא תמיד לדף הבית', 'באנגלית: ההגדרות, החלונות, ההודעות, התזכורות, הסיור והווידג\'ט באנגלית'],
    en: ['Hold a tile in "All prayers" and drag the tiles into your own order', 'Back returns to the list you came from (e.g. Festivals), not always home', 'In English: settings, windows, messages, reminders, the tour and the widget are in English', 'The five megillot: plain, with cantillation, or cantillation beside Ashurit script'] },
  { d: '10.12.2026 (10)', items: ['חמש מגילות: אפשר לקרוא רגיל, עם טעמים, או טעמים מול כתב אשורית'] },
  { d: '10.12.2026 (9)', items: ['מועדים: בדיקת חמץ, ביעור חמץ עם הזמנים, סדר קרבן פסח, פרשת הנשיא של היום, כניסה לסוכה ואושפיזין, נטילת לולב, הושענות לכל יום, עירוב תבשילין', 'תזכורות: בדיקת חמץ, מכירת חמץ, סוף זמן אכילת חמץ ועירוב תבשילין'] },
  { d: '10.12.2026 (8)', items: ['שחזור מגיבוי בודק כל ערך בקובץ לפני שהוא נשמר, ומציג אותו כטקסט בלבד', 'מקורות וקרדיטים ב״אודות״'] },
  { d: '10.12.2026 (7)', items: ['סיור קצר באפליקציה בפתיחה הראשונה (ואפשר שוב מ״אודות״)'] },
  { d: '10.12.2026 (6)', items: ['מה מברכים? ברכה ראשונה ואחרונה על כ-130 מאכלים, גם מתוך החיפוש', 'גיבוי ושחזור של כל הנתונים לקובץ', 'אבלות וקדיש: שלושים, 11 חודשי קדיש, יארצייט, ותהילים ומשניות לפי אותיות השם', 'מעשר כספים: הכנסות, צדקה וכמה נשאר', 'תזכורות מיוחדות: ברכת האילנות, יום כיפור קטן, תפילת השל״ה, בדיקת מזוזות ותפילין', 'התראה קבועה עם הזמן הבא וספירה לאחור (בימות החול)'] },
  { d: '10.12.2026 (5)', items: ['בתי כנסת ומניינים: כפתור לבתי כנסת קרובים במפה, ורשימת "המניינים שלי" עם זמנים (גם לפי השקיעה) ותזכורת'] },
  { d: '10.12.2026 (4)', items: ['הכנות לשבת: רשימה לסימון (שעון שבת, פלטה ועוד) ותזכורת לפני הדלקת נרות', 'חיפוש זמנים ומסכים: כותבים "שקיעה" ורואים את השעה'] },
  { d: '10.12.2026 (3)', items: ['עדכון גרסה מתוך האפליקציה עצמה: מורידים ומתקינים בלי לעבור בדפדפן'] },
  { d: '10.12.2026 (2)', items: ['מצפן לכיוון התפילה (לירושלים ולהר הבית)', 'טיימר בשרי-חלבי עם התראה', 'ספירה לאחור בדף הבית: עד השקיעה, כניסת שבת וסוף הצום', 'לוח השנה: אירועים אישיים (ימי הולדת ויארצייטים לפי התאריך העברי) וממיר תאריכים', 'לימוד יומי: סימון "למדתי היום", רצף ימים ולוח התקדמות; תיקון הכללי', 'מיקום לפי GPS לזמני היום', 'ווידג\'ט זמני היום למסך הבית, וקיצורי דרך בלחיצה ארוכה על האייקון'] },
  { d: '10.12.2026', items: ['לוח שנה עברי: חודש שלם עם חגים, ראשי חודשים, תעניות ופרשות', 'ספירת העומר: סימון "ספרתי הלילה" ומעקב', 'מצב שליח ציבור בהגדרות: חזרת הש״ץ פתוחה וכתב גדול יותר', 'התראות: מנחה, הדלקת נרות, ספירת העומר, נרות חנוכה ויום השנה', 'האפליקציה בודקת לבד אם יש גרסה חדשה ומציעה להוריד אותה', 'תזכורת ספירת העומר לא מצלצלת בשבת ובחג: בליל שבת וחג היא מדלגת, ובמוצאי שבת וחג היא מגיעה בצאת השבת', 'תוקנו אותיות "שבורות" (ריבועים) בנוסח ספרד, למשל בברכת הגומל וב״ברוך שפטרני״'] },
  { d: '9.12.2026', items: ['גלילה אוטומטית בתוך כל תפילה וספר, עם שליטה במהירות (1–10); נגיעה בטקסט עוצרת'] },
  { d: '6.12.2026', items: ['בתענית ציבור: עננו של שליח הציבור בין גואל ישראל לרפאנו, בכפתור מתקפל של חזרת הש״ץ'] },
  { d: '6.12.2026', items: ['כל התפילות מתחלפות לתאריך העברי של מחר בשקיעה, כמו דף הבית (עד עכשיו שחרית ומנחה נשארו על התאריך הלועזי)', 'קישור ישיר לדף (למשל ‎#selichot‎) נפתח בדף הזה ולא מועבר לדף הבית', 'מספר הגרסה מופיע נכון גם באתר'] },
  { d: '6.12.2026', items: ['בהגדרות: כמה זמן אחרי שיוצאים האפליקציה עדיין חוזרת לאותו מקום (מדקה ועד תמיד)', 'בחירת זמן השקט בפס גלילה'] },
  { d: '6.12.2026', items: ['זמני שקט ארוכים יותר: עד שעתיים, זמן אחר לבחירה, או עד שתחזירו בעצמכם; הזמן האחרון שבחרתם לכל תפילה מוצע שוב', 'כשפותחים תפילה, האפליקציה שואלת אם להשקיט את הטלפון – רטט או "נא לא להפריע" – והוא חוזר לבד למצב הרגיל אחרי הזמן שבחרתם'] },
  { d: '6.12.2026', items: ['על הניסים כולו באדום, כולל הפתיחה, ומופיע רק בחנוכה ובפורים', 'הקריאה בתורה מופיעה במקומה, מיד אחרי ברכת העולה', 'דף הברכות: לחיצה על קטגוריה מציגה רק אותה, וכפתור "הכל"', 'התפילה על הפרנסה בשומע תפילה מקופלת כמו הלכה', 'המסך לא נכבה כל עוד האפליקציה פתוחה (אפשר לכבות בהגדרות)', 'דף "אודות" ו"מה חדש"'] },
  { d: '6.12.2026', items: ['ספרים חדשים: משנה, גמרא, רמב״ם, שולחן ערוך מלא, ספר החינוך, מסילת ישרים, אורחות צדיקים', 'סליחות באנגלית', 'סליחות ימי הרחמים הופיעו ריקות – תוקן'], books: true },
  { d: '5.12.2026', items: ['זמני היום: הדלקת נרות, צאת השבת, חצות הלילה, מעבר בין ימים', 'כפתורי גודל כתב וסימנייה בתוך כל תפילה וספר', 'הסימניות שלי', 'חיפוש בתוך הטקסט של הסידור', 'דף לעילוי נשמת, וחלון מיוחד ביום השנה', 'ברכת כהנים בחזרת הש״ץ בספרד ובעדות המזרח', 'תרגום לאנגלית להלל, למוסף ראש חודש ועוד', 'תהילים יומי באותיות עבריות'] },
  { d: '4.12.2026', items: ['ברכות השחר בלשון נקבה (בהגדרות)', 'הלכות ארוכות בתוך התפילה מקופלות לשורה אחת'] },
  { d: 'נובמבר–דצמבר 2026', items: ['סליחות לתעניות ציבור', 'קדושה, מודים דרבנן וברכת כהנים של חזרת הש״ץ בכפתור מתקפל', 'כפתור "חזור" שחוזר דף אחרי דף', 'דף ברכות הנהנין והראייה, עם חיפוש ותרגום', 'ברכת המזון המלאה', 'חלון הקדשה בפתיחה', 'חזרה לאותו מקום אם חוזרים תוך 3 דקות'] },
];
const changesFor = () => CHANGES.filter((c) => !c.books || typeof renderBooks === 'function');
const FEATURES = [
  ['הר הבית', 'בחירה בלחיצה אחת בין חתימה רגילה לנוסח החתימות של הר הבית: "ברוך ה׳ אלוהי ישראל מן העולם ועד העולם" לפני כל חתימה, ועניית "ברוך שם כבוד מלכותו לעולם ועד". בהגדרות'],
  ['תפילות', 'שחרית, מנחה וערבית בנוסח ספרד, אשכנז ועדות המזרח, מותאמות אוטומטית ליום: ראש חודש, חנוכה, פורים, תעניות, חול המועד, עשרת ימי תשובה, ספירת העומר, תחנון והלל'],
  ['בתוך התפילה', 'קפיצה לחלקים, חזרת הש״ץ מקופלת, הלכות מקופלות, קריאת התורה של היום, תרגום לאנגלית, כפתורי גודל כתב וסימנייה'],
  ['ברכות', 'ברכת המזון, ברכות הנהנין, הראייה והשמיעה עם חיפוש, תפילת הדרך ועוד'],
  ['לוח', 'לוח שנה עברי חודשי, ספירת העומר עם מעקב, תזכורות (באפליקציה), תאריך עברי, זמני היום לפי העיר, הדלקת נרות, סליחות, לימוד יומי (דף יומי, משנה יומית, רמב״ם, תהילים ועוד)'],
  ['ספרים', 'תנ״ך, תהילים, משנה ברורה, קיצור שולחן ערוך, משנה, גמרא, רמב״ם, שולחן ערוך, ספר החינוך, מסילת ישרים, אורחות צדיקים'],
  ['כלים', 'חיפוש בתוך הסידור, הסימניות שלי, צנזור שמות ה׳, מצב לילה, מסך דלוק, חזרה למקום'],
];
function renderAbout() {
  const feats = FEATURES.filter(([t]) => t !== 'ספרים' || typeof renderBooks === 'function');
  page(S.lang === 'en' ? 'About' : 'אודות', `
    <section class="card about-top"><div class="azk-c">${CANDLE_SVG}</div><h2>סידור</h2><p>גרסה ${esc(APP_VER)}</p>
      <p class="dedic">${DEDICATION.title} ${DEDICATION.rel}, <b>${DEDICATION.name}</b> · ${DEDICATION.date} · ${DEDICATION.end}</p></section>
    <button type="button" class="qbtn wide" onclick="window.__tour()">${icon('star', 18)} סיור קצר באפליקציה</button>
    <section class="card"><h2>מה יש בסידור</h2>${feats.map(([t, d]) => `<div class="feat"><b>${t}</b><span>${d}</span></div>`).join('')}</section>
    <section class="card"><h2>מקורות וקרדיטים</h2>
      <div class="feat"><b>טקסטים</b><span>ספריא (Sefaria) – סידור מצודה (CC-BY), תורת אמת (CC-BY-NC), דעת, ויקיטקסט (CC-BY-SA), תנ״ך לפי המסורה ו-Tanach.us, תרגום JPS 1917 ועוד; כל ספר ברישיון של הגרסה שלו בספריא</span></div>
      <div class="feat"><b>לוח וזמנים</b><span>Hebcal (GPL / BSD) – לוח עברי, זמני היום ולימוד יומי</span></div>
      <div class="feat"><b>גופנים</b><span>Frank Ruhl Libre, Heebo, Noto Serif Hebrew (OFL) · גופני סת״ם של יורם גנת / Culmus (GPL)</span></div>
      <p class="hint">הסידור חינמי ולא מסחרי, והקוד שלו פתוח. הרשימה המלאה בקובץ CREDITS.md בדף הפרויקט: github.com/baksimha/siddur</p></section>
    <section class="card"><h2>מה חדש</h2>${changesFor().map((c) => `<div class="chg"><small>${c.d}</small><ul>${(S.lang === 'en' && c.en ? c.en : c.items).map((x) => `<li>${x}</li>`).join('')}</ul></div>`).join('')}</section>
    <section class="card"><h2>מקורות</h2><p class="hint">הטקסטים מספריא (Sefaria), כל טקסט לפי הרישיון שלו. הלוח, הזמנים והלימוד היומי מ-Hebcal. תרגום התהילים לאנגלית: JPS 1917. תרגום הסליחות: מצודה (אשכנז) והרב אליהו נטף (עדות המזרח), דרך ספריא.</p></section>`, { back: '#settings', nav: 'set' });
}
// after an update, the new things are shown once
function showWhatsNew() {
  let seen = null;
  try { seen = localStorage.getItem('siddur.seenVer'); localStorage.setItem('siddur.seenVer', APP_VER); } catch (e) { return; }
  // no record yet: a fresh install says nothing, but an update from a version before this window (settings already saved) shows it
  let updated = !!seen;
  if (!seen) { try { updated = !!localStorage.getItem('siddur.settings'); } catch (e) { /* storage off */ } }
  if (!updated || seen === APP_VER || /__APP/.test(APP_VER)) return;
  const c = changesFor()[0];
  const d = document.createElement('div');
  d.className = 'sheet-bg';
  d.innerHTML = `<div class="wn" role="dialog" aria-label="מה חדש"><h2>מה חדש בגרסה ${esc(APP_VER)}</h2><ul>${(S.lang === 'en' && c.en ? c.en : c.items).map((x) => `<li>${x}</li>`).join('')}</ul><div class="wn-b"><a href="#about">כל השינויים</a><button>סגירה</button></div></div>`;
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('button') || e.target.closest('a')) d.remove(); });
  document.body.appendChild(d);
}

/* ---------------- zmanim ---------------- */
function renderZmanim(arg) {
  const off = Math.max(-30, Math.min(60, parseInt(arg, 10) || 0));
  const now = NOW();
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + off, 12);
  const z = zmanim(S.city, day);
  // the next zman of today is marked
  const nextAt = off === 0 ? z.times.findIndex((t) => t && t > now) : -1;
  const dn = DOW[day.getDay()];
  const nav = `<div class="znav"><a href="#zmanim-${off - 1}">→ ${S.lang === 'en' ? 'Previous day' : 'יום קודם'}</a>${off ? `<a href="#zmanim">${S.lang === 'en' ? 'Today' : 'היום'}</a>` : '<span></span>'}<a href="#zmanim-${off + 1}">${S.lang === 'en' ? 'Next day' : 'יום הבא'} ←</a></div>`;
  page('זמני היום', `<div class="banner">${esc(placeName())} · ${S.lang === 'en' ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Shabbat'][day.getDay()] : 'יום ' + dn} · ${hebDate(new HDate(day))} · ${day.toLocaleDateString(S.lang === 'en' ? 'en-GB' : 'he-IL')}</div>${nav}
    <section class="card">${z.list.map(([l, v], i) => `<div class="zrow${i === nextAt ? ' znext' : ''}"><span>${l}${i === nextAt ? ' <small>· הבא</small>' : ''}</span><b>${v}</b></div>`).join('')}</section>
    <p class="hint">הזמנים מחושבים לפי העיר שנבחרה בהגדרות, כולל מעבר שעון חורף וקיץ. מומלץ לא לסמוך על הדקה האחרונה.</p>`, { back: '#home', nav: 'home' });
}

/* ---------------- bookmarks ---------------- */
const BMK = 'siddur.bookmarks';
const readBms = () => { try { return JSON.parse(localStorage.getItem(BMK) || '[]').filter((b) => b && typeof b.h === 'string' && /^#[\w.-]{0,60}$/.test(b.h)); } catch (e) { return []; } };
const writeBms = (a) => { try { localStorage.setItem(BMK, JSON.stringify(a.slice(0, 60))); } catch (e) { /* storage off */ } };
function addBookmark(title) {
  const h = location.hash || '#home';
  const y = window.scrollY / Math.max(1, document.documentElement.scrollHeight);
  const near = [...document.querySelectorAll('main h2, main h3')].filter((e) => e.getBoundingClientRect().top < 120).pop();
  const where = near ? near.textContent.trim().slice(0, 40) : '';
  const list = readBms().filter((b) => b.h !== h);
  list.unshift({ h, t: title, w: where, y, d: Date.now() });
  writeBms(list);
  toast(S.lang === 'en' ? 'Bookmark saved' : 'נשמרה סימנייה' + (where ? ' · ' + where : ''));
}
function renderBookmarks() {
  const list = readBms();
  const rows = list.map((b, i) => `<div class="bmrow"><a href="${esc(b.h)}" data-i="${i}"><b>${esc(b.t)}</b><small>${esc(b.w || '')}${b.w ? ' · ' : ''}${new Date(b.d).toLocaleDateString('he-IL')}</small></a><button data-del="${i}" aria-label="מחיקה">${icon('trash', 18)}</button></div>`).join('');
  page('הסימניות שלי', `<section class="card">${rows || '<p class="empty">אין עדיין סימניות. בתוך תפילה או ספר לחצו על סמל הסימנייה בפינה כדי לשמור את המקום.</p>'}</section>
    <p class="hint">סימנייה אחת לכל דף; שמירה חוזרת באותו דף מעדכנת את המקום.</p>`, { back: '#books', nav: 'books' });
  $('main').onclick = (e) => {
    const del = e.target.closest('[data-del]');
    if (del) { const a = readBms(); a.splice(+del.dataset.del, 1); writeBms(a); renderBookmarks(); return; }
    const a = e.target.closest('a[data-i]');
    if (a) pendingScroll = { h: a.getAttribute('href'), y: list[+a.dataset.i].y };
  };
}
let pendingScroll = null;
let pendingFind = null;
// after a page renders (some load their text a moment later): go to the saved place or the searched words
function afterRoute() {
  if (!pendingScroll && !pendingFind) return;
  const job = { s: pendingScroll && pendingScroll.h === location.hash ? pendingScroll : null, f: pendingFind && pendingFind.h === location.hash ? pendingFind.q : '' };
  pendingScroll = null; pendingFind = null;
  if (!job.s && !job.f) return;
  let tries = 0;
  const tick = () => {
    const m = $('main');
    if ((!m || $('.loading', m) || m.textContent.length < 50) && tries++ < 60) { setTimeout(tick, 100); return; }
    if (job.s) { window.scrollTo(0, job.s.y * document.documentElement.scrollHeight); return; }
    const want = noNikud(job.f);
    const el = [...document.querySelectorAll('main p.tx, main h2, main h3, main .bcard')].find((e) => noNikud(e.textContent).includes(want));
    if (el) {
      const d = el.closest('details'); if (d) d.open = true;
      el.scrollIntoView({ block: 'center' }); el.classList.add('found'); setTimeout(() => el.classList.remove('found'), 2500);
    }
  };
  setTimeout(tick, 50);
}

/* ---------------- search inside the siddur ---------------- */
const noNikud = (t) => String(t || '').replace(/<[^>]+>/g, ' ').replace(/[\u0591-\u05C7]/g, '').replace(/[״"׳'.,:;()\-־]/g, ' ').replace(/\s+/g, ' ').trim();
let SIDX = null;
async function siddurIndex() {
  if (SIDX && SIDX.n === S.nusach) return SIDX.list;
  const sid = await load(S.nusach);
  const list = [];
  for (const [id, prog] of Object.entries(PROGS[S.nusach] || P_SEFARD)) {
    for (const part of prog.parts || []) {
      const t = typeof part.t === 'function' ? '' : part.t;
      for (const pth of part.p || []) {
        const spec = Array.isArray(pth) ? { path: [pth[0], pth[1]] } : pth;
        const node = getPath(sid, spec.path || []);
        if (!node) continue;
        for (const x of flatten(node)) list.push({ h: '#p-' + id, where: prog.title + (t ? ' · ' + t : ''), x: noNikud(x) });
      }
    }
  }
  for (const [id, title] of Object.entries(OTHER_TITLES)) {
    const own = (OTHER_PATHS[S.nusach] || {})[id];
    const node = own ? getPath(sid, own) : (OTHER_PATHS.sefard[id] ? getPath(await load('sefard'), OTHER_PATHS.sefard[id]) : null);
    if (node) for (const x of flatten(node)) list.push({ h: '#s-' + id, where: title, x: noNikud(x) });
  }
  for (const b of BRACHOT) list.push({ h: '#brachot', where: 'ברכות · ' + b.he, x: noNikud(b.he + ' ' + (b.text || '')), name: b.he });
  SIDX = { n: S.nusach, list };
  return list;
}
async function searchSiddur(q) {
  const box = $('#sr');
  if (!box) return;
  const want = noNikud(q);
  if (want.length < 2) { box.hidden = true; return; }
  const list = await siddurIndex();
  if (!$('#sr') || noNikud($('#q').value) !== want) return;
  const seen = new Set();
  const hits = [];
  for (const it of list) {
    const at = it.x.indexOf(want);
    if (at < 0) continue;
    const key = it.where + '|' + it.h;
    if (seen.has(key)) continue;
    seen.add(key);
    const a = Math.max(0, at - 30);
    hits.push({ ...it, snip: (a ? '…' : '') + it.x.slice(a, at) + '<mark>' + esc(it.x.slice(at, at + want.length)) + '</mark>' + esc(it.x.slice(at + want.length, at + want.length + 50)) + '…' });
    if (hits.length >= 25) break;
  }
  box.hidden = false;
  box.innerHTML = `<h2>${S.lang === 'en' ? 'In the siddur' : 'בתוך הסידור'}</h2>` + (hits.length ? hits.map((h, i) => `<a class="srow" href="${h.h}" data-i="${i}"><b>${esc(h.where)}</b><small>${h.snip}</small></a>`).join('') : `<p class="empty">${S.lang === 'en' ? 'Nothing found' : 'לא נמצא'}</p>`);
  box.onclick = (e) => { const a = e.target.closest('a[data-i]'); if (a) pendingFind = { h: a.getAttribute('href'), q: hits[+a.dataset.i].name || q }; };
}

/* ---------------- yahrzeit (8 Elul): Tehillim, Mishnayot and El Malei Rachamim ---------------- */
const isYahrzeit = (hd) => hd.getMonth() === months.ELUL && hd.getDate() === 8;
const AZKARA_PSALMS = [33, 16, 17, 72, 91, 104, 130];
const NAME_LETTERS = ['י', 'ה', 'ו', 'ד', 'ה'];
const NESHAMA = ['נ', 'ש', 'מ', 'ה'];
const ALEPH_BET = 'אבגדהוזחטיכלמנסעפצקרשת';
async function renderAzkara(arg) {
  const av = arg ? avelList().find((x) => x.id === arg) : null;
  if (av) return renderAzkaraFor(av);
  page('לעילוי נשמת', '<p class="loading">טוען…</p>', { back: '#home', nav: false, cls: 'reading' });
  const [ps, mik] = await Promise.all([loadBook('Psalms'), load('mishnah_Mishnah_Mikvaot').catch(() => null)]);
  let h = `<div class="azk"><div class="azk-c">${CANDLE_SVG}</div><p>${DEDICATION.title} ${DEDICATION.rel}</p><p class="azk-n">${DEDICATION.name}</p><p class="azk-d">${DEDICATION.date}</p></div>`;
  h += '<section><h2 class="ph">תהילים</h2>';
  for (const c of AZKARA_PSALMS) h += `<h3 class="sh">מזמור ${gematriya(c)}</h3><p class="tx">${refText('Psalms', c + ':1', c + ':' + ps[c - 1].length)}</p>`;
  h += '</section><section><h2 class="ph">תהילים קי״ט · אותיות השם ״יהודה״ ואותיות ״נשמה״</h2>';
  for (const l of [...NAME_LETTERS, ...NESHAMA]) {
    const k = ALEPH_BET.indexOf(l);
    h += `<h3 class="sh">אות ${l}</h3><p class="tx">${refText('Psalms', '119:' + (k * 8 + 1), '119:' + (k * 8 + 8))}</p>`;
  }
  h += '</section>';
  if (mik && mik[6]) h += `<section><h2 class="ph">משניות · מסכת מקוואות פרק ז׳</h2>${mik[6].map((m, i) => `<p class="tx"><sup>${gematriya(i + 1)}</sup>${m}</p>`).join('')}</section>`;
  h += `<section><h2 class="ph">אל מלא רחמים</h2><p class="tx">אֵל מָלֵא רַחֲמִים, שׁוֹכֵן בַּמְּרוֹמִים, הַמְצֵא מְנוּחָה נְכוֹנָה תַּחַת כַּנְפֵי הַשְּׁכִינָה, בְּמַעֲלוֹת קְדוֹשִׁים וּטְהוֹרִים כְּזֹהַר הָרָקִיעַ מַזְהִירִים, אֶת נִשְׁמַת <b>יְהוּדָה בֶּן נַפְתָּלִי הֶרְץ</b> שֶׁהָלַךְ לְעוֹלָמוֹ, בַּעֲבוּר שֶׁבְּלִי נֶדֶר אֶתֵּן צְדָקָה בְּעַד הַזְכָּרַת נִשְׁמָתוֹ. בְּגַן עֵדֶן תְּהֵא מְנוּחָתוֹ. לָכֵן בַּעַל הָרַחֲמִים יַסְתִּירֵהוּ בְּסֵתֶר כְּנָפָיו לְעוֹלָמִים, וְיִצְרֹר בִּצְרוֹר הַחַיִּים אֶת נִשְׁמָתוֹ, יְהֹוָה הוּא נַחֲלָתוֹ, וְיָנוּחַ בְּשָׁלוֹם עַל מִשְׁכָּבוֹ, וְנֹאמַר אָמֵן.</p></section><div class="end">${DEDICATION.end}</div>`;
  $('main').innerHTML = h;
}
async function renderAzkaraFor(av) {
  page('לעילוי נשמת', '<p class="loading">טוען…</p>', { back: '#home', nav: false, cls: 'reading' });
  const [ps, mik] = await Promise.all([loadBook('Psalms'), load('mishnah_Mishnah_Mikvaot').catch(() => null)]);
  let h = `<div class="azk"><div class="azk-c">${CANDLE_SVG}</div><p>לעילוי נשמת</p><p class="azk-n">${esc(av.name)} ${esc(av.parent || '')}</p><p class="azk-d">${hebDate(avelHd(av))}</p></div>`;
  h += '<section><h2 class="ph">תהילים</h2>';
  for (const c of AZKARA_PSALMS) h += `<h3 class="sh">מזמור ${gematriya(c)}</h3><p class="tx">${refText('Psalms', c + ':1', c + ':' + ps[c - 1].length)}</p>`;
  h += `</section><section><h2 class="ph">תהילים קי״ט · אותיות השם ״${esc(av.name)}״ ואותיות ״נשמה״</h2>`;
  for (const l of [...nameLetters(av.name), ...NESHAMA]) {
    const k = ALEPH_BET.indexOf(l);
    h += `<h3 class="sh">אות ${l}</h3><p class="tx">${refText('Psalms', '119:' + (k * 8 + 1), '119:' + (k * 8 + 8))}</p>`;
  }
  h += '</section>';
  if (mik && mik[6]) h += `<section><h2 class="ph">משניות · מסכת מקוואות פרק ז׳</h2>${mik[6].map((m, i) => `<p class="tx"><sup>${gematriya(i + 1)}</sup>${m}</p>`).join('')}</section>`;
  h += `<section><h2 class="ph">אל מלא רחמים</h2><p class="tx">אֵל מָלֵא רַחֲמִים, שׁוֹכֵן בַּמְּרוֹמִים, הַמְצֵא מְנוּחָה נְכוֹנָה תַּחַת כַּנְפֵי הַשְּׁכִינָה, בְּמַעֲלוֹת קְדוֹשִׁים וּטְהוֹרִים כְּזֹהַר הָרָקִיעַ מַזְהִירִים, אֶת נִשְׁמַת <b>${esc(av.name)} ${esc(av.parent || '')}</b> שֶׁהָלַךְ לְעוֹלָמוֹ, בַּעֲבוּר שֶׁבְּלִי נֶדֶר אֶתֵּן צְדָקָה בְּעַד הַזְכָּרַת נִשְׁמָתוֹ. בְּגַן עֵדֶן תְּהֵא מְנוּחָתוֹ. לָכֵן בַּעַל הָרַחֲמִים יַסְתִּירֵהוּ בְּסֵתֶר כְּנָפָיו לְעוֹלָמִים, וְיִצְרֹר בִּצְרוֹר הַחַיִּים אֶת נִשְׁמָתוֹ, יְהֹוָה הוּא נַחֲלָתוֹ, וְיָנוּחַ בְּשָׁלוֹם עַל מִשְׁכָּבוֹ, וְנֹאמַר אָמֵן.</p></section><p class="hint">אם הנפטרת אשה: ״שֶׁהָלְכָה לְעוֹלָמָהּ… נִשְׁמָתָהּ… מִשְׁכָּבָהּ״.</p>`;
  $('main').innerHTML = h;
}
/* ---------------- settings ---------------- */
function vibUntilText() {
  let u = 0;
  try { u = +NATIVE_APP.vibrateUntil(); } catch (e) { u = 0; }
  if (!u || u < Date.now()) return '';
  return `<p class="hint">הטלפון בשקט (רטט או נא לא להפריע) עד ${fmtTime(new Date(u))} · <button type="button" id="ringnow" class="linkbtn">להחזיר למצב רגיל עכשיו</button></p>`;
}
function renderSettings() {
  page('הגדרות', `
    <section class="card hat-card"><h2>חתימת הברכות</h2>
      <p class="hint">איך מסיימים כל ברכה בתפילה. <b>חתימה רגילה</b> – כמו בכל סידור: ״ברוך אתה ה׳…״ ועונים אמן. <b>נוסח הר הבית</b> – לפני החתימה מוסיפים ״ברוך ה׳ אלוהי ישראל מן העולם ועד העולם״, ועונים ״ברוך שם כבוד מלכותו לעולם ועד״ במקום אמן (מסומן בזהב).</p>
      ${hatSel()}
      <div class="hat-demo">${hatDemo()}</div>
      <button type="button" class="hat-both" data-hat="${S.hatima === 'both' ? 'har' : 'both'}">${S.hatima === 'both' ? '✓ מוצגות שתי החתימות (לבדיקה) – לחצו לביטול' : 'להציג את שתי החתימות זו לצד זו (לבדיקה)'}</button></section>
    <section class="card form">
      <label>שפה<select id="lang"><option value="he">עברית</option><option value="en">English</option></select></label>
      <label>נוסח<select id="nusach"><option value="sefard">ספרד</option><option value="ashkenaz">אשכנז</option><option value="edot">עדות המזרח</option></select>
        <small>קובע גם מתי מופיעות סליחות</small></label>
      <label>ברכות השחר<select id="gender"><option value="m">בלשון זכר (גוי, עבד, אשה)</option><option value="f">בלשון נקבה (גויה, שפחה, כרצונו)</option></select>
        <small>אשה מברכת ״שלא עשני גויה״, ״שלא עשני שפחה״ ו״שעשני כרצונו״</small></label>
      <label>עיר<select id="city"><option value="${MYLOC}" ${S.city === MYLOC ? 'selected' : ''}>📍 ${S.city === MYLOC ? esc(placeName()) : MYLOC + ' (GPS)'}</option>${CITIES.map((c) => `<option value="${c[0]}" ${c[0] === S.city ? 'selected' : ''}>${c[0]}</option>`).join('')}</select>
        <small>לזמני היום, לתחילת היום העברי ולפורים</small></label>
      <label>פורים<select id="purim">
        <option value="auto">לפי העיר</option><option value="14">י״ד אדר</option><option value="15">ט״ו אדר (ירושלים)</option><option value="both">שניהם</option></select></label>
      <label class="sw"><span>בן חוץ לארץ – שני ימים טובים</span><input type="checkbox" id="chul" ${S.chul ? 'checked' : ''}></label>
      <small>לוח החגים, יום טוב שני, חול המועד, קריאת התורה, הפרשה ו״ותן טל ומטר״ – לפי חוץ לארץ. זמני היום נשארים לפי העיר שנבחרה.</small>
    </section>
    <section class="card form">
      <h2>${icon('clock', 18)} זמנים ומנהגים</h2>
      <label>הדלקת נרות שבת וחג<select id="candleMin">${[['auto', 'לפי העיר (ירושלים 40, חיפה 30, אחרות 20)'], ['18', '18 דקות לפני השקיעה'], ['20', '20 דקות'], ['22', '22 דקות'], ['30', '30 דקות'], ['40', '40 דקות']].map(([v, l]) => `<option value="${v}" ${String(S.candleMin || 'auto') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="sw"><span>צאת הכוכבים לפי רבנו תם (72 דקות)</span><input type="checkbox" id="rt" ${S.rt ? 'checked' : ''}></label>
      <label class="sw"><span>יום העצמאות ויום ירושלים – הלל, בלי תחנון</span><input type="checkbox" id="atzmaut" ${S.atzmaut ? 'checked' : ''}></label>
      <label>תצוגת השעה<select id="clock"><option value="24" ${S.clock !== '12' ? 'selected' : ''}>24 שעות (19:30)</option><option value="12" ${S.clock === '12' ? 'selected' : ''}>12 שעות (7:30 PM)</option></select></label>
    </section>
    <section class="card form redb">
      <h2>${icon('heart', 18)} שמות לרפואה</h2>
      <small>שם אחד בכל שורה, למשל: רות בת מרים. יופיעו באדום בברכת רפאנו.</small>
      <textarea id="names" rows="6" placeholder="פלוני בן פלונית">${esc((S.names || []).join('\n'))}</textarea>
    </section>
    <section class="card form redb">
      <h2>${icon('heart', 18)} תפילה אישית בשמע קולנו</h2>
      <small>מה שתכתבו כאן יופיע באדום בעמידה, בברכת שמע קולנו, לפני ״כי אתה שומע תפילת כל פה״ – המקום לבקשות אישיות. למשל: פרנסה, זיווג הגון, הצלחה בלימודים.</small>
      <textarea id="myPrayer" rows="4" maxlength="1500" placeholder="יהי רצון מלפניך…">${esc(S.myPrayer || '')}</textarea>
    </section>
    <section class="card form">
      <label class="sw"><span>מצנזר שמות ה׳</span><input type="checkbox" id="censor" ${S.censor ? 'checked' : ''}></label>
      <label class="sw"><span>מצב לילה</span><input type="checkbox" id="night" ${S.night ? 'checked' : ''}></label>
      <label class="sw"><span>תרגום לאנגלית מתחת לטקסט</span><input type="checkbox" id="trans" ${S.trans ? 'checked' : ''}></label>
      <label class="sw"><span>טעמי המקרא בקריאת התורה</span><input type="checkbox" id="taamim" ${S.taamim ? 'checked' : ''}></label>
      <label class="sw"><span>הצג הוראות והלכות קטנות</span><input type="checkbox" id="notes" ${S.notes ? 'checked' : ''}></label>
      <label>חזרה לאותו מקום<select id="resume">${[[0, 'אף פעם – תמיד לדף הבית'], [1, 'אם חוזרים תוך דקה'], [3, 'אם חוזרים תוך 3 דקות'], [5, 'אם חוזרים תוך 5 דקות'], [10, 'אם חוזרים תוך 10 דקות'], [15, 'אם חוזרים תוך רבע שעה'], [30, 'אם חוזרים תוך חצי שעה'], [60, 'אם חוזרים תוך שעה'], [1440, 'אם חוזרים באותו יום (24 שעות)'], [-1, 'תמיד – לאותו מקום']].map(([v, t]) => `<option value="${v}" ${+(S.resumeMin === undefined ? 3 : S.resumeMin) === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <small>כשפותחים את האפליקציה מחדש: אחרי הזמן הזה היא נפתחת בדף הבית, ולפניו באותו מקום שבו הייתם</small></label>
      <label class="sw"><span>המסך לא נכבה כל עוד האפליקציה פתוחה</span><input type="checkbox" id="awake" ${S.awake !== false ? 'checked' : ''}></label>
      ${NATIVE_APP && NATIVE_APP.vibrateFor ? `<label class="sw"><span>לשאול אם להשקיט את הטלפון (רטט / נא לא להפריע) כשפותחים תפילה</span><input type="checkbox" id="vibask" ${S.vibAsk !== false ? 'checked' : ''}></label>${vibUntilText()}<button type="button" class="qbtn" id="quietnow">להשקיט את הטלפון עכשיו…</button>` : ''}
      <label class="sw"><span>כתב גדול בתפילות</span><input type="checkbox" id="chazzan" ${S.chazzan ? 'checked' : ''}></label>
      <label>גודל כתב <input type="range" id="font" min="16" max="36" step="1" value="${S.font}"></label>
      <p id="sample" style="margin:0">בָּרוּךְ אַתָּה יְהֹוָה אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם</p>
    </section>
    ${NATIVE_APP && NATIVE_APP.schedule ? `<section class="card form">
      <h2>${icon('bell', 18)} התראות</h2>
      ${notifPermText()}
      <label>מנחה<select id="n-mincha">${[[0, 'בלי'], [15, 'רבע שעה לפני השקיעה'], [30, 'חצי שעה לפני השקיעה'], [45, '45 דקות לפני השקיעה'], [60, 'שעה לפני השקיעה']].map(([v, t]) => `<option value="${v}" ${+((S.notif || {}).mincha || 0) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>הדלקת נרות שבת וחג<select id="n-candles">${[[0, 'בלי'], [15, 'רבע שעה לפני'], [30, 'חצי שעה לפני'], [60, 'שעה לפני'], [120, 'שעתיים לפני']].map(([v, t]) => `<option value="${v}" ${+((S.notif || {}).candles || 0) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>הכנות לשבת (שעון שבת ועוד)<select id="n-prep">${[[0, 'בלי'], [30, 'חצי שעה לפני הדלקת נרות'], [60, 'שעה לפני הדלקת נרות'], [90, 'שעה וחצי לפני'], [120, 'שעתיים לפני'], [180, 'שלוש שעות לפני']].map(([v, t]) => `<option value="${v}" ${+((S.notif || {}).prep || 0) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="sw"><span>ספירת העומר – בצאת הכוכבים (רק אם עוד לא סימנתם)</span><input type="checkbox" id="n-omer" ${(S.notif || {}).omer ? 'checked' : ''}></label>
      <label class="sw"><span>נרות חנוכה – בזמן ההדלקה</span><input type="checkbox" id="n-chanukah" ${(S.notif || {}).chanukah ? 'checked' : ''}></label>
      <label class="sw"><span>${DEDICATION.title} ${DEDICATION.rel} – ביום השנה</span><input type="checkbox" id="n-yahrzeit" ${(S.notif || {}).yahrzeit ? 'checked' : ''}></label>
      <label class="sw"><span>תזכורות מיוחדות: ברכת האילנות, יום כיפור קטן, תפילת השל״ה, בדיקת מזוזות ותפילין</span><input type="checkbox" id="n-annual" ${(S.notif || {}).annual ? 'checked' : ''}></label>
      ${(S.notif || {}).annual ? `<label>מזוזות נבדקו לאחרונה<input type="date" id="ck-mezuza" value="${(S.checks || {}).mezuza || ''}"></label>${(S.checks || {}).mezuza ? `<small>הבדיקה הבאה: ${nextCheck(S.checks.mezuza).toLocaleDateString('he-IL')}${nextCheck(S.checks.mezuza) < NOW() ? ' – <b class="red">כבר הגיע הזמן</b>' : ''}</small>` : ''}
      <label>תפילין נבדקו לאחרונה<input type="date" id="ck-tefillin" value="${(S.checks || {}).tefillin || ''}"></label>${(S.checks || {}).tefillin ? `<small>הבדיקה הבאה: ${nextCheck(S.checks.tefillin).toLocaleDateString('he-IL')}${nextCheck(S.checks.tefillin) < NOW() ? ' – <b class="red">כבר הגיע הזמן</b>' : ''}</small>` : ''}` : ''}
      <label class="sw"><span>התראה קבועה עם הזמן הבא (סוף זמן ק״ש, שקיעה…) – בימות החול, כשהזמן קרוב (עד 6 שעות לפניו)</span><input type="checkbox" id="n-ongoing" ${S.ongoing ? 'checked' : ''}></label>
      <small>ההתראות מתוזמנות לשבועיים קדימה ומתחדשות בכל פתיחה של האפליקציה.</small>
    </section>` : ''}
    <section class="card form">
      <h2>לימוד יומי</h2>
      ${LEARN.map(([k, n]) => `<label class="sw"><span>${n}</span><input type="checkbox" data-lsel="${k}" ${S.learning.includes(k) ? 'checked' : ''}></label>`).join('')}
    </section>
    <p class="hint" dir="ltr">English: Metsudah Siddur by Avrohom Davis (CC-BY), The Standard Prayer Book by Simeon Singer (1915), JPS 1917 Tanakh, Metsudah Kitzur Shulchan Aruch (CC-BY) and the Sefaria Community Translation (CC0).</p>
    <section class="card form"><h2>גיבוי ושחזור</h2>
      <small>ההגדרות, הסימניות, האירועים, המניינים, הלימוד ומעשר הכספים נשמרים רק בטלפון. שמרו קובץ גיבוי (למשל בדרייב או בוואטסאפ לעצמכם) כדי להעביר לטלפון חדש.</small>
      <div class="grid2"><button type="button" class="qbtn" id="bk-save">שמירת גיבוי</button><button type="button" class="qbtn" id="bk-open">שחזור מגיבוי</button></div></section>
    ${NATIVE_APP && NATIVE_APP.openUrl ? '<button type="button" class="qbtn" id="updnow">לבדוק אם יש גרסה חדשה</button>' : ''}
    <a class="tile about-tile" href="#about"><b>אודות ומה חדש</b><small>גרסה ${esc(APP_VER)} · מה יש בסידור ומה השתנה</small></a>`, { nav: 'set' });
  $('#purim').value = S.purim;
  $('#nusach').value = S.nusach;
  $('#gender').value = S.gender || 'm';
  $('#resume').onchange = (e) => { S.resumeMin = +e.target.value; save(); };
  $('#chazzan').onchange = (e) => { S.chazzan = e.target.checked; save(); };
  const optChanged = () => { save(); try { scheduleReminders(); } catch (err) { /* later */ } try { pushWidget(); } catch (err) { /* later */ } };
  $('#candleMin').onchange = (e) => { S.candleMin = e.target.value; optChanged(); };
  $('#rt').onchange = (e) => { S.rt = e.target.checked; optChanged(); };
  $('#atzmaut').onchange = (e) => { S.atzmaut = e.target.checked; optChanged(); };
  $('#clock').onchange = (e) => { S.clock = e.target.value; optChanged(); };
  if ($('#updnow')) $('#updnow').onclick = () => checkUpdate(true);
  const nset = (k, v) => {
    S.notif = { ...NOTIF_DEF, ...(S.notif || {}), [k]: v }; save();
    let st = 'granted';
    try { st = NATIVE_APP.notifPermission(); } catch (e) { st = 'granted'; }
    if (v && st === 'ask') { try { NATIVE_APP.askNotifPermission(); } catch (e) { /* older app */ } }
    scheduleReminders();
    const y = window.scrollY; renderSettings(); window.scrollTo(0, y);
  };
  ['mincha', 'candles', 'prep'].forEach((k) => { if ($('#n-' + k)) $('#n-' + k).onchange = (e) => nset(k, +e.target.value); });
  ['omer', 'chanukah', 'yahrzeit', 'annual'].forEach((k) => { if ($('#n-' + k)) $('#n-' + k).onchange = (e) => nset(k, e.target.checked); });
  ['mezuza', 'tefillin'].forEach((k) => { if ($('#ck-' + k)) $('#ck-' + k).onchange = (e) => { S.checks = { ...(S.checks || {}), [k]: e.target.value }; save(); scheduleReminders(); const y = window.scrollY; renderSettings(); window.scrollTo(0, y); }; });
  if ($('#n-ongoing')) $('#n-ongoing').onchange = (e) => {
    S.ongoing = e.target.checked; save();
    try { if (S.ongoing && NATIVE_APP.notifPermission() === 'ask') NATIVE_APP.askNotifPermission(); } catch (err) { /* older app */ }
    pushWidget(); toast(S.ongoing ? 'ההתראה הקבועה הופעלה' : 'ההתראה הקבועה כובתה');
  };
  if ($('#bk-save')) $('#bk-save').onclick = makeBackup;
  if ($('#bk-open')) $('#bk-open').onclick = openBackup;
  if ($('#nperm')) $('#nperm').onclick = () => { try { NATIVE_APP.askNotifPermission(); } catch (e) { /* older app */ } };
  if ($('#nset')) $('#nset').onclick = () => { try { NATIVE_APP.openNotifSettings(); } catch (e) { /* older app */ } };
  $('#awake').onchange = (e) => { S.awake = e.target.checked; save(); keepAwake(S.awake); };
  if ($('#vibask')) $('#vibask').onchange = (e) => { S.vibAsk = e.target.checked; save(); };
  if ($('#quietnow')) $('#quietnow').onclick = () => askVibrate('', true);
  if ($('#ringnow')) $('#ringnow').onclick = () => { try { NATIVE_APP.ringAgain(); } catch (e) { /* older app */ } toast('הטלפון חזר למצב רגיל'); renderSettings(); };
  $('#gender').onchange = (e) => { S.gender = e.target.value; save(); };
  $('#lang').value = S.lang;
  $('#lang').onchange = (e) => { S.lang = e.target.value; if (S.lang === 'en' && S.trans === false && !S._transSet) S.trans = true; save(); pushWidget(); if (notifOn()) scheduleReminders(); if (S.lang === 'he') location.reload(); else route(); };
  $('#trans').addEventListener('change', () => { S._transSet = true; save(); });
  $('#nusach').onchange = (e) => { S.nusach = e.target.value; save(); };
  $('#city').onchange = (e) => {
    if (e.target.value === MYLOC) { useMyLocation((ok) => { if (!ok) e.target.value = S.city; renderSettings(); }); return; }
    S.city = e.target.value; save(); pushWidget(); if (notifOn()) scheduleReminders();
  };
  $('#purim').onchange = (e) => { S.purim = e.target.value; save(); };
  $('#chul').onchange = (e) => { S.chul = e.target.checked; save(); try { scheduleReminders(); } catch (err) { /* later */ } try { pushWidget(); } catch (err) { /* later */ } toast(S.chul ? 'הלוח לפי חוץ לארץ – שני ימים טובים' : 'הלוח לפי ארץ ישראל'); };
  $('#names').oninput = (e) => { S.names = e.target.value.split('\n').map((x) => x.trim()).filter(Boolean); save(); };
  $('#myPrayer').oninput = (e) => { S.myPrayer = e.target.value.slice(0, 1500); save(); };
  ['censor', 'night', 'notes', 'taamim', 'trans'].forEach((k) => { $('#' + k).onchange = (e) => { S[k] = e.target.checked; save(); }; });
  $('#censor').addEventListener('change', () => { const y = window.scrollY; renderSettings(); window.scrollTo(0, y); });
  $('#font').oninput = (e) => { S.font = +e.target.value; save(); };
  document.querySelectorAll('[data-lsel]').forEach((el) => {
    el.onchange = () => { S.learning = [...document.querySelectorAll('[data-lsel]:checked')].map((x) => x.dataset.lsel); save(); };
  });
}

/* ---------------- router ---------------- */
function route() {
  const h = decodeURIComponent(location.hash.replace(/^#/, ''));
  const k = h.indexOf('-');
  const a = k < 0 ? h : h.slice(0, k);
  const b = k < 0 ? '' : h.slice(k + 1).replace(/_/g, ' ');
  try {
    if (a === 'p' && P[b]) return renderPrayer(b);
    if (a === 'menu') return renderMenu();
    if (a === 's' && b === 'reiya') return renderBrachot();
    if (a === 'brachot') return renderBrachot();
    if (a === 's') return renderOther(b);
    if (a === 'tehillim') return b ? renderTehillim(b) : renderTehillimMenu();
    if (a === 'read') return renderBook(b);
    if (a === 'megilla') return renderMegilla();
    if (a === 'megillot') return renderMegillot();
    if (a === 'haftara') return renderHaftara();
    if (a === 'tzara') return renderTzara();
    if (a === 'chatzot') return renderChatzot();
    if (a === 'selichot') return renderSelichot();
    if (a === 'learn') return renderLearn();
    if (a === 'mb') return renderMB();
    if (a === 'books') return renderBooks();
    if (a === 'mbi') return renderMBIndex();
    if (a === 'mbs') return renderMBSiman(b);
    if (a === 'l') return renderLearnItem(b);
    if (a === 'torah') return b === 'today' ? renderParasha('today') : renderTorahMenu();
    if (a === 'parasha') return renderParasha(b);
    if (a === 'tanakh') return renderTanakh();
    if (a === 'kitzur') return renderKitzurIndex();
    if (a === 'ks') return renderKitzurSiman(b);
    if (a === 'tn') return renderTanakhBook(b);
    if (a === 'tc') return renderTanakhChapter(b);
    if (a === 'zmanim') return renderZmanim(b);
    if (a === 'bookmarks') return renderBookmarks();
    if (a === 'about') return renderAbout();
    if (a === 'calendar') return renderCalendar(b);
    if (a === 'compass') return renderCompass();
    if (a === 'meat') return renderMeat();
    if (a === 'mechira') return renderMechira();
    if (a === 'prep') return renderPrep();
    if (a === 'minyan') return renderMinyanim();
    if (a === 'food') return renderFood(b);
    if (a === 'moadim') return renderMoadim();
    if (a === 'hoshanot') return renderHoshanot(b);
    if (a === 'avel') return renderAvel();
    if (a === 'maaser') return renderMaaser();
    if (a === 'mishna') return renderMishnaIndex();
    if (a === 'mt') return renderMishnaTractate(b);
    if (a === 'mc') return renderMishnaChapter(b);
    if (a === 'gemara') return renderGemaraIndex();
    if (a === 'gt') return renderGemaraTractate(b);
    if (a === 'gd') return renderGemaraDaf(b);
    if (a === 'rambam') return renderRambamIndex();
    if (a === 'rh') return renderRambamHilchot(b);
    if (a === 'rp') return renderRambamPerek(b);
    if (a === 'sa') return renderSAIndex();
    if (a === 'sap') return renderSAPart(b);
    if (a === 'sas') return renderSASiman(b);
    if (a === 'chinuch') return renderChinuchIndex();
    if (a === 'chn') return renderChinuch(b);
    if (a === 'bih') return renderBenIshHai(b);
    if (a === 'msy') return renderMusar('mesilat', b);
    if (a === 'otz') return renderMusar('orchot', b);
    if (a === 'azkara') return renderAzkara(b);
    if (a === 'settings') return renderSettings();
    return renderHome();
  } catch (e) {
    app().innerHTML = `<p class="empty">שגיאה: ${esc(e.message)}</p>`;
    console.error(e);
  }
}
// settings saved before the backup check existed are cleaned on start as well
try { S = { ...DEFAULTS, ...cleanSettings(S) }; setMyLoc(S.myLoc); } catch (e) { /* keep as is */ }
window.addEventListener('hashchange', route);
window.addEventListener('hashchange', afterRoute);
window.addEventListener('unhandledrejection', (e) => { const m = $('main'); if (m) m.innerHTML = `<p class="empty">שגיאה בטעינה: ${esc(e.reason && e.reason.message)}</p>`; });
applyTheme();
startTranslating(() => S.lang === 'en');

/* ---------------- censoring the Names (on every page, including the settings sample) ---------------- */
const MKS = '[\\u0591-\\u05C7]*';
const RE_YHVH = new RegExp('י' + MKS + 'ה' + MKS + 'ו' + MKS + 'ה' + MKS, 'g');
const RE_YY = new RegExp('(^|[^\\u05D0-\\u05EA\\u0591-\\u05C7])י' + MKS + 'י' + '[\\u05B8\\u05B7]' + '(?![\\u05D0-\\u05EA])', 'g');
const RE_ELOHIM = new RegExp('(א' + MKS + 'ל' + MKS + '(?:[\\u05B9\\u05BA]|ו[\\u05B9\\u05BA]?)' + MKS + ')ה', 'g');
const RE_ADONAI = new RegExp('(א' + MKS + 'ד' + MKS + '(?:[\\u05B9\\u05BA]|ו[\\u05B9\\u05BA]?)' + MKS + ')(נ' + MKS + 'י)', 'g');
function censorText(t) {
  return t.replace(RE_YHVH, 'ה׳').replace(RE_YY, '$1ה׳').replace(RE_ELOHIM, '$1ק').replace(RE_ADONAI, '$1-$2');
}
function censorTree(root) {
  if (!S.censor || !root) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const v = n.nodeValue;
    if (v && /[\u05D0-\u05EA]/.test(v)) { const c = censorText(v); if (c !== v) n.nodeValue = c; }
  }
}
new MutationObserver((list) => {
  if (!S.censor) return;
  for (const m of list) {
    if (m.type === 'characterData') censorTree(m.target.parentNode);
    else m.addedNodes.forEach((nd) => (nd.nodeType === 3 ? censorTree(nd.parentNode) : censorTree(nd)));
  }
}).observe(document.body, { childList: true, subtree: true, characterData: true });
censorTree(document.body);

/* ---------------- resume: within 3 minutes back to the same place, otherwise the home page ---------------- */
// how long after leaving the app it reopens at the same place (Settings; default 3 minutes; -1 always, 0 never)
const resumeMs = () => { const m = S.resumeMin === undefined ? 3 : +S.resumeMin; return m < 0 ? Infinity : m * 60 * 1000; };
const RK = 'siddur.resume';
// the Android app keeps the place in its own storage too (written at once, so it survives the app being closed)
const NATIVE = typeof window.AppStore !== 'undefined' ? window.AppStore : null;
function savePlace() {
  const v = JSON.stringify({ h: location.hash, y: Math.round(window.scrollY), t: Date.now() });
  try { if (NATIVE) NATIVE.set(RK, v); } catch (e) { /* ignore */ }
  try { localStorage.setItem(RK, v); } catch (e) { /* ignore */ }
}
function readPlace() {
  try { const n = NATIVE && NATIVE.get(RK); if (n) return JSON.parse(n); } catch (e) { /* ignore */ }
  try { return JSON.parse(localStorage.getItem(RK) || 'null'); } catch (e) { return null; }
}
function restoreScroll(y) {
  if (!y) return;
  let n = 0;
  const tick = () => { window.scrollTo(0, y); if (Math.abs(window.scrollY - y) > 4 && n++ < 60) setTimeout(tick, 100); };
  setTimeout(tick, 60);
}
function goHomeIfStale() {
  const p = readPlace();
  if (!p || Date.now() - p.t <= resumeMs()) return;
  savePlace();
  if (location.hash && location.hash !== '#home') location.hash = '#home';
  else { route(); window.scrollTo(0, 0); }
  showDedication();
}
let saveT;
window.addEventListener('scroll', () => { clearTimeout(saveT); saveT = setTimeout(savePlace, 300); }, { passive: true });
window.addEventListener('hashchange', () => setTimeout(savePlace, 0));
window.addEventListener('pagehide', savePlace);
document.addEventListener('visibilitychange', () => { if (document.hidden) savePlace(); else { goHomeIfStale(); setTimeout(() => checkUpdate(false), 1500); } });
let hiddenAt = 0;
// Android Back: close the opening window, else go to the page's parent, else home, and only from home leave the app
window.__back = () => {
  const sp = document.querySelector('.splash');
  if (sp) { sp.remove(); return 'ok'; }
  const sheet = document.querySelector('.sheet');
  if (sheet) { sheet.remove(); return 'ok'; }
  const up = document.querySelector('.hd a.hb');
  const h = location.hash || '#home';
  if (up && up.getAttribute('href') && up.getAttribute('href') !== h) { location.replace(up.getAttribute('href')); return 'ok'; }
  if (h !== '#home' && h !== '#') { location.replace('#home'); return 'ok'; }
  return 'exit';
};
window.__hide = () => { hiddenAt = Date.now(); savePlace(); }; // called by the Android app when it goes to the background
// called by the Android app when it comes back: home after 3 minutes, and the dedication window every time the app is opened again
window.__resume = () => { goHomeIfStale(); setTimeout(() => checkUpdate(false), 1500); if (hiddenAt && Date.now() - hiddenAt > 5000) showDedication(); hiddenAt = 0; };

const start = readPlace();
// a link straight to a page (…/#selichot) opens that page; the saved place is only for opening the app plainly
const linked = !!location.hash && location.hash !== '#home';
if (linked) {
  route();
  showDedication();
} else if (start && Date.now() - start.t <= resumeMs()) {
  if (start.h && start.h !== location.hash) history.replaceState(null, '', location.pathname + location.search + start.h);
  route();
  restoreScroll(start.y);
  showDedication();
} else {
  if (start && location.hash) history.replaceState(null, '', location.pathname + location.search);
  route();
  showDedication();
}
setTimeout(showStartSheet, 3600);
setTimeout(() => {
  if (notifOn()) scheduleReminders();
  pushWidget();
  checkUpdate(false);
  // keep "my location" fresh (the app only; quietly, once in six hours)
  if (NATIVE_APP && NATIVE_APP.locate && S.city === MYLOC && (!S.myLoc || Date.now() - (S.myLoc.t || 0) > 6 * 3600e3)) {
    getLocation((l) => { if (l) { S.myLoc = { lat: +l.lat.toFixed(4), lon: +l.lon.toFixed(4), t: Date.now() }; setMyLoc(S.myLoc); save(); pushWidget(); } });
  }
}, 5000);
// opening screen with the dedication; not shown when coming back to the same place within 3 minutes

function showDedication() {
  if (document.querySelector('.splash')) return;
  const d = document.createElement('div');
  d.className = 'splash';
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-label', DEDICATION.title + ' ' + DEDICATION.rel + ', ' + DEDICATION.name);
  const E = DEDICATION_EN;
  if (S.lang === 'en') {
    d.setAttribute('aria-label', E.title + ' ' + E.rel + ' ' + E.first + ' ' + E.mid + ' ' + E.last);
    d.innerHTML = `<div class="splash-in" dir="ltr"><div class="splash-candle">${CANDLE_SVG}</div><p class="splash-t">${E.title}</p><p class="splash-r">${E.rel}</p><p class="splash-en"><b>${E.first}</b><span>${E.mid}</span><b>${E.last}</b></p><p class="splash-he" dir="rtl">${DEDICATION.name}</p><p class="splash-d">${E.date}</p><p class="splash-e">${E.end}</p></div>`;
  } else {
  d.innerHTML = `<div class="splash-in"><div class="splash-candle">${CANDLE_SVG}</div><p class="splash-t">${DEDICATION.title}</p><p class="splash-r">${DEDICATION.rel}</p><p class="splash-n">${DEDICATION.name}</p><p class="splash-d">${DEDICATION.date}</p><p class="splash-e">${DEDICATION.end}</p></div>`;
  }
  const close = () => { if (!d.parentNode) return; d.classList.add('out'); setTimeout(() => d.remove(), 450); };
  // on the yahrzeit the window stays open, with a way to the Tehillim and Mishnayot
  const yz = isYahrzeit(nowHDate(S.city, NOW()).hd);
  if (yz) $('.splash-in', d).insertAdjacentHTML('beforeend', `<p class="splash-y">${S.lang === 'en' ? 'Today is his yahrzeit' : 'היום יום השנה לפטירתו'}</p><a class="splash-b" href="#azkara">${S.lang === 'en' ? 'Tehillim and Mishnayot in his memory' : 'תהילים ומשניות לעילוי נשמתו'}</a>`);
  d.addEventListener('click', close);
  document.body.appendChild(d);
  if (!yz) setTimeout(close, 1500);
}

// tapping an opened halacha folds it back
document.addEventListener('click', (e) => {
  const n = e.target.closest && e.target.closest('details.hal[open] > .note, details.hal[open] > .tx, details.hal[open] > .en');
  if (n) n.parentElement.open = false;
});
