// English for passages that have no translation lined up in their own nusach's data.
// Three sources, tried in order: a few passages translated here, the same passage's English in another
// nusach (matched by its opening words), and the JPS 1917 Psalms for passages made of psalm verses (Hallel,
// Song of the Day, Pesukei DeZimra in Edot HaMizrach).

// letters only; maqaf splits words; vav and yod dropped so full and defective spellings match
const norm = (s) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/(^|[^\u05D0-\u05EA])ה['׳]/g, '$1יהוה').replace(/&[a-z]+;/g, ' ').replace(/־/g, ' ').replace(/[֑-ׇ]/g, '')
  .replace(/[^א-ת ]+/g, ' ').replace(/[וי]/g, '').replace(/\s+/g, ' ').replace(/(^| )הלל ה(?= |$)/g, '$1הללה').trim();
const head = (s, n) => norm(s).split(' ').slice(0, n).join(' ');
const plainEn = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

// opening words (no vowels) → English
const OWN = [
  ['ברוך אתה יהוה אלהינו מלך העולם אשר קדשנו במצותיו וצונו לגמור את ההלל', 'Blessed are You, LORD our God, King of the universe, who has made us holy with His commandments and commanded us to complete the Hallel.'],
  ['ברוך אתה יהוה אלהינו מלך העולם אשר קדשנו במצותיו וצונו לקרא את ההלל', 'Blessed are You, LORD our God, King of the universe, who has made us holy with His commandments and commanded us to recite the Hallel.'],
  ['ברוך אתה יהוה אלהינו מלך העולם אשר קדשנו במצותיו וצונו לקרוא את ההלל', 'Blessed are You, LORD our God, King of the universe, who has made us holy with His commandments and commanded us to recite the Hallel.'],
  ['ברוך אתה יהוה אלהינו מלך העולם אשר קדשנו במצותיו וצונו לגמר את ההלל', 'Blessed are You, LORD our God, King of the universe, who has made us holy with His commandments and commanded us to complete the Hallel.'],
  ['יהללוך יהוה אלהינו כל מעשיך', 'All Your works shall praise You, LORD our God, and Your devoted ones, the righteous who do Your will, and all Your people the House of Israel, with joyful song will thank, bless, praise, glorify, exalt, revere, sanctify and crown Your name, our King. For it is good to thank You and fitting to sing to Your name, for from eternity to eternity You are God. Blessed are You, LORD, the King who is extolled with praises.'],
  ['כי שם יהוה אקרא הבו גדל לאלהינו', 'For I will proclaim the name of the LORD; ascribe greatness to our God.'],
  ['כתר יתנו לך יהוה אלהינו', 'A crown is given to You, LORD our God, by the angels, the multitudes on high, together with Your people Israel gathered below. All of them as one thrice repeat "Holy" to You, as was said by Your prophet: "And one called to another and said: Holy, holy, holy is the LORD of hosts; the whole earth is full of His glory." His glory fills the world; His ministering angels ask one another, "Where is the place of His glory?" Those facing them say "Blessed": "Blessed is the glory of the LORD from His place." From His place may He turn in compassion to His people who proclaim the oneness of His name evening and morning, every day, always, twice each day saying with love "Hear": "Hear, O Israel: the LORD is our God, the LORD is One." He is our God, He is our Father, He is our King, He is our Savior, and in His compassion He will let us hear a second time before all the living, "to be your God: I am the LORD your God." And in Your holy words it is written: "The LORD shall reign for ever, your God, O Zion, for all generations. Halleluyah."'],
  ['ראשי חדשים לעמך נתת', 'You gave New Moons to Your people, a time of atonement for all their generations, when they would offer before You favored sacrifices, and goats as sin-offerings to atone for them. It would be a remembrance for them all and a deliverance for their souls from the hand of the enemy. May You set up a new altar in Zion, and we will offer on it the burnt-offering of the New Moon and prepare goats with favor. May we all rejoice in the service of the Holy Temple and in the songs of David Your servant, heard in Your city and sung before Your altar. Bring them an everlasting love, and remember the covenant of the fathers for the children. Bring us to Zion Your city with song, and to Jerusalem Your Temple with everlasting joy, and there we will prepare before You our obligatory offerings: the daily offerings in their order and the additional offerings as their law requires. The additional offering of this New Moon day we will prepare and offer before You with love, as Your will commands, as You wrote for us in Your Torah through Moses Your servant, from the mouth of Your glory, as it is said:'],
  ['ובראשי חדשיכם תקריבו', 'And on your New Moons you shall offer a burnt-offering to the LORD: two young bulls, one ram, and seven yearling lambs without blemish.'],
  ['ומנחתם ונסכיהם כמדבר', 'And their meal-offerings and drink-offerings as prescribed: three tenths of an ephah for each bull, two tenths for the ram and one tenth for each lamb, wine for its libation, a goat for atonement, and the two daily offerings as their law requires.'],
  ['אלהינו ואלהי אבותינו חדש עלינו את החדש הזה', 'Our God and God of our fathers, renew this month for us for good and for blessing, for joy and gladness, for salvation and comfort, for livelihood and sustenance, for life and peace, for pardon of sin and forgiveness of iniquity (in a leap year: and atonement of transgression). For You have chosen Your people Israel from all the nations, and set for them the laws of the New Moons. Blessed are You, LORD, who sanctifies Israel and the New Moons.'],
  ['אלהינו ואלהי אבותינו ברכנו בברכה המשלשת', 'Our God and God of our fathers, bless us with the threefold blessing written in the Torah by the hand of Moses Your servant, spoken by Aaron and his sons, the priests, Your holy people, as it is said:'],
  ['ברוך אתה יהוה אלהינו מלך העולם אשר קדשנו בקדשתו של אהרן', 'Blessed are You, LORD our God, King of the universe, who has made us holy with the holiness of Aaron and commanded us to bless His people Israel with love.'],
  ['יברכך יהוה וישמרך', 'May the LORD bless you and keep you. (Amen)'],
  ['יאר יהוה פניו אליך ויחנך', 'May the LORD make His face shine upon you and be gracious to you. (Amen)'],
  ['ישא יהוה פניו אליך וישם לך שלום', 'May the LORD lift up His face toward you and give you peace. (Amen)'],
];

let IDX = null;
let PS = null;

function pairUp(h, e, add) {
  if (typeof h === 'string' && typeof e === 'string') { add(h, e); return; }
  if (Array.isArray(h) && Array.isArray(e)) {
    if (h.length === e.length && h.every((x) => typeof x === 'string')) { h.forEach((x, i) => add(x, e[i])); return; }
    if (h.length === e.length) { h.forEach((x, i) => pairUp(x, e[i], add)); return; }
    const fh = flat(h), fe = flat(e);
    if (fh.length === fe.length) fh.forEach((x, i) => add(x, fe[i]));
    return;
  }
  if (h && e && typeof h === 'object' && typeof e === 'object') {
    for (const k of Object.keys(h)) if (k in e) pairUp(h[k], e[k], add);
  }
}
function flat(n) { return typeof n === 'string' ? [n] : Array.isArray(n) ? n.flatMap(flat) : n && typeof n === 'object' ? Object.values(n).flatMap(flat) : []; }

// builds the lookup once per session; load(key) returns the data file's object
export async function prepareEnglish(load) {
  if (IDX) return;
  const idx = new Map();
  const add = (he, en) => {
    const t = plainEn(en);
    if (!t) return;
    const w = norm(he).split(' ');
    if (w.length < 3) return;
    for (const n of [7, 5, 4]) { const k = w.slice(0, n).join(' '); if (!idx.has(k)) idx.set(k, t); }
  };
  for (const [h, e] of OWN) { const k = norm(h).split(' '); idx.set(k.slice(0, 7).join(' '), e); idx.set(k.slice(0, 5).join(' '), e); }
  for (const n of ['sefard', 'ashkenaz', 'edot']) {
    try {
      const [h, e] = await Promise.all([load(n), load('en_' + n)]);
      pairUp(h, e, add);
    } catch (err) { /* that nusach is not available */ }
  }
  IDX = idx;
  try {
    const [h, e] = await Promise.all([load('tanakh_Psalms'), load('en_tanakh_Psalms')]);
    const m = new Map();
    h.forEach((ch, c) => ch.forEach((v, i) => {
      const w = norm(v).split(' ');
      if (w.length < 3) return;
      const en = plainEn((e[c] || [])[i]);
      if (!en) return;
      for (const n of [5, 4]) { const k = w.slice(0, n).join(' '); if (!m.has(k)) m.set(k, en); }
    }));
    PS = m;
  } catch (err) { PS = new Map(); }
}

// more pairs [hebrew opening, english] (the Selichot translations), loaded only when needed
let PAIRS_ADDED = false;
export function addPairs(pairs) {
  if (!IDX || PAIRS_ADDED || !Array.isArray(pairs)) return;
  for (const [h, e] of pairs) {
    const w = norm(h).split(' ');
    if (w.length < 3 || !e) continue;
    for (const n of [7, 5, 4]) { const k = w.slice(0, n).join(' '); if (!IDX.has(k)) IDX.set(k, e); }
  }
  PAIRS_ADDED = true;
}

// English for one Hebrew passage, or '' when none is known
const OWN_N = OWN.map(([h, e]) => [norm(h), e]);
export function englishFor(he) {
  if (!IDX) return '';
  const nh = norm(he);
  for (const [h, e] of OWN_N) if (nh.startsWith(h)) return e;
  const w = nh.split(' ');
  if (w.length < 3) return '';
  for (const n of [7, 5, 4]) { if (w.length < n && n > 4) continue; const t = IDX.get(w.slice(0, n).join(' ')); if (t) return t; }
  if (!PS || !PS.size) return '';
  // a passage of psalm verses: match each verse by its opening words
  const parts = String(he).replace(/<[^>]+>/g, ' ').split(/[:׃]/).map(norm).filter((x) => x.split(' ').length >= 3);
  if (!parts.length) return '';
  const got = [];
  for (const p of parts) {
    const pw = p.split(' ');
    const t = PS.get(pw.slice(0, 5).join(' ')) || PS.get(pw.slice(0, 4).join(' '));
    if (t) got.push(t);
  }
  return got.length && got.length >= parts.length / 2 ? got.join(' ') : '';
}
