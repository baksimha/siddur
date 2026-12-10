import { UI, UI_PATTERNS } from './i18n_ui.js';
import { UI2, UI2_PATTERNS } from './i18n_ui2.js';
// English interface. Prayer texts stay in Hebrew; only the app's own words are translated.
const D = {
  'היום': 'Today', 'כל התפילות': 'All prayers', 'לימוד': 'Learning', 'הגדרות': 'Settings',
  'שחרית': 'Shacharit', 'מנחה': 'Mincha', 'ערבית': 'Maariv', 'עד חצות': 'until midday', 'עד השקיעה': 'until sunset', 'בלילה': 'at night',
  'בעמידה': 'In the Amidah', 'תחנון': 'Tachanun', 'אומרים': 'said', 'לא אומרים': 'not said', 'תהילים יומי': 'Daily Tehillim',
  'משנה ברורה יומי': 'Daily Mishnah Berurah', 'קריאת התורה': 'Torah reading', 'בשחרית': 'at Shacharit',
  'ראש חודש': 'Rosh Chodesh', 'חנוכה': 'Chanukah', 'תענית ציבור': 'Public fast', 'עשרת ימי תשובה': 'Ten Days of Repentance',
  'יעלה ויבוא · הלל · מוסף': 'Ya\'aleh VeYavo · Hallel · Musaf', 'על הניסים · הלל שלם': 'Al HaNisim · full Hallel',
  'עננו · סליחות · אבינו מלכנו': 'Aneinu · Selichot · Avinu Malkeinu', 'זכרנו לחיים · המלך הקדוש': 'Zochreinu · HaMelech HaKadosh',
  'משיב הרוח · ותן טל ומטר': 'Mashiv HaRuach · Tal UMatar', 'משיב הרוח · ותן ברכה': 'Mashiv HaRuach · Ten Bracha',
  'מוריד הטל · ותן טל ומטר': 'Morid HaTal · Tal UMatar', 'מוריד הטל · ותן ברכה': 'Morid HaTal · Ten Bracha',
  'סליחות': 'Selichot', 'סליחות להיום': 'Today\'s Selichot', 'הדלקת נרות חנוכה': 'Chanukah candle lighting', 'מגילת אסתר': 'Megillat Esther',
  'עם הברכות': 'with the blessings', 'מגילת איכה': 'Eicha', 'ספירת העומר': 'Counting the Omer', 'קידוש לבנה': 'Kiddush Levana', 'אפשר לברך': 'can be said now',
  'ברכות הראייה': 'Blessings on sights', 'ברכות': 'Blessings', 'הסימניות שלי': 'My bookmarks', 'מקומות ששמרת': 'Places you saved', 'המסך נשאר דלוק בתפילה ובקריאה': 'Keep the screen on while praying and reading', 'לעילוי נשמת': 'In loving memory', 'הדלקת נרות': 'Candle lighting', 'חצות הלילה': 'Midnight (chatzot)', 'צאת השבת / החג': 'End of Shabbat / festival', 'יום השנה לסבי': "My grandfather's yahrzeit", 'תהילים ומשניות לעילוי נשמתו': 'Tehillim and Mishnayot in his memory', 'בתוך הסידור': 'In the siddur', 'ברכות השחר': 'Morning blessings', 'בלשון זכר (גוי, עבד, אשה)': 'Masculine (goy, eved, isha)', 'בלשון נקבה (גויה, שפחה, כרצונו)': 'Feminine (goyah, shifcha, kirtzono)', 'ספרים': 'Books', 'ראייה, שמיעה, ריח, אוכל': 'Sight, sound, smell, food', 'ברק, רעם, קשת, מלך…': 'Lightning, thunder, rainbow, a king…', 'ברכות הראייה, השמיעה והריח': 'Blessings on sights, sounds and smells', 'ברכת המזון': 'Birkat HaMazon', 'מעין שלוש': 'Me\'ein Shalosh', 'תפילת הדרך': 'Traveler\'s prayer', 'תהילים': 'Tehillim',
  'בורא נפשות': 'Borei Nefashot', 'אשר יצר': 'Asher Yatzar', 'ק״ש על המיטה': 'Bedtime Shema', 'תפילה לעת צרה': 'Prayer in time of trouble',
  'הפטרת השבוע': 'This week\'s Haftarah', 'מגילות': 'Megillot', 'תיקון חצות': 'Tikkun Chatzot', 'שבע ברכות': 'Sheva Brachot', 'ברית מילה': 'Brit Milah',
  'נרות חנוכה': 'Chanukah candles', 'זמני היום': 'Zmanim', 'תנ״ך': 'Tanakh', 'קיצור שולחן ערוך': 'Kitzur Shulchan Arukh',
  'ברכות השחר ואשר יצר': 'Morning blessings', 'קריאת שמע על המיטה': 'Bedtime Shema',
  // prayer sections
  'השכמת הבוקר': 'On waking', 'הכנה לתפילה': 'Before praying', 'ברכות השחר': 'Morning blessings', 'קרבנות': 'Korbanot',
  'פסוקי דזמרה': 'Pesukei DeZimra', 'קריאת שמע': 'Shema', 'עמידה': 'Amidah', 'הלל': 'Hallel', 'אבינו מלכנו': 'Avinu Malkeinu',
  'והוא רחום': 'VeHu Rachum', 'שומר ישראל': 'Shomer Yisrael', 'חצי קדיש': 'Half Kaddish', 'אשרי ובא לציון': 'Ashrei & Uva LeTzion',
  'מוסף לראש חודש': 'Musaf for Rosh Chodesh', 'שיר של יום': 'Song of the day', 'לדוד ה׳ אורי': 'LeDavid',
  'קוה ועלינו': 'Kaveh & Aleinu', 'קרבנות ואשרי': 'Korbanot & Ashrei', 'קדיש ושיר למעלות': 'Kaddish', 'מוצאי שבת': 'Motzaei Shabbat',
  'עלינו': 'Aleinu', 'מה טובו ואדון עולם': 'Mah Tovu & Adon Olam', 'טלית ותפילין': 'Tallit & tefillin', 'וידוי ותחנון': 'Vidui & Tachanun',
  'וידוי וקדיש': 'Vidui & Kaddish', 'קדיש ועלינו': 'Kaddish & Aleinu', 'קדיש': 'Kaddish', 'אשרי': 'Ashrei',
  'קפיצה': 'Jump', 'קפיצה אל': 'Jump to', 'סגור': 'Close', 'תם ונשלם': 'End', 'טוען…': 'Loading…',
  // menus
  'בחר פרק': 'Choose a chapter', 'לפי ימי השבוע': 'By day of the week', 'פרשת השבוע': 'This week\'s parasha',
  'הקריאה של היום': 'Today\'s reading', 'כל הפרשות': 'All parashiyot', 'תורה': 'Torah', 'נביאים': 'Prophets', 'כתובים': 'Writings',
  'רגיל': 'Regular', 'שניים מקרא ואחד תרגום': 'Shnayim Mikra', 'טעמים מול ספר תורה': 'Trope vs. Torah scroll',
  'להציג טעמי המקרא': 'Show cantillation', 'הפטרה': 'Haftarah', 'ברכות לפני הקריאה': 'Blessings before', 'המגילה': 'The Megillah',
  'אחרי הקריאה': 'After the reading', 'פורים': 'Purim', 'איכה': 'Eicha', 'רות': 'Ruth', 'שיר השירים': 'Song of Songs', 'קהלת': 'Kohelet',
  'תשעה באב': 'Tisha B\'Av', 'שבועות': 'Shavuot', 'פסח': 'Pesach', 'סוכות': 'Sukkot', 'לימוד יומי': 'Daily learning',
  'הלימוד של היום': 'Today\'s learning', 'משנה ברורה יומי (דרשו)': 'Mishnah Berurah (Dirshu)', 'דף יומי': 'Daf Yomi',
  'עמוד יומי (דרשו)': 'Amud Yomi (Dirshu)', 'משנה יומית': 'Mishnah Yomit', 'רמב״ם – פרק ליום': 'Rambam – 1 chapter',
  'רמב״ם – 3 פרקים': 'Rambam – 3 chapters', 'ערוך השולחן': 'Aruch HaShulchan', 'חפץ חיים': 'Chofetz Chaim', 'שמירת הלשון': 'Shemirat HaLashon',
  'נ״ך יומי': 'Nach Yomi', 'תניא יומי': 'Tanya Yomi', 'משנה ברורה': 'Mishnah Berurah',
  // zmanim
  'עלות השחר': 'Dawn', 'משיכיר': 'Misheyakir', 'הנץ החמה': 'Sunrise', 'סוף זמן ק״ש (מג״א)': 'Latest Shema (MGA)',
  'סוף זמן ק״ש (גר״א)': 'Latest Shema (GRA)', 'סוף זמן תפילה (גר״א)': 'Latest Shacharit (GRA)', 'חצות היום': 'Midday',
  'מנחה גדולה': 'Mincha Gedolah', 'מנחה קטנה': 'Mincha Ketanah', 'פלג המנחה': 'Plag HaMincha', 'שקיעה': 'Sunset', 'צאת הכוכבים': 'Nightfall',
  // settings
  'שפה': 'Language', 'נוסח': 'Nusach', 'ספרד': 'Sefard', 'אשכנז': 'Ashkenaz', 'עדות המזרח': 'Edot HaMizrach', 'עיר': 'City',
  'קובע גם מתי מופיעות סליחות': 'Also sets when Selichot appear', 'לזמני היום, לתחילת היום העברי ולפורים': 'For zmanim, the start of the Hebrew day and Purim',
  'לפי העיר': 'By city', 'י״ד אדר': '14 Adar', 'ט״ו אדר (ירושלים)': '15 Adar (Jerusalem)', 'שניהם': 'Both',
  'שמות לרפואה': 'Names for healing', 'שם אחד בכל שורה, למשל: רות בת מרים. יופיעו באדום בברכת רפאנו.': 'One name per line, in Hebrew. They appear in red in the Refaeinu blessing.',
  'מצנזר שמות ה׳': 'Censor the Divine Name', 'מצב לילה': 'Night mode', 'טעמי המקרא בקריאת התורה': 'Cantillation in Torah reading',
  'הצג הוראות והלכות קטנות': 'Show instructions', 'תרגום לאנגלית מתחת לטקסט': 'English translation under the text', 'גודל כתב': 'Text size',
  'גרסה ראשונה · הטקסטים מספריא (Sefaria), הלוח מ-Hebcal': 'Texts from Sefaria · Calendar from Hebcal',
  'חיפוש: תהילים, ברכת המזון, הפטרה…': 'Search…', 'חיפוש בכל הספר: ציצית, ברכות…': 'Search the book (Hebrew)…',
  'מימין: עם ניקוד וטעמים. משמאל: בכתב סת״ם, כמו בספר התורה.': 'Right: with vowels and trope. Left: STaM script, as in the Torah scroll.',
  'את מסלולי הלימוד בוחרים בהגדרות. כל לימוד נפתח עם הטקסט המלא.': 'Choose learning programs in Settings. Each opens with the full text.',
  'הזמנים מחושבים לפי העיר שנבחרה בהגדרות, כולל מעבר שעון חורף וקיץ. מומלץ לא לסמוך על הדקה האחרונה.': 'Times are calculated for the city in Settings, including daylight saving time. Do not rely on the last minute.',
  'היום לא אומרים סליחות. הסליחות יופיעו לבד במסך הבית בימים שאומרים: ממוצאי השבת שלפני ראש השנה ועד ערב יום כיפור.': 'No Selichot today. They appear on the home screen on the days they are said.',
  'אין לימוד היום.': 'No learning today.', 'הטקסט של הלימוד הזה עדיין לא זמין באפליקציה.': 'This text is not available in the app yet.',
  'שולחן ערוך': 'Shulchan Arukh', 'אחינו': 'Acheinu', 'ראשון · כהן': '1st · Kohen', 'שני · לוי': '2nd · Levi', 'שלישי · ישראל': '3rd · Yisrael',
  'רביעי': '4th', 'חמישי': '5th', 'שישי': '6th', 'שביעי': '7th', 'מפטיר': 'Maftir', 'כהן': 'Kohen', 'לוי': 'Levi', 'ישראל': 'Yisrael',
};
const DOW_EN = { 'ראשון': 'Sunday', 'שני': 'Monday', 'שלישי': 'Tuesday', 'רביעי': 'Wednesday', 'חמישי': 'Thursday', 'שישי': 'Friday', 'שבת': 'Shabbat' };
const CITY_EN = {
  'ירושלים': 'Jerusalem', 'בני ברק': 'Bnei Brak', 'תל אביב': 'Tel Aviv', 'חיפה': 'Haifa', 'באר שבע': 'Beer Sheva', 'פתח תקווה': 'Petah Tikva',
  'נתניה': 'Netanya', 'אשדוד': 'Ashdod', 'ראשון לציון': 'Rishon LeZion', 'רחובות': 'Rehovot', 'מודיעין': 'Modiin', 'מודיעין עילית': 'Modiin Illit',
  'ביתר עילית': 'Beitar Illit', 'בית שמש': 'Beit Shemesh', 'אלעד': 'Elad', 'הרצליה': 'Herzliya', 'חדרה': 'Hadera', 'אשקלון': 'Ashkelon',
  'קריית גת': 'Kiryat Gat', 'עפולה': 'Afula', 'טבריה': 'Tiberias', 'צפת': 'Safed', 'נהריה': 'Nahariya', 'אילת': 'Eilat',
};
const VAL = { 'א': 1, 'ב': 2, 'ג': 3, 'ד': 4, 'ה': 5, 'ו': 6, 'ז': 7, 'ח': 8, 'ט': 9, 'י': 10, 'כ': 20, 'ך': 20, 'ל': 30, 'מ': 40, 'ם': 40, 'נ': 50, 'ן': 50, 'ס': 60, 'ע': 70, 'פ': 80, 'ף': 80, 'צ': 90, 'ץ': 90, 'ק': 100, 'ר': 200, 'ש': 300, 'ת': 400 };
export const heb2num = (s) => [...s].reduce((a, c) => a + (VAL[c] || 0), 0);
const NUM = '([א-ת׳״"\']+)';
const PATTERNS = [
  [new RegExp('^פרק ' + NUM + '$'), (m) => 'Chapter ' + heb2num(m[1])],
  [new RegExp('^סימן ' + NUM + '$'), (m) => 'Siman ' + heb2num(m[1])],
  [new RegExp('^סעיף ' + NUM + '$'), (m) => 'Se\'if ' + heb2num(m[1])],
  [new RegExp('^תהילים ' + NUM + '$'), (m) => 'Tehillim ' + heb2num(m[1])],
  [new RegExp('^שולחן ערוך · סעיף ' + NUM + '$'), (m) => 'Shulchan Arukh · Se\'if ' + heb2num(m[1])],
  [new RegExp('^→ פרק ' + NUM + '$'), (m) => '← Chapter ' + heb2num(m[1])],
  [new RegExp('^פרק ' + NUM + ' ←$'), (m) => 'Chapter ' + heb2num(m[1]) + ' →'],
  [new RegExp('^→ סימן ' + NUM + '$'), (m) => '← Siman ' + heb2num(m[1])],
  [new RegExp('^סימן ' + NUM + ' ←$'), (m) => 'Siman ' + heb2num(m[1]) + ' →'],
  [/^יום (\S+) · (.+?)( · אור ל)?$/, (m) => (DOW_EN[m[1]] || m[1]) + ' · ' + (CITY_EN[m[2]] || m[2]) + (m[3] ? ' · evening' : '')],
  [/^הלילה: נר (.+)$/, (m) => 'Tonight: candle ' + heb2num(m[1])],
  [/^הלילה (\d+) לעומר$/, (m) => 'Tonight: day ' + m[1] + ' of the Omer'],
  [/^היום: (.+)$/, (m) => 'Today: ' + m[1]],
  [/^היום (.+) – התוספות מסומנות באדום$/, (m) => m[1].split(' · ').map((x) => D[x] || x).join(' · ') + ' – additions in red'],
  [/^(.+) · (.+)$/, (m) => (D[m[1]] || CITY_EN[m[1]]) ? (D[m[1]] || CITY_EN[m[1]]) + ' · ' + (D[m[2]] || m[2]) : null],
  [/^קיצור שו״ע · סימן (.+)$/, (m) => 'Kitzur · Siman ' + heb2num(m[1])],
  [/^פרשת (.+)$/, (m) => 'Parashat ' + m[1]],
  [/^הקריאה: (.+)$/, (m) => 'Reading: ' + m[1]],
];
Object.assign(D, UI2, UI);
PATTERNS.unshift(...UI_PATTERNS, ...UI2_PATTERNS);
// one text, translated the same way as the page (for messages and reminders)
export function tr(t) {
  const s = String(t || '').trim();
  if (!s) return t;
  let r = D[s] || CITY_EN[s];
  if (!r) for (const [re, fn] of PATTERNS) { const m = s.match(re); if (m) { r = fn(m); if (r) break; } }
  return r || t;
}
const SKIP = '.tx,.en,.note,.lbl,.mbc,.sa,.taam,.stam,.krow span,.pname,.num,textarea';

export function translateNode(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes) {
    const p = n.parentElement;
    if (!p || p.closest(SKIP)) continue;
    const raw = n.nodeValue;
    const t = raw.trim();
    if (!t || !/[א-ת]/.test(t)) continue;
    let r = D[t] || CITY_EN[t];
    if (!r) for (const [re, fn] of PATTERNS) { const m = t.match(re); if (m) { r = fn(m); if (r) break; } }
    if (r) n.nodeValue = raw.replace(t, r);
  }
  root.querySelectorAll('[placeholder]').forEach((el) => { const v = D[el.getAttribute('placeholder')]; if (v) el.setAttribute('placeholder', v); });
  root.querySelectorAll('[aria-label]').forEach((el) => { const v = D[el.getAttribute('aria-label')]; if (v) el.setAttribute('aria-label', v); });
  root.querySelectorAll('option').forEach((o) => { const v = D[o.textContent] || CITY_EN[o.textContent]; if (v) o.textContent = v; });
}

export function startTranslating(isEnglish) {
  let busy = false;
  const run = () => { if (!isEnglish() || busy) return; busy = true; try { translateNode(document.body); } finally { busy = false; } };
  new MutationObserver(run).observe(document.body, { childList: true, subtree: true, characterData: false });
  run();
}
