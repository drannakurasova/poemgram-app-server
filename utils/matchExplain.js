// Insight engine for news<->poem pairings.
//
// Two jobs:
//   1. explainMatch() — write the one-line "why this match" a reader sees.
//      Rather than one fixed template, it first works out *what kind* of
//      pairing this is and phrases it accordingly:
//        • HEIGHTEN — a serious story the poem makes graver / more elegiac
//        • IRONY    — a light story winked at by a grand or grave poem
//        • PARALLEL — a genuine thematic twin
//        • ELEVATE  — an everyday story tilted toward the poetic
//        • WHISPER  — a kinship of mood rather than subject
//   2. pairingInterest() — score how *interesting* a candidate poem is for an
//      article, so the matcher can prefer a dramatic or ironic spark over a
//      bland keyword overlap (see poemMatching.js).
//
// No LLM, no API calls, fully deterministic — a given article always produces
// the same pairing and the same line (so slugs/permalinks stay stable).
// The leverage comes from working at the level of THEMES, not raw words: a
// shared "like" or "came" is noise, but a cluster both texts spend on war, or
// grief, or the fall of the powerful is a real resonance worth naming.

// --- Light stemmer ---------------------------------------------------------
// Shared with utils/sourceDomains.js via utils/textTokens.js, so theme hits and
// domain hits are strictly comparable — the literal/figurative test depends on
// both lexicons having seen exactly the same tokens.
const { stem, tokenize } = require("./textTokens");
const {
  dominantLiteralDomain,
  dominantFigurativeDomain,
  usesDomainFiguratively,
} = require("./sourceDomains");

// --- Theme lexicons --------------------------------------------------------
// Each theme carries pools of phrasings at two registers:
//   shorts — punchy noun phrases for tight slots ("the cost of arms")
//   blurbs — fuller clauses for the thoughtful PARALLEL line
// Both are arrays so pick() can choose a different expression per article,
// meaning the same theme is never worded identically on the same page.
// `weight` breaks ties: 1.6 = dramatic/specific, 1.3 = strong, 1.0 = ambient.
const THEMES = [
  { name: "war", weight: 1.6,
    shorts: ["the cost of arms","armies and their aftermath","the weight of battle","what conflict leaves behind","the long shadow of war","soldiers and their ghosts","the ruins of the armed"],
    blurbs: ["the violence of war and the fall of armies","what armed conflict does to those who fight it","the long aftermath of battle","the human cost of organised violence","armies, blood, and what survives them"],
    // "fall" and "host" were removed after a corpus audit: "fall" occurs in 11%
    // of poems — nearly 4x the word "war" itself (3%) — and in verse it is
    // almost always leaves, night, autumn or falling in love. "host" is
    // archaic in its army sense but ubiquitous in news ("the host nation").
    // Between them they made war the dominant theme of texts with no war in
    // them at all, and war carries the top weight, so those false hits beat
    // genuine themes scored on real evidence. "fallen" is kept: it stems
    // separately and does carry the military sense.
    words: ["war","battle","army","armies","soldier","sword","spear","gun","weapon","fight","siege","troop","enemy","blood","slain","fallen","conquer","invade","defeat","victory","banner","cannon","arrow","wound"] },
  { name: "death", weight: 1.6,
    shorts: ["mortality","the nearness of death","the grave's claim","what dying undoes","dust and ash","the end of things","what the living owe the dead"],
    blurbs: ["mortality and the nearness of death","the fact of dying and what it takes away","the weight of endings","what death claims and what it leaves","the grave's slow gravity"],
    words: ["death","dead","die","dying","grave","tomb","mortal","perish","corpse","buried","bury","dust","ashes","funeral","slain","mourn"] },
  { name: "grief", weight: 1.3,
    shorts: ["the ache of grief","what mourning is","the weight of absence","loss and its depth","sorrow's long work","what grief does to time"],
    blurbs: ["grief and the ache of loss","the long work of mourning","what sorrow does to a person","the particular silence of bereavement","loss and the shape it leaves"],
    words: ["grief","sorrow","weep","tears","mourn","lament","lonely","loss","lost","ache","wound","despair","anguish","heartbreak"] },
  { name: "love", weight: 1.3,
    shorts: ["longing","the pull of the beloved","desire and devotion","what love costs","tenderness under pressure","the ache between people"],
    blurbs: ["love and longing","the territory of desire and devotion","what loving someone does to you","the ache between two people","attachment and its risks"],
    words: ["love","beloved","heart","desire","passion","kiss","embrace","longing","sweetheart","romance","tender","devotion","yearn"] },
  { name: "time", weight: 1.0,
    shorts: ["the erosion of years","what time takes","how things wear away","the fading of the once-new","impermanence","the patience of decay"],
    blurbs: ["the passage of time and what it erodes","the slow work of years on everything","impermanence and its logic","what persists and what doesn't","time's long argument with matter"],
    words: ["time","year","age","ageing","hour","fade","fleeting","fleet","decay","wither","ruin","past","forever","eternal","transient","ephemeral","clock","season"] },
  { name: "power", weight: 1.6,
    shorts: ["power and its price","what authority does to those who hold it","the machinery of dominion","empire and its ruins","the fall of the powerful","ambition's cost"],
    blurbs: ["power, ambition, and its corruptions","the long arc of authority and how it bends","what it means to rule and then to lose that rule","empire, throne, and the people they crush","dominion and what it requires"],
    words: ["king","queen","throne","crown","empire","ruler","reign","power","ambition","tyrant","tyranny","conquer","dominion","majesty","royal","govern","politic","leader","minister","regime"] },
  { name: "faith", weight: 1.6,
    shorts: ["faith and its silence","what prayer is for","the presence or absence of God","grace and its conditions","the sacred and its demands","what heaven owes the living"],
    blurbs: ["faith and the divine","the territory of belief and doubt","what people ask of heaven","the space between prayer and answer","devotion and what it costs"],
    words: ["god","lord","heaven","divine","holy","sacred","prayer","pray","soul","sin","grace","angel","faith","worship","spirit","eternal","creator","blessed","temple","church"] },
  { name: "nature", weight: 1.0,
    shorts: ["the turning seasons","what the earth does without us","what grows and fades","earth and its patience","the rhythms of the living world","the logic of seasons"],
    blurbs: ["the natural world and the turning seasons","what the earth does with its own time","the patience of growing things","seasons, soil, and what persists","nature's indifference to human time"],
    words: ["flower","tree","leaf","leaves","forest","field","meadow","spring","summer","autumn","winter","blossom","bird","river","mountain","sky","earth","bloom","green","wild","rose","garden"] },
  { name: "sea", weight: 1.3,
    shorts: ["tides and what they carry","the ocean's pull","depths and distances","what the sea claims","the pull of open water","the voyage and its cost"],
    blurbs: ["the sea and the pull of the voyage","what the ocean does to those who depend on it","tides, ships, and what the sea takes","the particular gravity of open water","the sea as an argument against safety"],
    words: ["sea","ocean","wave","tide","ship","sail","shore","storm","drown","mariner","harbour","harbor","coast","voyage","fleet","deep","water","flood"] },
  { name: "city", weight: 1.0,
    shorts: ["streets and their crowds","what cities do to people","the life of the pavement","stone and the noise of the living","the texture of the urban","what crowds conceal"],
    blurbs: ["the life of the city and its crowds","what it means to live among strangers","the texture of urban existence","streets, markets, and the weight of the ordinary","the city as a pressure on the self"],
    words: ["city","street","crowd","town","market","stone","wall","road","traffic","building","pavement","urban","slum","alley","chamber"] },
  { name: "freedom", weight: 1.6,
    shorts: ["the cost of liberty","what captivity does","the will to be free","bondage and its breaking","chains and what they mean","the weight of oppression"],
    blurbs: ["freedom and the weight of oppression","the long fight between liberty and its enemies","what chains do to those who wear them","the human need to be free and the forces that deny it","liberty as something that has to be won"],
    words: ["freedom","free","liberty","chain","chained","slave","slavery","prison","bondage","oppress","tyranny","rebel","revolt","escape","captive","cage"] },
  { name: "hope", weight: 1.0,
    shorts: ["the expectation of better","what renewal costs","the beginning of things","the light that persists","what dawn promises","the fragility of hope"],
    blurbs: ["hope and renewal","the tenacity of expectation","what it takes to believe in the next thing","the fragile work of looking forward","hope as a form of argument against the present"],
    words: ["hope","dream","dawn","light","rise","renew","rebirth","promise","future","faith","bright","new","begin","beginning","spring"] },
  { name: "memory", weight: 1.3,
    shorts: ["the hold of the past","what we can't forget","the echo of the gone","hauntings and returns","what persists after losing","the past as a presence"],
    blurbs: ["memory and the hold of the past","what the past does when you can't put it down","the particular work of remembering","ghosts, echoes, and what remains","memory as a form of loyalty to the lost"],
    words: ["memory","remember","remembrance","forget","forgotten","past","echo","ghost","haunt","recall","yesterday","nostalgia","relic"] },
  { name: "money", weight: 1.3,
    shorts: ["the logic of wealth","what money does to people","the price of everything","riches and what they cost","the corruption of gold","desire and its marketplace"],
    blurbs: ["money, greed, and worldly gain","the economy of desire and its distortions","what the pursuit of wealth does to those who pursue it","the relationship between money and virtue","gold and what it asks of us"],
    words: ["gold","money","wealth","rich","riches","greed","coin","treasure","trade","profit","poverty","poor","debt","price","market","fortune"] },
  { name: "justice", weight: 1.6,
    shorts: ["the law and its failures","what guilt does","the weight of judgement","what punishment can't undo","the distance between law and right","the long argument of justice"],
    blurbs: ["justice and the law","the long gap between legal and just","what it costs to pursue the right thing","guilt, punishment, and what they can't undo","the relationship between law and what is actually fair"],
    words: ["justice","law","judge","court","crime","guilt","guilty","trial","punish","sentence","verdict","right","wrong","injustice","prison"] },
  { name: "art", weight: 1.3,
    shorts: ["the act of making","what language can do","the reach of song","what poems are for","the work of the creative","why we make things at all"],
    blurbs: ["art, words, and the act of creation","what making something means","the particular power of language and image","why human beings make things at all","the relationship between art and the things it can't say directly"],
    words: ["song","poem","verse","music","art","words","write","story","tale","sing","poet","paint","muse","melody","rhyme"] },
  { name: "journey", weight: 1.3,
    shorts: ["exile and its weight","the pull of elsewhere","departure and what follows","what wandering costs","the long way home","the road as a state of mind"],
    blurbs: ["journeys, exile, and the road","what it means to leave and not come back","the particular loneliness of the traveller","movement, distance, and what we carry","the road as a form of thinking"],
    words: ["journey","road","path","wander","travel","exile","quest","pilgrim","roam","stranger","far","distant","depart","leave"] },
  { name: "night", weight: 1.0,
    shorts: ["what night conceals","darkness and its uses","the hour before dawn","shadow and silence","what the dark does to thought","the small hours"],
    blurbs: ["night, darkness, and what it conceals","the particular quality of the small hours","what people do and feel when the light goes","darkness as a state of mind","what night makes possible that day refuses"],
    words: ["night","dark","darkness","shadow","moon","star","midnight","gloom","black","dusk","sleep","dream","silence"] },
  { name: "youth", weight: 1.0,
    shorts: ["the span of a life","what growing up costs","the passage from young to old","childhood and its end","what time does to a person","the irreversibility of age"],
    blurbs: ["youth, age, and the span of a life","what it means to be young and then not","the irreversibility of growing up","childhood, age, and the time between","the gap between who we were and who we became"],
    words: ["child","youth","young","old","age","grow","born","birth","cradle","boy","girl","mother","father","generation"] },
  { name: "beauty", weight: 1.0,
    shorts: ["what beauty does","the fading of the lovely","grace under time's pressure","the cost of being fair","the particular sorrow of the beautiful","loveliness and its limits"],
    blurbs: ["beauty and its fleeting nature","the particular sorrow of the beautiful","what it means to be lovely and to fade","the relationship between beauty and time","beauty as a form of argument against impermanence"],
    words: ["beauty","beautiful","fair","grace","lovely","bloom","radiant","golden","splendour","splendor","glory","shine"] },
];

const THEME_INDEX = THEMES.map((t) => ({
  name:   t.name,
  shorts: t.shorts,
  blurbs: t.blurbs,
  weight: t.weight,
  stems:  new Set(t.words.map(stem)),
}));
const THEME_BY_NAME = Object.fromEntries(THEME_INDEX.map((t) => [t.name, t]));

// Themes that carry real gravity. A "weighty" poem is one that reaches for any
// of these — the kind that can heighten a grave story or wink over a trivial
// one. "Grave" themes are the genuinely somber ones: if the ARTICLE touches
// these we never reach for a comic framing.
const WEIGHTY = new Set(["war","death","power","faith","justice","freedom","grief"]);
// "Grave" themes rule out any comic framing of the ARTICLE. Deliberately just
// death and grief — NOT war: in the light sections that can reach irony
// (sport, lifestyle…), "war"/"battle"/"fight" is almost always metaphor
// ("a batting battle"), and that mismatch is exactly the funny case. Genuine
// war reporting lives in serious sections that never reach the irony branch.
const GRAVE = new Set(["death", "grief"]);

// Guardian sections that read as light/diverting vs. serious. Used to spot the
// comic-mismatch (IRONY) and everyday-elevation (ELEVATE) cases.
const LIGHT_SECTIONS = new Set([
  "football","sport","lifestyle","food","fashion","games","travel",
  "tv-and-radio","music","film","artanddesign","stage","culture",
]);
const SECTION_LABEL = {
  football: "a football match", sport: "a match report", lifestyle: "a lifestyle piece",
  food: "a recipe", fashion: "a fashion story", games: "a games review",
  travel: "a travel piece", "tv-and-radio": "a TV recap", music: "a music story",
  film: "a film review", artanddesign: "an arts piece", stage: "a theatre review",
  culture: "a culture piece",
};

// --- Text analysis ---------------------------------------------------------
// Scores a text against every theme. Counts DISTINCT matched stems (so one
// repeated word can't fake a strong theme) and tracks the raw words matched
// (the material for a grounding "both reach for…" clause).
function analyzeThemes(text) {
  const tokens = tokenize(text);
  const seen = new Set();
  const scores = {};
  const words = {};
  for (const raw of tokens) {
    const s = stem(raw);
    for (const theme of THEME_INDEX) {
      if (!theme.stems.has(s)) continue;
      const key = `${theme.name}:${s}`;
      if (!seen.has(key)) {
        seen.add(key);
        scores[theme.name] = (scores[theme.name] || 0) + 1;
      }
      if (raw.length >= 4) {
        (words[theme.name] || (words[theme.name] = new Set())).add(raw);
      }
    }
  }
  return { scores, words };
}

// Themes whose vocabulary is shared with a source domain, so a figurative
// reading of the article can discount them. Only the four with an exact
// counterpart and a curated core/vehicle split are listed — mapping "nature" to
// plant/weather/animal, or "night" to light, would be a guess, and this is the
// single largest term in the objective.
const THEME_DOMAIN = { war: "war", sea: "sea", money: "money", journey: "journey" };

// What a theme match is worth when the ARTICLE's use of that vocabulary is
// purely figurative. Not zero: a cycling report that reaches for "battle" and
// "sword" does have some faint kinship with a war poem. But at full weight it
// dominates, which is measurably what went wrong — see the constant's history
// in the commit that introduced it.
const FIGURATIVE_OVERLAP_WEIGHT = 0.25;

// How much two texts share thematically.
//
// `articleDomainUsage` (from sourceDomains.domainUsage) is optional; without it
// this behaves exactly as it did before the discount existed, which keeps every
// existing caller and the ablation harness working unchanged.
//
// The discount exists because theme matching cannot tell "battle" in a Tour de
// France report from "battle" in a war report, and the labelled set showed that
// costing real pairings: sports articles registered war on victory/battle/sword
// alone (core=0 every time), collected full overlap plus the dramatic bonus, and
// beat the poem actually judged good. The domain layer already knew those uses
// were figurative — it simply was not consulted here.
function themeOverlap(a, b, articleDomainUsage = null) {
  let total = 0;
  for (const name of Object.keys(a.scores)) {
    if (!b.scores[name]) continue;
    let contribution = Math.min(a.scores[name], b.scores[name]);
    const domain = THEME_DOMAIN[name];
    if (domain && usesDomainFiguratively(articleDomainUsage, domain)) {
      contribution *= FIGURATIVE_OVERLAP_WEIGHT;
    }
    total += contribution;
  }
  return total;
}

// A theme only counts as carrying real gravity when the text actually dwells
// on it (≥ this many distinct words), so a single "lonely" or "fallen" can't
// trigger a dramatic or ironic framing it doesn't earn.
const WEIGHTY_MIN = 2;

function hasWeighty(analysis) {
  return Object.keys(analysis.scores).some(
    (name) => WEIGHTY.has(name) && analysis.scores[name] >= WEIGHTY_MIN
  );
}
// Grave is intentionally sensitive — even one mention of war/death/grief in the
// ARTICLE is enough to rule out any comic framing.
function hasGrave(analysis) {
  return Object.keys(analysis.scores).some((name) => GRAVE.has(name));
}

// The text's leading theme overall (by weight × how much it's dwelt on) — i.e.
// what it is ABOUT. Used by the source-domain layer to decide whether a domain
// is this text's subject (literal) or an image it has borrowed (figurative).
// Unlike dominantWeighty this is not restricted to the grave themes, because
// "what is this about" has to be answerable for a recipe as well as a requiem.
// A theme needs this many distinct matched words before it can be called a
// text's SUBJECT. Without a floor, weight decides everything at the low end:
// one stray word in war (weight 1.6) outranks a theme carrying three real
// words at weight 1.0, which is how a love poem came to be classified as war.
// Matches WEIGHTY_MIN — the codebase already holds that one word is never
// enough to establish what a text is about.
const DOMINANT_MIN = 2;

// Ranks on EVIDENCE first — how many distinct words the text actually spends on
// the theme — using weight only to break ties. Multiplying score by weight, the
// way dominantWeighty does, is right for "which grand subject does this poem
// bring to the table" but wrong for "what is this text about": it let two war
// words (2 x 1.6 = 3.2) outrank three hope words (3 x 1.0 = 3.0), so the
// dramatic theme won on drama rather than on evidence. Subject is a question
// about what a text dwells on, not about what would be most striking if true.
function dominantTheme(analysis) {
  let best = null;
  let bestScore = 0;
  let bestWeight = 0;
  for (const name of Object.keys(analysis.scores)) {
    const score = analysis.scores[name];
    if (score < DOMINANT_MIN) continue;
    const weight = THEME_BY_NAME[name].weight;
    if (score > bestScore || (score === bestScore && weight > bestWeight)) {
      bestScore = score;
      bestWeight = weight;
      best = name;
    }
  }
  // null is a real answer: plenty of texts have no theme they are clearly
  // about, and guessing one from a single word is what caused the bug above.
  return best;
}

// The poem's dominant weighty theme (by weight × how much it's dwelt on) — the
// "subject" a grand poem brings to a light story. Honours WEIGHTY_MIN.
function dominantWeighty(analysis) {
  let best = null;
  let bestScore = 0;
  for (const name of Object.keys(analysis.scores)) {
    if (!WEIGHTY.has(name) || analysis.scores[name] < WEIGHTY_MIN) continue;
    const s = analysis.scores[name] * THEME_BY_NAME[name].weight;
    if (s > bestScore) {
      bestScore = s;
      best = name;
    }
  }
  return best;
}

// Themes meaningfully shared by both texts, strongest first. Ties break toward
// the weightier (more specific) theme, then toward ones with concrete shared
// words, then total presence.
function sharedThemes(a, p) {
  return Object.keys(a.scores)
    .filter((name) => p.scores[name])
    .map((name) => {
      const aw = a.words[name] || new Set();
      const pw = p.words[name] || new Set();
      const motifs = [...aw]
        .filter((w) => pw.has(w))
        .sort((x, y) => y.length - x.length);
      return {
        name,
        strength: Math.min(a.scores[name], p.scores[name]),
        total: a.scores[name] + p.scores[name],
        weight: THEME_BY_NAME[name].weight,
        motifs,
      };
    })
    .filter((t) => t.strength >= 1)
    .sort(
      (x, y) =>
        y.strength - x.strength ||
        y.weight - x.weight ||
        y.motifs.length - x.motifs.length ||
        y.total - x.total
    );
}

// --- Tonal fit -------------------------------------------------------------
//
// Excerpt valence bands, read off the corpus itself (scripts/rescoreFeatures.js
// prints these): p10 4.88, p50 6.00, p90 6.73. They are deliberately
// percentile-derived rather than absolute, because the poem corpus turns out to
// be emotionally narrow and to skew positive — nearly a full point above the
// lexicon's own median. On a raw 1-9 reading almost nothing here is "cheerful",
// so an absolute threshold like 7.5 would simply never fire. "Cheerful" has to
// mean cheerful *for this corpus*.
//
// Re-derive these if the corpus changes character (many more poems, or a
// deliberate shift in what gets seeded).
const EXCERPT_VALENCE_MID = 6.0;
const EXCERPT_VALENCE_HIGH = 6.73;
const EXCERPT_VALENCE_LOW = 4.88;

// An excerpt whose stance rests on too few recognised words shouldn't drive a
// tonal decision at all. Excerpt coverage runs p10 0.57 / p50 0.75, so this
// excludes very little — mainly genuinely unmeasurable text such as cummings'
// shattered-typography poems, which is exactly the intent.
const STANCE_MIN_COVERAGE = 0.5;

// How grim a text's vocabulary has to be before it counts as grave on the
// strength of severity alone. ~p90 of stored articles; a real atrocity report
// measures 0.118 and a football report 0.000.
const GRAVE_SEVERITY = 0.08;

// A cheerful poem on a grave story is the single worst thing this app can do,
// so the penalty is large relative to the rest of the interest scale (theme
// overlap is typically 0-5, the dramatic bonus 1.5). It is deliberately NOT
// infinite: a poem with genuinely strong thematic resonance can still win, and
// the hard exclusion belongs in a separate safety gate rather than here.
const STANCE_CLASH_PENALTY = 3.0;

// The mirror image, and much gentler — it stacks on the existing +1.0 theme
// irony bonus, and over-rewarding it would turn every light story into an
// excuse for a funeral poem.
const IRONY_STANCE_BONUS = 0.75;

// Reward for a poem that reaches the article's own subject through a DIFFERENT
// register — a poem thinking in harvest imagery about a war, or in tides about
// capital flight. Topic cosine can never find these, because in embedding space
// a poem that talks about reaping sits far from an article that talks about
// casualties; they are only close once you notice both are about the same
// thing said two ways.
//
// Sized level with the irony bonus rather than the clash penalty: this marks a
// pairing as more interesting, it does not prevent a mistake, so it should not
// be able to overturn a strong thematic match on its own.
//
// FIRING RATE, measured: rarely. Only 23 of 563 stored articles are literally
// in any domain, so on the current corpus this changed 0 of 150 pairings. That
// is a property of news, not a bug — the domains here are concrete registers
// (sea, fire, plant, war) and most reporting is about elections, courts and
// companies, which are literally none of them. The rule is kept because it is
// correct when it does apply and costs nothing when it doesn't.
//
// A looser version that treated "article has no literal domain" as differing
// was tried and REJECTED. It fired on 59% of articles but selected worse
// pairings: poems with dense imagery won everywhere regardless of fit, putting
// Owen's "Disabled" — a limbless veteran — on Commonwealth Games athletics and
// on a betting-markets story. Requiring a real literal domain on the article
// side is what keeps this honest.
const CROSS_DOMAIN_BONUS = 1.0;

function clamp01(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

// Whether a story is too serious to wink at. Two independent detectors, unioned
// because each is blind where the other sees:
//
//   • the theme lexicon is precise but has gaps — it does not know "killed",
//     "massacre", "torture", "bombing", "victims", "casualties" or "atrocity",
//     all of which are obviously grave and all of which were missed on real
//     articles until severity was added;
//   • severity is vocabulary-driven and general, but has no notion of subject,
//     so it can be fooled by a text that is merely harsh in tone.
//
// Requiring both would inherit both blind spots; either one firing is the
// conservative choice for a rule whose job is to avoid a tonal disaster.
function articleIsGrave(articleThemes, articleSeverity = 0) {
  return hasGrave(articleThemes) || articleSeverity >= GRAVE_SEVERITY;
}

// --- Matching signal -------------------------------------------------------
// How interesting a candidate poem is for an article — used to re-rank the top
// semantic candidates toward a pairing with a real spark.
//
// `options.excerptStance` is the winning excerpt's stored VAD stance,
// `options.articleSeverity` the article's share of strongly-negative words (see
// utils/stance.js), and `options.articleDomains` / `options.excerptDomains` the
// source-domain analyses (see utils/sourceDomains.js). All are optional: with
// none supplied this function behaves exactly as it did before tonal and domain
// scoring existed, which is what keeps legacy excerpts predating those features
// working unchanged.
// `options.without` names components to skip, for ablation against the labelled
// set (scripts/ablateInterest.js). It exists so the harness can measure what
// each rule is worth WITHOUT reimplementing this function — a copy would have
// to duplicate WEIGHTY, LIGHT_SECTIONS and every constant here, and would then
// quietly stop measuring what production actually does. Empty in normal use.
const INTEREST_COMPONENTS = ["overlap", "dramatic", "irony", "stance", "crossDomain", "figurativeDiscount"];

function pairingInterest(articleThemes, section, poemText, options = {}) {
  const {
    excerptStance = null,
    articleSeverity = 0,
    articleDomains = [],
    excerptDomains = [],
    articleDomainUsage = null,
    without = [],
  } = options;
  const off = (name) => without.indexOf(name) !== -1;
  const poemThemes = analyzeThemes(poemText);
  const overlap = themeOverlap(
    articleThemes,
    poemThemes,
    off("figurativeDiscount") ? null : articleDomainUsage
  );
  let interest = off("overlap") ? 0 : overlap;

  // A shared *dramatic* theme is the strongest kind of resonance.
  if (!off("dramatic")) {
    for (const name of Object.keys(articleThemes.scores)) {
      if (poemThemes.scores[name] && WEIGHTY.has(name)) {
        interest += 1.5;
        break;
      }
    }
  }

  const grave = articleIsGrave(articleThemes, articleSeverity);

  // A weighty poem over a light story is a delightful mismatch worth surfacing
  // — but never when the story itself is grave. This now consults severity as
  // well as themes, so a death inside a sport or culture story suppresses the
  // wink even when the theme lexicon misses the words that make it grave.
  if (!off("irony") && LIGHT_SECTIONS.has(section) && hasWeighty(poemThemes) && !grave) {
    interest += 1.0;
  }

  // The tonal rule. Valence clash is a BONUS inside the irony lane and a
  // PENALTY outside it — the same signal read in opposite directions depending
  // on whether the story can take a joke. A blanket penalty would flatten the
  // best pairings this app makes; a blanket bonus would put a garden ode on a
  // massacre.
  const valence =
    !off("stance") &&
    excerptStance &&
    typeof excerptStance.valence === "number" &&
    excerptStance.coverage >= STANCE_MIN_COVERAGE
      ? excerptStance.valence
      : null;

  if (valence !== null) {
    if (LIGHT_SECTIONS.has(section) && !grave) {
      // Light story, sombre poem: the wink. Graded by how far below the
      // corpus median the excerpt sits, so the darkest excerpts wink hardest.
      interest +=
        IRONY_STANCE_BONUS *
        clamp01(
          (EXCERPT_VALENCE_MID - valence) / (EXCERPT_VALENCE_MID - EXCERPT_VALENCE_LOW)
        );
    } else if (grave) {
      // Grave story, cheerful poem: the failure case. Graded rather than a
      // cliff so a marginally-above-median excerpt isn't treated the same as
      // a garden ode, and so ranking stays continuous under small changes.
      interest -=
        STANCE_CLASH_PENALTY *
        clamp01(
          (valence - EXCERPT_VALENCE_MID) / (EXCERPT_VALENCE_HIGH - EXCERPT_VALENCE_MID)
        );
    }
  }

  // The cross-domain mapping. Rewards a poem that speaks THROUGH one register
  // about a subject the article reports in another.
  //
  // Two guards keep this from degenerating into "reward any mismatch":
  //
  //   • the article's side must be a LITERAL domain — what the story is
  //     actually about, not imagery it happened to borrow. Without this a
  //     football report full of "battle" would count as a war story and every
  //     non-war poem would look like a clever mapping onto it.
  //   • their subjects must still align (themeOverlap > 0). This is what
  //     separates a genuine reframing from an unrelated poem: without it, a
  //     poem about tides earns a bonus on every article that isn't about the
  //     sea, which is nearly all of them.
  const articleSubject = off("crossDomain") ? null : dominantLiteralDomain(articleDomains);
  const poemVehicle = off("crossDomain") ? null : dominantFigurativeDomain(excerptDomains);
  if (
    overlap > 0 &&
    articleSubject &&
    poemVehicle &&
    poemVehicle.name !== articleSubject.name
  ) {
    interest += CROSS_DOMAIN_BONUS;
  }

  return interest;
}

// --- Phrasing --------------------------------------------------------------
function hashString(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}
// `offset` is the article's position in the current batch. Adding it to the
// hash guarantees no two articles in the same batch land on the same slot,
// even when their poem titles and sections are identical.
function pick(arr, seed, offset = 0) {
  return arr[(hashString(seed) + offset) % arr.length];
}
function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function joinList(items) {
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

// Builds the one-line insight.
// opts: { poet, poemTitle, section, batchIndex }
// batchIndex is the article's position in the current processing batch and
// is used only as a pick() offset — it has no effect on which branch is chosen.
function explainMatch(articleText, poemText, score, opts = {}) {
  const a = analyzeThemes(articleText);
  const p = analyzeThemes(poemText);
  const shared = sharedThemes(a, p);
  const lead = shared[0] || null;

  const section = opts.section || null;
  const light = LIGHT_SECTIONS.has(section);
  const articleWeighty = hasWeighty(a);
  const articleGrave = hasGrave(a);
  const poemGrand = dominantWeighty(p); // the poem's own weighty subject, or null
  const poemWeighty = poemGrand !== null;

  const seed   = `${opts.poemTitle || ""}|${section || ""}`;
  const offset = opts.batchIndex || 0;
  const poet   = opts.poet || "the poem";
  const Poet   = capitalize(poet);

  const leadName    = lead ? lead.name : dominantWeighty(p);
  // Pick short and blurb from their respective pools using independent seeds
  // so the label never repeats the same expression on consecutive cards.
  const short       = leadName ? pick(THEME_BY_NAME[leadName].shorts, seed + "_s", offset) : null;
  const blurb       = leadName ? pick(THEME_BY_NAME[leadName].blurbs, seed + "_b", offset) : null;
  const thing       = SECTION_LABEL[section] || "the day's news";

  // Grounding clause built from words that literally appear in BOTH texts.
  // Motifs are raw words of any part of speech ("young", "leave"), so they're
  // quoted as words-as-words — "the word “young” surfaces in both" is
  // grammatical no matter what the word is, where "both reach for young" is
  // not. Motifs already named by the lead theme's own phrasing pools are
  // skipped so the clause never parrots the blurb it's meant to ground
  // ("…what it means to leave and not come back — both reach for leave").
  const leadPhrasePool = leadName
    ? [...THEME_BY_NAME[leadName].shorts, ...THEME_BY_NAME[leadName].blurbs]
        .join(" ")
        .toLowerCase()
    : "";
  const motifs = lead
    ? lead.motifs.filter((w) => !leadPhrasePool.includes(w)).slice(0, 2)
    : [];
  const motifClause = motifs.length
    ? motifs.length === 1
      ? ` — the word “${motifs[0]}” surfaces in both`
      : ` — ${joinList(motifs.map((w) => `“${w}”`))} surface in both`
    : "";

  // 1. IRONY — a light story (sport, lifestyle, …) met by a weighty poem.
  // Checked before HEIGHTEN because light sections lean on grand metaphors
  // ("battle", "fight") that read as gravity but aren't: the real subject is
  // trivial, so the wink fits better than solemnity. The joke turns on the
  // poem's own grand subject, not the (possibly ambient) bridge theme. Never
  // over a genuinely grave story.
  if (light && poemWeighty && !articleGrave) {
    const grand = pick(THEME_BY_NAME[poemGrand].shorts, seed + "_g", offset);
    return pick(
      [
        `A mock-epic wink: ${thing} set to ${grand}.`,
        `Grand verse, small stakes — ${poet} on ${grand}, here applied to ${thing}.`,
        `Oversized poetry for ${thing}: enter ${grand}.`,
        `${Poet} on ${grand}, pressed into service for ${thing}.`,
        `The poem arrived ready for ${grand}. The story brought ${thing}.`,
        `${capitalize(grand)}, sublimated into ${thing}.`,
        `We didn't ask for ${grand} in ${thing}. ${Poet} provided it anyway.`,
        `${capitalize(thing)}, conducted in ${poet}'s key of ${grand}.`,
        `Mismatched on purpose — and it works.`,
        `It works surprisingly well: ${grand} as a gloss on ${thing}.`,
        `${Poet} wasn't writing about ${thing}. The poem doesn't know that.`,
        `Unlikely pairing. Oddly correct.`,
      ],
      seed,
      offset
    );
  }

  // 2. HEIGHTEN — a weighty shared theme the poem really dwells on, over a
  // serious (non-light) story: the poem deepens it.
  if (
    lead &&
    !light &&
    WEIGHTY.has(lead.name) &&
    p.scores[lead.name] >= WEIGHTY_MIN &&
    (articleWeighty || !!section)
  ) {
    return pick(
      [
        `${Poet} gives the story its darker resonance — ${blurb}.`,
        `${Poet} sharpens the stakes: ${short}.`,
        `Read beside ${poet}, the report turns elegiac — ${short}.`,
        `The headline in ${poet}'s register: ${short}.`,
        `${capitalize(short)}. ${Poet} was already there.`,
        `What the article reports, the poem mourns.`,
        `Not commentary — an underscore. ${Poet} on ${short}.`,
        `${Poet}'s century, this century. Same subject: ${short}.`,
        `The poem knows what the article is circling.`,
        `Read this, then re-read the news.`,
        `${Poet} didn't wait for today's news. ${capitalize(blurb)} was always the story.`,
        `${capitalize(short)} — the poem holds the feeling the article can only name.`,
      ],
      seed,
      offset
    );
  }

  // 3. PARALLEL — a genuine thematic twin (the thoughtful default).
  if (lead) {
    // Pair a second theme only when it's truly co-equal (same strength & tier).
    const themes = [lead];
    const second = shared[1];
    if (second && second.strength === lead.strength && second.weight === lead.weight) {
      themes.push(second);
    }
    const blurbs = joinList(themes.map((t, i) => pick(THEME_BY_NAME[t.name].blurbs, seed + "_b" + i, offset)));
    return pick(
      [
        `A real parallel — both turn on ${blurbs}${motifClause}.`,
        `Same fault line, then and now: ${blurbs}${motifClause}.`,
        `What links them is ${blurbs}${motifClause}.`,
        `Strip away the years and it's the same subject: ${short}${motifClause}.`,
        `The poem found this first. The news found it again.`,
        `Centuries apart, same preoccupation: ${short}.`,
        `History rhyming with itself — ${short}.`,
        `They speak to each other across ${blurbs}.`,
        `The connection isn't metaphor. It's ${short}${motifClause}.`,
        `Different centuries. Identical obsession.`,
        `${capitalize(short)} — then, now, the poem already knew${motifClause}.`,
        `Both texts are about the same thing. One just arrived earlier.`,
      ],
      seed,
      offset
    );
  }

  // 4. ELEVATE — everyday story, no shared weighty theme: read for its undertow.
  if (light && !articleGrave) {
    return pick(
      [
        `${Poet} finds something larger in the small stuff.`,
        `An everyday story, tilted toward the poetic.`,
        `Ordinary news, read for its undertow.`,
        `The poem is not the story. It's what the story is about.`,
        `Ordinary materials, unexpected yield.`,
        `${Poet} heard the same note a long time ago.`,
        `What the news takes as given, the poem finds strange.`,
        `A reminder that nothing is only what it seems.`,
      ],
      seed,
      offset
    );
  }

  // 5. WHISPER — kinship of mood, not subject.
  return pick(
    [
      `Less a shared subject than a shared mood.`,
      `They rhyme in feeling, not in fact.`,
      `A kinship of tone, beneath the topics.`,
      `The connection defies summary.`,
      `They don't share a subject. They share a register.`,
      `Not the same thing — the same weather.`,
      `The link is atmospheric.`,
      `Something in the frequency, not the content.`,
      `Hard to name. Easy to feel.`,
    ],
    seed,
    offset
  );
}

module.exports = {
  explainMatch,
  analyzeThemes,
  themeOverlap,
  pairingInterest,
  articleIsGrave,
  dominantTheme,
  INTEREST_COMPONENTS,
};
