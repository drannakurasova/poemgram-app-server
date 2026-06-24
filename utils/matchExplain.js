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
function stem(word) {
  let w = word.toLowerCase();
  if (w.length <= 4) return w;
  w = w.replace(/ies$/, "y").replace(/(ing|edly|edness|ed|ly|es|s)$/, "");
  return w;
}

function tokenize(text) {
  return String(text || "").toLowerCase().match(/[a-z]{3,}/g) || [];
}

// --- Theme lexicons --------------------------------------------------------
// `blurb` is the long phrase used in a thoughtful PARALLEL line; `short` is a
// punchier noun form for snappier slots; `weight` marks how vivid/specific a
// theme is (1.6 = dramatic, 1.3 = strong, 1.0 = ambient) and breaks ties so a
// theme like war leads over an ambient one like nature.
const THEMES = [
  { name: "war", weight: 1.6, blurb: "the violence of war and the fall of armies", short: "war and ruin",
    words: ["war","battle","army","armies","soldier","sword","spear","gun","weapon","fight","siege","troop","enemy","blood","slain","fallen","fall","conquer","invade","defeat","victory","banner","host","cannon","arrow","wound"] },
  { name: "death", weight: 1.6, blurb: "mortality and the nearness of death", short: "mortality",
    words: ["death","dead","die","dying","grave","tomb","mortal","perish","corpse","buried","bury","dust","ashes","funeral","slain","mourn"] },
  { name: "grief", weight: 1.3, blurb: "grief and the ache of loss", short: "loss",
    words: ["grief","sorrow","weep","tears","mourn","lament","lonely","loss","lost","ache","wound","despair","anguish","heartbreak"] },
  { name: "love", weight: 1.3, blurb: "love and longing", short: "longing",
    words: ["love","beloved","heart","desire","passion","kiss","embrace","longing","sweetheart","romance","tender","devotion","yearn"] },
  { name: "time", weight: 1.0, blurb: "the passage of time and what it erodes", short: "time's erosion",
    words: ["time","year","age","ageing","hour","fade","fleeting","fleet","decay","wither","ruin","past","forever","eternal","transient","ephemeral","clock","season"] },
  { name: "power", weight: 1.6, blurb: "power, ambition, and its corruptions", short: "power and its fall",
    words: ["king","queen","throne","crown","empire","ruler","reign","power","ambition","tyrant","tyranny","conquer","dominion","majesty","royal","govern","politic","leader","minister","regime"] },
  { name: "faith", weight: 1.6, blurb: "faith and the divine", short: "the divine",
    words: ["god","lord","heaven","divine","holy","sacred","prayer","pray","soul","sin","grace","angel","faith","worship","spirit","eternal","creator","blessed","temple","church"] },
  { name: "nature", weight: 1.0, blurb: "the natural world and the turning seasons", short: "the seasons",
    words: ["flower","tree","leaf","leaves","forest","field","meadow","spring","summer","autumn","winter","blossom","bird","river","mountain","sky","earth","bloom","green","wild","rose","garden"] },
  { name: "sea", weight: 1.3, blurb: "the sea and the pull of the voyage", short: "the sea",
    words: ["sea","ocean","wave","tide","ship","sail","shore","storm","drown","mariner","harbour","harbor","coast","voyage","fleet","deep","water","flood"] },
  { name: "city", weight: 1.0, blurb: "the life of the city and its crowds", short: "the city",
    words: ["city","street","crowd","town","market","stone","wall","road","traffic","building","pavement","urban","slum","alley","chamber"] },
  { name: "freedom", weight: 1.6, blurb: "freedom and the weight of oppression", short: "freedom and chains",
    words: ["freedom","free","liberty","chain","chained","slave","slavery","prison","bondage","oppress","tyranny","rebel","revolt","escape","captive","cage"] },
  { name: "hope", weight: 1.0, blurb: "hope and renewal", short: "hope",
    words: ["hope","dream","dawn","light","rise","renew","rebirth","promise","future","faith","bright","new","begin","beginning","spring"] },
  { name: "memory", weight: 1.3, blurb: "memory and the hold of the past", short: "memory",
    words: ["memory","remember","remembrance","forget","forgotten","past","echo","ghost","haunt","recall","yesterday","nostalgia","relic"] },
  { name: "money", weight: 1.3, blurb: "money, greed, and worldly gain", short: "greed",
    words: ["gold","money","wealth","rich","riches","greed","coin","treasure","trade","profit","poverty","poor","debt","price","market","fortune"] },
  { name: "justice", weight: 1.6, blurb: "justice and the law", short: "justice",
    words: ["justice","law","judge","court","crime","guilt","guilty","trial","punish","sentence","verdict","right","wrong","injustice","prison"] },
  { name: "art", weight: 1.3, blurb: "art, words, and the act of creation", short: "art and words",
    words: ["song","poem","verse","music","art","words","write","story","tale","sing","poet","paint","muse","melody","rhyme"] },
  { name: "journey", weight: 1.3, blurb: "journeys, exile, and the road", short: "the road",
    words: ["journey","road","path","wander","travel","exile","quest","pilgrim","roam","stranger","far","distant","depart","leave"] },
  { name: "night", weight: 1.0, blurb: "night, darkness, and what it conceals", short: "the dark",
    words: ["night","dark","darkness","shadow","moon","star","midnight","gloom","black","dusk","sleep","dream","silence"] },
  { name: "youth", weight: 1.0, blurb: "youth, age, and the span of a life", short: "age and youth",
    words: ["child","youth","young","old","age","grow","born","birth","cradle","boy","girl","mother","father","generation"] },
  { name: "beauty", weight: 1.0, blurb: "beauty and its fleeting nature", short: "fleeting beauty",
    words: ["beauty","beautiful","fair","grace","lovely","bloom","radiant","golden","splendour","splendor","glory","shine"] },
];

const THEME_INDEX = THEMES.map((t) => ({
  name: t.name,
  blurb: t.blurb,
  short: t.short,
  weight: t.weight,
  stems: new Set(t.words.map(stem)),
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

function themeOverlap(a, b) {
  let total = 0;
  for (const name of Object.keys(a.scores)) {
    if (b.scores[name]) total += Math.min(a.scores[name], b.scores[name]);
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

// --- Matching signal -------------------------------------------------------
// How interesting a candidate poem is for an article — used to re-rank the top
// semantic candidates toward a pairing with a real spark.
function pairingInterest(articleThemes, section, poemText) {
  const poemThemes = analyzeThemes(poemText);
  let interest = themeOverlap(articleThemes, poemThemes);

  // A shared *dramatic* theme is the strongest kind of resonance.
  for (const name of Object.keys(articleThemes.scores)) {
    if (poemThemes.scores[name] && WEIGHTY.has(name)) {
      interest += 1.5;
      break;
    }
  }
  // A weighty poem over a light story is a delightful mismatch worth surfacing
  // — but never when the story itself is grave.
  if (
    LIGHT_SECTIONS.has(section) &&
    hasWeighty(poemThemes) &&
    !hasGrave(articleThemes)
  ) {
    interest += 1.0;
  }
  return interest;
}

// --- Phrasing --------------------------------------------------------------
function hashString(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}
function pick(arr, seed) {
  return arr[hashString(seed) % arr.length];
}
function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function joinList(items) {
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

// Builds the one-line insight. opts: { poet, poemTitle, section }.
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

  // Stable variant choice per pairing.
  const seed = `${opts.poemTitle || ""}|${section || ""}`;
  const poet = opts.poet || "the poem";
  const Poet = capitalize(poet);

  // Lead blurb/short, from the shared theme if any, else the poem's own
  // dominant weighty subject (for IRONY without a shared theme).
  const leadName = lead ? lead.name : dominantWeighty(p);
  const blurb = leadName ? THEME_BY_NAME[leadName].blurb : null;
  const short = leadName ? THEME_BY_NAME[leadName].short : null;
  const thing = SECTION_LABEL[section] || "the day's news";
  const motifs = lead ? lead.motifs.slice(0, 3) : [];
  const motifClause = motifs.length ? ` — both reach for ${joinList(motifs)}` : "";

  // 1. IRONY — a light story (sport, lifestyle, …) met by a weighty poem.
  // Checked before HEIGHTEN because light sections lean on grand metaphors
  // ("battle", "fight") that read as gravity but aren't: the real subject is
  // trivial, so the wink fits better than solemnity. The joke turns on the
  // poem's own grand subject, not the (possibly ambient) bridge theme. Never
  // over a genuinely grave story.
  if (light && poemWeighty && !articleGrave) {
    const grand = THEME_BY_NAME[poemGrand].short;
    return pick(
      [
        `A mock-epic wink: ${thing} set to ${poet}'s ${grand}.`,
        `Grand verse, small stakes — ${poet} on ${grand}, here applied to ${thing}.`,
        `Oversized poetry for ${thing}: enter ${grand}.`,
        `${Poet} on ${grand}, pressed into service for ${thing}.`,
      ],
      seed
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
      ],
      seed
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
    const blurbs = joinList(themes.map((t) => THEME_BY_NAME[t.name].blurb));
    return pick(
      [
        `A real parallel — both turn on ${blurbs}${motifClause}.`,
        `Same fault line, then and now: ${blurbs}${motifClause}.`,
        `What links them is ${blurbs}${motifClause}.`,
        `Strip away the years and it's the same subject: ${short}${motifClause}.`,
      ],
      seed
    );
  }

  // 4. ELEVATE — everyday story, no shared theme: read for its undertow.
  if (light && !articleGrave) {
    return pick(
      [
        `${Poet} finds something larger in the small stuff.`,
        `An everyday story, tilted toward the poetic.`,
        `Ordinary news, read for its undertow.`,
      ],
      seed
    );
  }

  // 5. WHISPER — kinship of mood, not subject.
  return pick(
    [
      `Less a shared subject than a shared mood.`,
      `They rhyme in feeling, not in fact.`,
      `A kinship of tone, beneath the topics.`,
    ],
    seed
  );
}

module.exports = { explainMatch, analyzeThemes, themeOverlap, pairingInterest };
