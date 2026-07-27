// Detects the SOURCE DOMAINS a text thinks in — the imagery it reaches for,
// as distinct from the subject it is about.
//
// This is Conceptual Metaphor Theory (Lakoff & Johnson) doing a job that
// utils/matchExplain.js's THEMES cannot. THEMES conflates two different
// questions. "sea" as a theme fires both on a shipping-industry report and on
// a poem that thinks in tides while talking about grief; "war" fires both on
// Gaza coverage and on "a batting battle" in a cricket report. Those are not
// the same relationship between a text and a word, and treating them as one is
// what makes a topic-similarity matcher pair a poem with an article merely
// because both contain the word "storm".
//
// The distinction this module adds:
//
//   SUBJECT   what the text is actually about  (matchExplain's THEMES)
//   DOMAIN    the imagery it borrows to say it (here)
//
// A domain is LITERAL when it coincides with the text's own subject, and
// FIGURATIVE — a vehicle — when it does not. "Battle" in a football report is
// a vehicle; "battle" in a war report is the subject. That test is the
// principled version of the LIGHT_SECTIONS / GRAVE section-metadata heuristic
// in matchExplain, which its own comments flag as a proxy: it generalises past
// the Guardian's section taxonomy to any text, including ones with no section
// metadata at all.
//
// What consumes this: a cross-domain bonus, for the pairing where a poem
// thinks in one register about the same subject the article reports in another
// — the "thinks in tides, talks about capital flight" match that pure topic
// cosine can never find, because in embedding space those texts sit apart.

const { stem, tokenize } = require("./textTokens");

// `subject` names the matchExplain THEME that makes this domain literal rather
// than figurative. null means the domain is essentially always a vehicle —
// there is no "poems about fire" subject in the theme lexicon, so fire imagery
// is borrowed wherever it appears.
//
// Word lists are VEHICLE words: concrete, image-bearing nouns and verbs. They
// overlap the theme lexicon by design — the whole point is to ask a different
// question of the same words.
const SOURCE_DOMAINS = [
  { name: "sea", subject: "sea",
    words: ["sea","ocean","wave","tide","current","flood","drown","deep","shore","harbour","harbor","sail","ship","anchor","drift","undertow","foam","brine","swell","surf","stream","channel","voyage","mariner","raft","keel"] },
  { name: "fire", subject: null,
    words: ["fire","flame","burn","blaze","ember","ash","smoke","spark","kindle","scorch","sear","furnace","torch","candle","smoulder","smolder","ignite","inferno","alight","cinder"] },
  { name: "journey", subject: "journey",
    words: ["road","path","journey","travel","wander","walk","pilgrim","depart","arrive","crossroad","trail","map","compass","destination","mile","stray","roam","footstep","route","passage"] },
  { name: "body", subject: null,
    words: ["heart","blood","bone","flesh","hand","eye","breath","skin","vein","pulse","limb","throat","spine","tongue","lung","marrow","sinew","finger","shoulder","belly","nerve","muscle"] },
  { name: "plant", subject: "nature",
    words: ["seed","root","branch","bloom","blossom","harvest","reap","sow","grain","wheat","vine","fruit","ripe","wither","graft","prune","orchard","garden","stalk","bud","sprout","thorn","weed","soil"] },
  { name: "architecture", subject: "city",
    words: ["wall","door","house","roof","foundation","pillar","gate","window","threshold","tower","brick","arch","bridge","floor","chamber","column","beam","rafter","cornerstone","scaffold","vault"] },
  { name: "light", subject: "night",
    words: ["light","dark","shadow","bright","shine","gleam","glow","dawn","dusk","blind","eclipse","lantern","radiance","dim","obscure","glimmer","flicker","beacon","dazzle","gloom"] },
  { name: "weather", subject: "nature",
    words: ["storm","wind","rain","cloud","thunder","lightning","frost","snow","ice","mist","fog","gale","tempest","hail","drought","chill","breeze","squall","sleet","thaw"] },
  { name: "machine", subject: null,
    words: ["engine","machine","wheel","gear","lever","iron","steel","factory","piston","motor","mechanism","clockwork","hammer","forge","rivet","steam","crank","valve","cogs","machinery"] },
  { name: "animal", subject: "nature",
    words: ["beast","wolf","lion","serpent","snake","horse","hound","prey","hunt","claw","wing","fang","herd","swarm","nest","feather","tiger","lamb","cattle","hive","talon","burrow"] },
  { name: "war", subject: "war",
    words: ["battle","siege","sword","spear","army","weapon","conquer","enemy","arrow","banner","cannon","shield","armour","armor","troop","campaign","invade","fortress","garrison","rampart"] },
  { name: "money", subject: "money",
    words: ["gold","coin","debt","price","market","wealth","trade","profit","treasure","currency","purse","bargain","spend","owe","credit","invest","capital","ledger","dividend","bankrupt"] },
];

const DOMAIN_INDEX = SOURCE_DOMAINS.map((d) => ({
  name: d.name,
  subject: d.subject,
  stems: new Set(d.words.map(stem)),
}));
const DOMAIN_BY_NAME = Object.fromEntries(DOMAIN_INDEX.map((d) => [d.name, d]));

// A domain needs this many DISTINCT matched stems before it counts as present.
// One "storm" is a word; two or more distinct images from the same domain is a
// text actually thinking in that register. Set to 2 because at 1 almost every
// poem registers half the lexicon and the signal disappears into noise.
const DOMAIN_MIN = 2;

// Scores a text against every source domain, counting DISTINCT matched stems so
// a refrain can't manufacture a domain by repetition. Returns
// [{ name, score, subject }] strongest first, filtered by DOMAIN_MIN.
function analyzeDomains(text) {
  const seen = new Set();
  const scores = {};
  for (const raw of tokenize(text)) {
    const s = stem(raw);
    for (const domain of DOMAIN_INDEX) {
      if (!domain.stems.has(s)) continue;
      const key = `${domain.name}:${s}`;
      if (seen.has(key)) continue;
      seen.add(key);
      scores[domain.name] = (scores[domain.name] || 0) + 1;
    }
  }
  return Object.keys(scores)
    .filter((name) => scores[name] >= DOMAIN_MIN)
    .map((name) => ({ name, score: scores[name], subject: DOMAIN_BY_NAME[name].subject }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

// The domains a text uses FIGURATIVELY: those that aren't what it's about.
//
// `dominantSubject` is the text's own leading THEME (matchExplain's
// dominantTheme). A domain whose `subject` equals it is the literal one and
// gets dropped — a poem about the sea isn't reaching for the sea as an image,
// it simply is about the sea, and rewarding that as metaphor would reward
// plain topic overlap all over again.
function figurativeDomains(domains, dominantSubject) {
  return domains.filter((d) => d.subject === null || d.subject !== dominantSubject);
}

// The single domain a text most strongly thinks in, excluding its own subject.
// Returns null when nothing clears DOMAIN_MIN — a plain-spoken text with no
// governing image, which is a real and common answer.
function dominantFigurativeDomain(domains, dominantSubject) {
  const figurative = figurativeDomains(domains, dominantSubject);
  return figurative.length > 0 ? figurative[0] : null;
}

// Annotates excerpts with `sourceDomains`, mirroring annotateStance's shape so
// annotateFeatures in poemMatching can chain them.
//
// Stores the RAW detection, not the figurative subset. Whether a domain counts
// as figurative depends on the text's dominant subject, and that is cheap to
// recompute at match time (pairingInterest already analyses poem themes) — so
// baking the literal/figurative split into stored data would only freeze a
// derived judgement that the theme lexicon might later revise.
function annotateSourceDomains(excerpts) {
  if (!Array.isArray(excerpts) || excerpts.length === 0) return [];
  return excerpts.map((excerpt) => ({
    ...excerpt,
    sourceDomains: analyzeDomains(excerpt.text).map(({ name, score }) => ({ name, score })),
  }));
}

module.exports = {
  analyzeDomains,
  annotateSourceDomains,
  figurativeDomains,
  dominantFigurativeDomain,
  SOURCE_DOMAINS,
  DOMAIN_BY_NAME,
  DOMAIN_MIN,
};
