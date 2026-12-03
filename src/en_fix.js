// English for passages that have no translation in the Sefaria siddur data.
// Keyed by "<nusach>|<path joined by >>", one entry per segment of that passage (null keeps what is there).
const B = 'Blessed are You, Lord our God, King of the universe, ';

export const EN_FIX = {
  'sefard|Blessings>Lightning & Thunder': [
    '<b>Blessings over lightning and thunder</b>',
    'On seeing lightning, say:',
    B + 'who makes the work of creation.',
    'On hearing thunder, say:',
    B + 'whose strength and might fill the world.',
  ],
  'sefard|Blessings>Seeing Ocean': [
    '<b>The great sea</b>',
    'One who sees the great sea says:',
    B + 'who made the great sea.',
  ],
  'sefard|Blessings>Blossoming Fruit Tree': [
    '<b>Blessing over the blossoming trees</b>',
    'One who sees fruit trees (at least two) in blossom in the month of Nissan says, once a year:',
    B + 'who has left nothing lacking in His world, and created in it good creatures and good trees for people to enjoy.',
  ],
  'sefard|Blessings>Various Blessings of Praise': [
    '<b>Various blessings</b>',
    'One who sees a great Torah scholar says:',
    B + 'who has given a share of His wisdom to those who fear Him.',
    'One who sees a great scholar of the nations of the world says:',
    B + 'who has given of His wisdom to flesh and blood.',
    'One who sees a Jewish king says:',
    B + 'who has given a share of His glory to those who fear Him.',
    'One who sees a king of the nations of the world says:',
    B + 'who has given of His glory to flesh and blood.',
    'One who sees synagogues in ruins says "the true Judge"; on seeing them rebuilt, say:',
    B + 'who establishes the border of the widow.',
    'One who sees a place where miracles were done for Israel, such as the crossing of the Jordan or the walls of Jericho, says:',
    B + 'who performed miracles for our fathers in this place.',
    'One who sees a place where a miracle was done for him, his teacher, his fathers, or our fathers in general, says:',
    B + 'who performed a miracle for me (for my teacher, for my fathers, for our fathers) in this place.',
    'On seeing an unusually formed person or creature, say:',
    B + 'who makes the creatures different.',
    'One who sees a dear friend after thirty days says Shehecheyanu; after twelve months, say:',
    B + 'who revives the dead.',
    'One who sees beautiful trees and beautiful creatures says:',
    B + 'that such is in His world.',
    'One who has not seen Jewish graves for thirty days says on seeing them:',
    B + 'who formed you in judgment, fed and sustained you in judgment, brought death upon you in judgment, knows the number of all of you in judgment, and will in the future bring you back and restore you to life in judgment. Blessed are You, Lord, who revives the dead.',
    'When heavy rain first falls in the Land of Israel, or abroad after a drought that caused distress, say:',
    'We thank You, Lord our God, for every single drop You have brought down for us. Were our mouths as full of song as the sea, our tongues of joy as the roar of its waves, our lips of praise as the expanse of the sky, our eyes shining like the sun and the moon, our hands spread out like the eagles of the sky and our feet as swift as deer, we could still not thank You enough, Lord our God and God of our fathers, or bless Your name, our King, for even one of the thousands upon thousands and myriads upon myriads of favors, miracles and wonders You have done for our fathers and for us. You redeemed us from Egypt, Lord our God, and freed us from the house of slavery. In famine You fed us and in plenty You sustained us. You saved us from the sword, delivered us from plague, and spared us from many grave illnesses. Until now Your compassion has helped us and Your kindness has not left us, Lord our God; do not abandon us, Lord our God, forever. Therefore the limbs You formed in us, the spirit and soul You breathed into us, and the tongue You placed in our mouth, they shall thank, bless, praise, glorify, sing to, exalt, revere, sanctify and proclaim the kingship of Your name, our King. Blessed are You, Lord, God of abundant thanksgiving.',
    'In the Land of Israel, when the rains come in their proper time, say it without God\'s name and kingship (see Mishnah Berurah 221:1).',
    'On redeeming a firstborn donkey, say:',
    B + 'who has sanctified us with His commandments and commanded us concerning the redemption of a firstborn donkey.',
  ],
  'sefard|Blessings>Fragrant Spices': ['<b>Fragrant spices</b>', 'Over the scent of spices, say:', B + 'who creates various kinds of spices.'],
  'sefard|Blessings>Fragrant Herbs': ['<b>Fragrant herbs</b>', 'Over the pleasant scent of herbs, say:', B + 'who creates fragrant herbs.'],
  'sefard|Blessings>Fragrant Shrubs': ['<b>Fragrant trees</b>', 'Over the pleasant scent of trees and shrubs, say:', B + 'who creates fragrant trees.'],
  'sefard|Blessings>Fragrant Fruit': ['<b>Fragrant fruit</b>', 'Over the pleasant scent of fruit, say:', B + 'who gives a pleasant scent to fruits.'],
  'sefard|Blessings>Fragrant Oils': ['<b>Balsam oil</b>', 'Over balsam oil, say:', B + 'who creates fragrant oil.'],
  'sefard|Blessings>Shehecheyanu': [
    '<b>Shehecheyanu</b>',
    'One who wears a new garment, or eats a new fruit that grows in its season and is renewed from year to year, says:',
    B + 'who has given us life, sustained us, and brought us to this time.',
  ],
  'ashkenaz|Berachot>Birkat Hanehenin>Blessings on Sights Sounds and Smells': [
    '<b>Blessings over scents:</b>', null,
    B + 'who creates various kinds of spices.', null,
    '<b>Blessings on sights:</b>', null,
    B + 'who makes the work of creation.', null,
    B + 'who made the great sea.', null,
    B + 'who remembers the covenant, is faithful to His covenant, and keeps His word.', null,
    '<b>Blessings on hearing:</b>', null,
    B + 'whose strength and might fill the world.', null,
    B + 'who is good and does good.', null,
    B + 'the true Judge.', null,
    'Blessing over a rainbow: one who sees a rainbow should say this blessing, and must not gaze at it:', null,
    B + 'who remembers the covenant, is faithful to His covenant, and keeps His word.', null,
    '<b>Over lightning and thunder:</b>', null,
    'On seeing lightning, say:', null,
    'Blessed… who makes the work of creation.', null,
    'On hearing thunder, say:', null,
    'Blessed… whose strength and might fill the world.',
  ],
  'edot|Assorted Blessings and Prayers>Rainbow': [
    '<b>Blessing over a rainbow</b>',
    'One who sees a rainbow should bless, and must not gaze at it except for a brief look for the sake of the blessing.',
    B + 'who remembers the covenant, is faithful to His covenant, and keeps His word.',
  ],
};

// Use the fix where the Sefaria English is missing (empty, or only Hebrew).
const HEB = /[א-ת]/;
const hasEnglish = (x) => !!x && /[A-Za-z]{3}/.test(x.replace(/<[^>]+>/g, '')) && !HEB.test(x.replace(/<[^>]+>/g, ''));
export function fixEnglish(key, path, he, en) {
  const fix = EN_FIX[key + '|' + path.join('>')];
  if (!fix) return en && en.length === he.length ? en : null;
  return he.map((_, i) => (en && hasEnglish(en[i]) ? en[i] : fix[i] || ''));
}
