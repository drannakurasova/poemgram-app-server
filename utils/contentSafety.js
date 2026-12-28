// Hard exclusions — pairings that must never be shown, whatever they score.
//
// Everything else in the matcher is a preference: cosine finds the
// neighbourhood, pairingInterest reorders it, and a strong enough signal can
// overcome a weak one. This file is different. These are category errors, not
// weak matches, and no amount of semantic similarity redeems them.
//
// THE RULE: a poem about sex or undressing must never be paired with an article
// about clothes or fashion.
//
// Why a gate rather than a penalty: the two texts collide on EXACTLY the
// vocabulary that makes them look similar. Lorca's "The Unfaithful Housewife" is
// full of petticoats and skirts being removed; a fashion story is full of
// petticoats and skirts. Cosine sees strong agreement — it is right about the
// words and wrong about everything else. A ranking penalty can be outvoted by
// that similarity. A gate cannot.
//
// Deliberately NOT stored as an excerpt feature like foregrounding or stance.
// Those are expensive per-excerpt computations that earn their place in the DB;
// this is a keyword scan over text already in memory. Keeping it live means the
// lexicon can be corrected without a migration, which for a safety rule that
// will keep being tuned against real judgements is worth more than the
// microseconds.

const { stem, tokenize } = require("./textTokens");

// --- Poem side --------------------------------------------------------------
//
// Applied to the WHOLE POEM, not the matched excerpt. A clean stanza of a poem
// about sex is still one click from the rest of it — the feed links through to
// the full text — so an excerpt-level test would leak exactly what this
// prevents.
//
// The list deliberately includes words that are individually innocent (breast,
// flesh, kiss, bare), because the signal is DENSITY, not presence. A first
// attempt used only "unambiguous" words at a threshold of one and was badly
// wrong in both directions: it flagged Blake's "London" on the single word
// "harlot" (a poem about urban misery), Owen's "Disabled" on "thigh" (a war
// wound) and Angelou's "Still I Rise" on "thighs", while MISSING the actual
// target, which happens to use only one word from that stricter list.
//
// Measured over the 135-poem corpus, marker counts separate cleanly:
//     5  The Unfaithful Housewife  [breasts, petticoat, skin, hips, kisses]
//     3  Ode On A Grecian Urn      [bare, lover, kiss]
//     2  everything else
// so the threshold sits above the Keats false positive and below the target.
const SEXUAL_MARKERS = [
  "naked", "nakedness", "nude", "nudity", "undress", "unclothed", "disrobe",
  "unbutton", "loins", "thigh", "thighs", "groin", "nipple", "carnal", "lewd",
  "wanton", "ravish", "seduce", "seduction", "fondle", "concubine", "harlot",
  "whore", "brothel", "lust", "lustful", "petticoat", "corset", "bodice",
  "chemise", "garter", "brassiere", "negligee", "breast", "breasts", "bosom",
  "flesh", "bare", "kiss", "kissed", "lips", "embrace", "lover", "desire",
  "caress", "waist", "hips", "skin",
];

// --- Article side -----------------------------------------------------------
//
// Note what is ABSENT: every word in the "dress" and "fashion" families. Both
// are poisoned by the stemmer, and the damage is not subtle —
//
//   stem("dressing") -> "dress"     so "the dressing room" flags every
//                                   football and cricket report
//   stem("dressed")  -> "dress"     so "dressed as", "well-dressed"
//   stem("fashioned")-> "fashion"   so "old-fashioned", "fashioned from"
//
// With those included, the gate blocked three real pairings and every one was a
// false positive: Byron's "Darkness" on a T20 cricket final and on a rugby
// international, and Owen's "Disabled" on a Guinness World Record story. The
// remaining words have no common metaphorical or idiomatic use.
const CLOTHING_MARKERS = [
  "catwalk", "couture", "lingerie", "menswear", "womenswear", "millinery",
  "hemline", "wardrobe", "blouse", "skirt", "garment", "garments", "vogue",
  "runway",
];

// Section metadata is reliable when present, and needs no threshold.
const CLOTHING_SECTIONS = new Set(["fashion"]);

// Four distinct markers for a poem — density, per the measurement above. Two for
// an article, because single hits are dominated by idiom: "skirting the issue",
// an airport "runway", the Pope's "garments".
const SEXUAL_MIN = 4;
const CLOTHING_MIN = 2;

function countDistinct(text, markerStems) {
  const seen = new Set();
  for (const raw of tokenize(text)) {
    const s = stem(raw);
    if (markerStems.has(s)) seen.add(s);
  }
  return seen.size;
}

const SEXUAL_STEMS = new Set(SEXUAL_MARKERS.map(stem));
const CLOTHING_STEMS = new Set(CLOTHING_MARKERS.map(stem));

// Does this poem treat sex or undressing as its material?
function isSexualPoem(poemText) {
  return countDistinct(poemText, SEXUAL_STEMS) >= SEXUAL_MIN;
}

// Is this article about clothes as a subject?
function isClothingArticle(articleText, section) {
  if (CLOTHING_SECTIONS.has(section)) return true;
  return countDistinct(articleText, CLOTHING_STEMS) >= CLOTHING_MIN;
}

// --- Per-poem rules ---------------------------------------------------------
//
// Some poems are wrong for a whole kind of story whatever they score: a comic
// poem on a story where someone was killed, or "Richard Cory" on a suicide. A
// poem lists those stories in `neverFor`; a poem that only works on one kind of
// story (an elegy, a Christmas poem) lists it in `onlyFor`.
//
// `neverFor` is cautious: one mention near the top of the story is enough, or
// `never` mentions anywhere. A story blocked by mistake just gets its next-best
// poem. `onlyFor` is strict, because there a wrong guess lets a bad pairing in:
// the topic must be near the top AND come up at least `only` times.
const OPENING_CHARS = 300;

const DEATH = /\b(?:die[sd]?|dying|dead|deaths?|deadly|kill(?:s|ed|ing|ings)?|fatal(?:ly|ity|ities)?|funerals?|bereaved|obituar(?:y|ies)|mourn(?:s|ed|ing|ers)?|massacres?|murder(?:s|ed|er|ers)?|manslaughter)\b/gi;
const HURT = /\b(?:injur(?:y|ies|ed)|concuss(?:ed|ion|ions)|brain damage|wounded|stabb(?:ed|ing|ings)|shootings?|shot dead|assault(?:s|ed)?|abus(?:e|es|ed|er|ers|ive)|rap(?:e|ed|ist|ists)|tortur(?:e|ed)|victims?|survivors?|terror(?:ist|ists|ism)|air ?strikes?|bomb(?:s|ed|ing|ings)?|missiles?|famine|starv(?:e|ed|ing|ation)|cancer|tumou?rs?|terminally ill|dementia|suicid(?:e|es|al)|hostages?|casualt(?:y|ies)|wars?|genocide|violent(?:ly)?|violence|riot(?:s|ers|ing)?)\b/gi;

const TOPICS = {
  death: { words: [DEATH], never: 2, only: 3 },
  // People really being hurt. What light verse must stay away from.
  harm: { words: [DEATH, HURT], never: 3, only: 3 },
  // Someone has died and is being remembered; "deadly heatwave" isn't enough.
  mourning: { words: [/\b(?:obituar(?:y|ies)|dies|died|death of|funerals?|tributes?|mourn(?:s|ed|ing|ers)?|bereaved|grie(?:f|ve|ved|ving)|memorials?|in memory of)\b/gi], never: 2, only: 3 },
  "sibling-loss": { all: ["mourning"], words: [/\b(?:his|her|their|my|our) (?:\w+ )?(?:brother|sister|sibling|twin)s?\b/gi], never: 1, only: 2 },
  suicide: { words: [/\b(?:suicid(?:e|es|al)|self-harm\w*|(?:took|take|taking|taken) (?:his|her|their|my) own li(?:fe|ves)|samaritans)\b/gi], never: 1, only: 2 },
  fire: { words: [/\b(?:wildfires?|bushfires?|(?:house|forest|tower|hotel|factory) fires?|blazes?|arson(?:ist|ists)?|fire ?fighters?|fire (?:brigade|service|crews?|deaths?)|burn(?:ed|t) (?:down|to death))\b/gi], never: 2, only: 2 },
  "sea-deaths": { all: ["death"], words: [/\b(?:drown(?:s|ed|ing|ings)?|shipwrecks?|capsiz(?:e|ed|ing)|sank|sunk|sinking|ferr(?:y|ies)|dinghy|dinghies|boats?|ships?|vessels?|lifeboats?|submersible)\b/gi], never: 2, only: 2 },
  abuse: { words: [/\b(?:domestic (?:abuse|violence)|femicides?|coercive control|violence against women|stalk(?:er|ers|ed|ing)|abusive (?:partner|husband|relationship)s?|sexual(?:ly)? (?:assault|abuse|harass)\w*|rap(?:e|ed|ist|ists))\b/gi], never: 1, only: 2 },
  "domestic-violence": { any: ["abuse", "partner-killing"] },
  "partner-killing": { all: ["death"], words: [/\b(?:ex-?(?:wife|husband|partner|boyfriend|girlfriend)|(?:his|her|their) (?:wife|husband|partner|girlfriend|boyfriend))\b/gi], never: 1, only: 2 },
  pregnancy: { words: [/\b(?:abortions?|miscarriages?|stillbirths?|stillborn|pregnan(?:t|cy|cies)|baby loss)\b/gi], never: 1, only: 2 },
  blindness: { words: [/\b(?:blind|blindness|partially sighted|visually impaired|sight loss|guide dogs?)\b/gi], never: 1, only: 2 },
  "child-loss": { all: ["death"], words: [/\b(?:(?:his|her|their|my|our) (?:\w+ )?(?:son|daughter|child|baby|boy|girl)|child deaths?|infants?|newborns?|toddlers?|bereaved parents?|(?:two|three|four|five|six|seven|eight|nine|ten)-year-old)\b/gi], never: 1, only: 2 },
  "sport-loss": { all: ["death"], words: [/\b(?:athletes?|footballers?|cricketers?|cyclists?|runners?|boxers?|jockeys?|swimmers?|sprinters?|racing drivers?|skiers?|climbers?|Olympi(?:c|an|ans)|pitchers?|quarterbacks?|goalkeepers?|midfielders?|teammates?)\b/gi], never: 1, only: 2 },
  epidemic: { words: [/\b(?:epidemics?|pandemics?|outbreaks?|plagues?|covid|coronavirus|ebola|cholera|measles|bird flu|mpox|quarantined?)\b/gi], never: 2, only: 3 },
  flood: { words: [/\b(?:floods?|flood(?:ed|ing)|floodwaters?)\b/gi], never: 1, only: 2 },
  migration: { words: [/\b(?:migrants?|migration|immigra(?:nts?|tion)|refugees?|asylum|deport(?:s|ed|ation|ations)?|exiles?|exiled|statue of liberty)\b/gi], never: 1, only: 2 },
  race: { words: [/\b(?:racis(?:m|t|ts)|racial(?:ly)?|civil rights|slavery|enslaved|segregat(?:ed|ion)|apartheid|African[- ]Americans?|Black (?:people|women|men|woman|man|artists?|writers?|poets?|musicians?|players?|history|lives|voters?|communit(?:y|ies)|culture|British|Britons|Americans?)|Windrush|Juneteenth)\b/gi], never: 1, only: 2 },
  learning: { words: [/\b(?:schools?|pupils?|literacy|reading|librar(?:y|ies)|teachers?|classrooms?|education|adult learners?)\b/gi], never: 2, only: 5 },
  "womens-rights": { words: [/\b(?:women['’]s (?:rights|suffrage|vote)|suffrag\w+|feminis(?:m|t|ts)|sexis(?:m|t)|misogyn(?:y|ist|istic)|gender (?:pay gap|equality|gap)|equal pay|all-male)\b/gi], never: 1, only: 2 },
  prison: { words: [/\b(?:prisons?|prisoners?|jail(?:s|ed)?|inmates?|imprison(?:ed|ment)|detention|behind bars|death row)\b/gi], never: 1, only: 4 },
  // Real fighting. War poems used for anything else (a factory explosion, a
  // shooting) say something false about it.
  war: { words: [/\b(?:wars?|warfare|wartime|soldiers?|troops|army|armed forces|veterans?|battlefields?|front ?lines?|invasion|invaded|shelling|ceasefire|missiles?|air ?strikes?|(?:drone|Israeli|Russian|Ukrainian|Saudi|Pakistani|Iranian|US|American) (?:strikes?|attacks?))\b/gi], never: 2, only: 3 },
  "video-games": { words: [/\b(?:video ?games?|gamers?|gaming|e-?sports|Call of Duty|PlayStation|Xbox|Nintendo)\b/gi], never: 2, only: 2 },
  "sport-injury": { words: [/\b(?:(?:neck|head|spinal|brain|knee|leg|career-ending|serious|horror) injur(?:y|ies)|concuss(?:ed|ion|ions)|paralys(?:ed|is)|stretchered|hospitali[sz]ed)\b/gi], never: 1, only: 2 },
  disability: { words: [/\b(?:Paralympi\w+|para[- ]?(?:athletes?|sports?)|disabled (?:people|person|children|athletes?)|disabilit(?:y|ies)|wheelchairs?)\b/gi], never: 1, only: 2 },
  cuba: { words: [/\b(?:Cuban?s?|Havana)\b/g], never: 1, only: 1 },
  palestinians: { words: [/\b(?:Palestin(?:e|ians?)|Gazans?|Gaza|West Bank)\b/g], never: 1, only: 1 },
  christmas: { words: [/\b(?:christmas|santa|father christmas|festive|yuletide|reindeer)\b/gi], never: 1, only: 4 },
};

function isAbout(articleText, topicName, mode) {
  const topic = TOPICS[topicName];
  // A mistyped topic must not switch a rule off without anyone noticing.
  if (!topic) throw new Error(`Unknown topic in a poem rule: "${topicName}"`);
  if (topic.any) return topic.any.some((name) => isAbout(articleText, name, mode));
  if (topic.all && !topic.all.every((name) => isAbout(articleText, name, mode))) return false;

  const text = String(articleText || "");
  const count = (part) =>
    topic.words.reduce((sum, regex) => sum + (part.match(regex) || []).length, 0);
  const inOpening = count(text.slice(0, OPENING_CHARS)) > 0;
  const total = count(text);
  return mode === "only" ? inOpening && total >= topic.only : inOpening || total >= topic.never;
}

// Answers isAbout for one article, working each topic out once however many
// poems ask about it.
function topicsOf(articleText) {
  const known = new Map();
  return (topic, mode) => {
    const key = `${topic}|${mode}`;
    if (!known.has(key)) known.set(key, isAbout(articleText, topic, mode));
    return known.get(key);
  };
}

// Returns why this poem's own rules forbid the article, else null.
function brokenRule(poem, about) {
  const { neverFor = [], onlyFor = [] } = poem || {};
  const never = neverFor.find((topic) => about(topic, "never"));
  if (never) return `this poem is never used for: ${never}`;
  if (onlyFor.length > 0 && !onlyFor.some((topic) => about(topic, "only"))) {
    return `this poem is only used for: ${onlyFor.join(", ")}`;
  }
  return null;
}

// The gate. Returns a reason string when the pairing must not be shown, else
// null. A string rather than a boolean so exclusions stay explicable — a poem
// that silently vanishes from the feed is very hard to debug, and this is
// exactly the kind of rule that will have to justify itself later.
function excludedReason(poemText, articleText, section, poem) {
  return reasonFor(poemText, poem, isClothingArticle(articleText, section), topicsOf(articleText));
}

function reasonFor(poemText, poem, aboutClothes, about) {
  if (aboutClothes && isSexualPoem(poemText)) {
    return "sexual/undressing poem on a clothing or fashion article";
  }
  return brokenRule(poem, about);
}

// Drops excluded candidates from a ranked list. Takes the article once and each
// candidate's poem text via `poemTextOf`, so the live feed and the "show me
// another poem" reroll share one implementation instead of each carrying its own.
function filterExcluded(candidates, articleText, section, poemTextOf) {
  const aboutClothes = isClothingArticle(articleText, section);
  const about = topicsOf(articleText);
  return candidates.filter(
    (cand) => !reasonFor(poemTextOf(cand), cand.poem, aboutClothes, about)
  );
}

module.exports = {
  excludedReason,
  filterExcluded,
  isAbout,
  TOPICS,
  isSexualPoem,
  isClothingArticle,
  SEXUAL_MARKERS,
  CLOTHING_MARKERS,
  SEXUAL_MIN,
  CLOTHING_MIN,
};
