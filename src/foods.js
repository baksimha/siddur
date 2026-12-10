// What blessing goes on a food: name | first blessing | last blessing | note.
// First: ham = HaMotzi, mez = Mezonot, gef = HaGefen, etz = HaEtz, ad = HaAdama, sh = Shehakol.
// Last: bm = Birkat HaMazon, mm = Al HaMichya, ag = Al HaGefen, ae = Al HaEtz, np = Borei Nefashot.
// The common rulings; where opinions differ the note says so.
export const RISHONA = { ham: 'הַמּוֹצִיא לֶחֶם מִן הָאָרֶץ', mez: 'בּוֹרֵא מִינֵי מְזוֹנוֹת', gef: 'בּוֹרֵא פְּרִי הַגָּפֶן', etz: 'בּוֹרֵא פְּרִי הָעֵץ', ad: 'בּוֹרֵא פְּרִי הָאֲדָמָה', sh: 'שֶׁהַכֹּל נִהְיָה בִּדְבָרוֹ' };
export const RISHONA_SHORT = { ham: 'המוציא', mez: 'מזונות', gef: 'הגפן', etz: 'העץ', ad: 'האדמה', sh: 'שהכל' };
export const ACHRONA = { bm: ['ברכת המזון', '#s-birkat'], mm: ['על המחיה (מעין שלוש)', '#s-meein'], ag: ['על הגפן (מעין שלוש)', '#s-meein'], ae: ['על העץ (מעין שלוש)', '#s-meein'], np: ['בורא נפשות', '#s-nefashot'] };
export const FOOD_CATS = { bread: 'לחם ומאפים', grain: 'דגנים', fruit: 'פירות', veg: 'ירקות וקטניות', snack: 'חטיפים ומתוקים', drink: 'משקאות', other: 'חלבי, בשר ועוד' };
const L = (cat, rows) => rows.trim().split('\n').map((r) => { const [n, f, a, note] = r.split('|').map((x) => x.trim()); return { n, f, a, note: note || '', cat }; });
export const FOODS = [
  ...L('bread', `
לחם|ham|bm
פיתה|ham|bm
חלה|ham|bm
לחמניה|ham|bm
בגט|ham|bm
טוסט|ham|bm
מצה|ham|bm|ספרדים מברכים מזונות ועל המחיה על מצה כל השנה (חוץ מפסח), אלא אם קובעים עליה סעודה
לאפה|ham|bm
עוגה|mez|mm|אם קובעים סעודה על מאפה מזונות – המוציא וברכת המזון
עוגיות|mez|mm
קרקרים|mez|mm
בורקס|mez|mm
פיצה|mez|mm|אם אוכלים כמות של סעודה (כמו שלוש-ארבע משולשים) – המוציא וברכת המזון
רוגלך|mez|mm
קרואסון|mez|mm
וופל|mez|mm
מאפינס|mez|mm
פנקייק|mez|mm
`),
  ...L('grain', `
פסטה|mez|mm
ספגטי|mez|mm
קוסקוס|mez|mm
פתיתים|mez|mm
אטריות|mez|mm
דייסת שיבולת שועל|mez|mm
גרנולה|mez|mm|כשרוב הגרנולה שיבולת שועל
אורז|mez|np
קינואה|ad|np
כוסמת|ad|np
תירס|ad|np
קורנפלקס|ad|np|יש מברכים שהכל
פופקורן|ad|np
`),
  ...L('fruit', `
ענבים|etz|ae
תאנה|etz|ae
רימון|etz|ae
זיתים|etz|ae
תמרים|etz|ae
צימוקים|etz|ae
תאנים מיובשות|etz|ae
תפוח|etz|np
אגס|etz|np
אפרסק|etz|np
נקטרינה|etz|np
שזיף|etz|np
משמש|etz|np
דובדבן|etz|np
תפוז|etz|np
קלמנטינה|etz|np
אשכולית|etz|np
פומלה|etz|np
מנגו|etz|np
אבוקדו|etz|np
קיווי|etz|np
אפרסמון|etz|np
ליצ׳י|etz|np
גויאבה|etz|np
חבוש|etz|np
אוכמניות|etz|np
פטל|etz|np|יש אומרים האדמה
שקדים|etz|np
אגוזי מלך|etz|np
פקאן|etz|np
פיסטוקים|etz|np
קשיו|etz|np
אגוזי לוז|etz|np
ערמונים|etz|np
קוקוס|etz|np
פירות יבשים (שאינם משבעת המינים)|etz|np
בננה|ad|np
תות שדה|ad|np
אבטיח|ad|np
מלון|ad|np
אננס|ad|np
פפאיה|ad|np
`),
  ...L('veg', `
עגבניה|ad|np
מלפפון|ad|np
גזר|ad|np
פלפל|ad|np
חסה|ad|np
כרוב|ad|np
בצל|ad|np
תפוח אדמה|ad|np
בטטה|ad|np
קישוא|ad|np
חציל|ad|np
סלק|ad|np
צנון|ad|np
אפונה|ad|np
שעועית ירוקה|ad|np
אדממה|ad|np
גרגירי חומוס|ad|np
בוטנים|ad|np
גרעיני חמניה|ad|np
גרעינים לבנים|ad|np
סלט ירקות|ad|np|כשהירקות ניכרים
פטריות|sh|np
`),
  ...L('snack', `
במבה|ad|np|יש מברכים שהכל
ביסלי|mez|mm
צ׳יפס|ad|np
תפוצ׳יפס|ad|np
בייגלה|mez|mm
שוקולד|sh|np
סוכריות|sh|np
מסטיק|sh|-|אין ברכה אחרונה
גלידה|sh|np
ארטיק|sh|np
חלבה|sh|np
דבש|sh|np
ריבה|sh|np|כשהפרי ניכר בריבה – כברכת הפרי
מרשמלו|sh|np
`),
  ...L('drink', `
יין|gef|ag
מיץ ענבים|gef|ag
מים|sh|np|על מים לצמא בלבד; ברכה אחרונה רק על רביעית
מיץ תפוזים|sh|np
מיץ תפוחים|sh|np
מיץ גזר|sh|np
קפה|sh|np|על קפה חם בדרך כלל אין ברכה אחרונה, כי לא שותים רביעית בבת אחת
תה|sh|np|כמו קפה
שוקו|sh|np
שתייה קלה|sh|np
סודה|sh|np
בירה|sh|np
וודקה ומשקאות חריפים|sh|np
`),
  ...L('other', `
חלב|sh|np
יוגורט|sh|np
גבינה|sh|np
ביצה|sh|np
בשר|sh|np
עוף|sh|np
דג|sh|np
שניצל|sh|np|את הציפוי לא מברכים בנפרד
טונה|sh|np
טופו|sh|np
`),
];
