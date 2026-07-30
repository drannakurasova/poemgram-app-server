// Detects the SOURCE DOMAINS a text thinks in — the imagery it reaches for,
// as distinct from the subject it is about.
//
// This is Conceptual Metaphor Theory (Lakoff & Johnson) doing a job that
// utils/matchExplain.js's THEMES cannot. THEMES conflates two different
// questions. "sea" as a theme fires both on a shipping report and on a poem
// that thinks in tides while talking about grief; "war" fires both on Gaza
// coverage and on "a batting battle" in a cricket report. Those are not the
// same relationship between a text and a word.
//
//   SUBJECT   what the text is actually about  (matchExplain's THEMES)
//   DOMAIN    the imagery it borrows to say it (here)
//
// --- How literal and figurative are told apart ------------------------------
//
// The obvious test — "a domain is literal when it matches the text's dominant
// theme" — was tried and does not work. It is circular: the subject is inferred
// from the same vocabulary as the domain, so a football report dense with
// battle/siege/campaign gets "war" as its dominant theme and is then declared
// LITERALLY about war. Measured on the canonical cases, it got both backwards.
//
// This module uses a different signal that does not consult the subject at all:
// WHICH SUBSET of a domain's vocabulary a text reaches for.
//
//   core     words with no established metaphorical use — garrison, artillery,
//            ceasefire, keel, orchard. Ordinary prose only uses these when it
//            is genuinely talking about the thing.
//   vehicle  English's productive metaphor stock — battle, siege, campaign,
//            tide, harvest, storm. Constantly borrowed to describe anything.
//
// A text using core words is IN the domain. A text using only vehicle words is
// SPEAKING THROUGH it. "The campaign for the title" borrows; "the garrison
// surrendered" does not. This generalises past the Guardian's section taxonomy,
// which matchExplain's own comments flag as a proxy, and works on text with no
// section metadata at all.
//
// Word choice caveat: stem() in textTokens collapses some words onto stems that
// collide across domains — "shelling" -> "shell" (a seashell), "bearing" ->
// "bear" (an animal), "spring" -> "spr". Those are deliberately absent below.

const { stem, tokenize } = require("./textTokens");

const SOURCE_DOMAINS = [
  {
    name: "sea",
    core: ["mariner","keel","hull","mast","trawler","schooner","brine","estuary","seabed","dinghy","buoy","starboard","shipwreck","flotilla","galleon"],
    vehicle: ["sea","ocean","wave","tide","current","flood","drown","deep","shore","harbour","harbor","sail","ship","anchor","drift","undertow","foam","swell","surf","stream","channel","voyage","raft"],
  },
  {
    name: "fire",
    core: ["kindling","hearth","bonfire","arson","pyre","brazier","wildfire","soot","kiln","tinder"],
    vehicle: ["fire","flame","burn","blaze","ember","ash","smoke","spark","kindle","scorch","sear","furnace","torch","candle","smoulder","smolder","ignite","inferno","alight","cinder"],
  },
  {
    name: "journey",
    core: ["itinerary","wayfarer","caravan","expedition","odyssey","waypoint","embark","disembark","knapsack"],
    vehicle: ["road","path","journey","travel","wander","walk","pilgrim","depart","arrive","crossroad","trail","map","compass","destination","mile","stray","roam","footstep","route","passage"],
  },
  {
    name: "body",
    core: ["sinew","marrow","tendon","vertebra","cartilage","artery","ligament","larynx","sternum","gristle"],
    vehicle: ["heart","blood","bone","flesh","hand","eye","breath","skin","vein","pulse","limb","throat","spine","tongue","lung","finger","shoulder","belly","nerve","muscle"],
  },
  {
    name: "plant",
    core: ["orchard","graft","prune","husk","chaff","furrow","loam","tuber","sapling","compost","pollen","stamen","trellis","seedbed"],
    vehicle: ["seed","root","branch","bloom","blossom","harvest","reap","grain","wheat","vine","fruit","ripe","wither","garden","stalk","bud","sprout","thorn","weed","soil"],
  },
  {
    name: "architecture",
    core: ["joist","lintel","buttress","parapet","masonry","girder","eaves","gable","plinth","portico","cornice"],
    vehicle: ["wall","door","house","roof","foundation","pillar","gate","window","threshold","tower","brick","arch","bridge","floor","chamber","column","beam","rafter","cornerstone","scaffold","vault"],
  },
  {
    name: "light",
    core: ["lantern","candlelight","floodlight","streetlamp","sunbeam","prism","luminous"],
    vehicle: ["light","dark","shadow","bright","shine","gleam","glow","dawn","dusk","blind","eclipse","radiance","dim","obscure","glimmer","flicker","beacon","dazzle","gloom"],
  },
  {
    name: "weather",
    core: ["barometer","monsoon","hailstone","forecast","humidity","blizzard","drizzle","isobar","downpour"],
    vehicle: ["storm","wind","rain","cloud","thunder","lightning","frost","snow","ice","mist","fog","gale","tempest","hail","drought","chill","breeze","thaw","squall"],
  },
  {
    name: "machine",
    core: ["piston","crankshaft","flywheel","sprocket","camshaft","turbine","carburettor","solenoid","gasket","bellows"],
    vehicle: ["engine","machine","wheel","gear","lever","iron","steel","factory","motor","mechanism","clockwork","hammer","forge","rivet","steam","crank","valve","cog","machinery"],
  },
  {
    name: "animal",
    core: ["plumage","hoof","snout","talon","carapace","fledgling","antler","haunch","fetlock","withers"],
    vehicle: ["beast","wolf","lion","serpent","snake","horse","hound","prey","hunt","claw","wing","fang","herd","swarm","nest","feather","tiger","lamb","cattle","hive","burrow"],
  },
  {
    name: "war",
    core: ["garrison","artillery","bayonet","trench","infantry","regiment","ceasefire","ammunition","barracks","platoon","sniper","insurgent","munition","airstrike","militia","battalion","bombardment"],
    vehicle: ["battle","siege","campaign","victory","defeat","fight","enemy","weapon","army","troop","banner","sword","spear","arrow","cannon","shield","armour","armor","conquer","invade","fortress","rampart","soldier"],
  },
  {
    name: "money",
    core: ["dividend","ledger","bankrupt","escrow","collateral","invoice","remittance","arrears","amortise","receivable"],
    vehicle: ["gold","coin","debt","price","market","wealth","trade","profit","treasure","currency","purse","bargain","spend","owe","credit","invest","capital"],
  },
];

const DOMAIN_INDEX = SOURCE_DOMAINS.map((d) => ({
  name: d.name,
  core: new Set(d.core.map(stem)),
  vehicle: new Set(d.vehicle.map(stem)),
}));
const DOMAIN_BY_NAME = Object.fromEntries(DOMAIN_INDEX.map((d) => [d.name, d]));

// A domain needs this many DISTINCT matched words before it counts as present
// at all. One "storm" is a word; two or more images from the same register is a
// text actually thinking that way.
const DOMAIN_MIN = 2;

// Core words are high-precision — a text does not say "garrison" or "keel" by
// accident — so a single one is meaningful. Two is still required, because
// isolated core words do get borrowed ("in the trenches", "all hands on deck")
// and one such idiom should not reclassify a whole text.
const CORE_MIN = 2;

// Scores a text against every domain, counting DISTINCT matched stems so a
// refrain cannot manufacture a domain by repetition. Returns
// [{ name, core, vehicle, score, literal }] strongest first.
//
// `literal` is the whole point: it says whether the text is IN this domain or
// merely SPEAKING THROUGH it, decided purely on which half of the vocabulary
// was used — never on the text's subject, which is what made the previous
// attempt circular.
function analyzeDomains(text) {
  const seen = new Set();
  const counts = Object.create(null);

  for (const raw of tokenize(text)) {
    const s = stem(raw);
    for (const domain of DOMAIN_INDEX) {
      const isCore = domain.core.has(s);
      const isVehicle = !isCore && domain.vehicle.has(s);
      if (!isCore && !isVehicle) continue;
      const key = `${domain.name}:${s}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const entry = counts[domain.name] || (counts[domain.name] = { core: 0, vehicle: 0 });
      if (isCore) entry.core++;
      else entry.vehicle++;
    }
  }

  return Object.keys(counts)
    .map((name) => {
      const { core, vehicle } = counts[name];
      return { name, core, vehicle, score: core + vehicle, literal: core >= CORE_MIN };
    })
    .filter((d) => d.score >= DOMAIN_MIN)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

// Raw per-domain core/vehicle counts, WITHOUT the DOMAIN_MIN floor.
//
// analyzeDomains answers "which registers does this text think in", so it
// rightly ignores a lone image. This answers a different and weaker question:
// "when this text reached for domain vocabulary at all, was any of it literal?"
// A single word is enough to ask that, and the floor would hide it — an F1
// report whose only martial word is "fight" registers no war DOMAIN, yet its
// war usage is still unambiguously figurative, and that is exactly the case
// themeOverlap needs to discount.
//
// Returns { domainName: { core, vehicle } } for every domain with at least one
// match. Distinct stems only, so repetition cannot inflate a count.
function domainUsage(text) {
  const seen = new Set();
  const counts = Object.create(null);

  for (const raw of tokenize(text)) {
    const s = stem(raw);
    for (const domain of DOMAIN_INDEX) {
      const isCore = domain.core.has(s);
      const isVehicle = !isCore && domain.vehicle.has(s);
      if (!isCore && !isVehicle) continue;
      const key = `${domain.name}:${s}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const entry = counts[domain.name] || (counts[domain.name] = { core: 0, vehicle: 0 });
      if (isCore) entry.core++;
      else entry.vehicle++;
    }
  }
  return counts;
}

// Whether a text reached for this domain's vocabulary but never its core —
// i.e. borrowed the register without inhabiting it. "The campaign for the
// title" is true here; "the garrison surrendered" is not.
function usesDomainFiguratively(usage, domainName) {
  const entry = usage && usage[domainName];
  return Boolean(entry && entry.core === 0 && entry.vehicle > 0);
}

// The domains a text borrows rather than inhabits.
function figurativeDomains(domains) {
  return domains.filter((d) => !d.literal);
}

// The domains a text is genuinely about.
function literalDomains(domains) {
  return domains.filter((d) => d.literal);
}

// The single register a text most strongly thinks THROUGH, or null when it has
// no governing borrowed image — a plain-spoken text, which is a real and common
// answer rather than a failure.
function dominantFigurativeDomain(domains) {
  const figurative = figurativeDomains(domains);
  return figurative.length > 0 ? figurative[0] : null;
}

// The single domain a text is most literally about, or null.
function dominantLiteralDomain(domains) {
  const literal = literalDomains(domains);
  return literal.length > 0 ? literal[0] : null;
}

// Annotates excerpts with `sourceDomains`, mirroring annotateStance's shape so
// annotateFeatures in poemMatching can chain them. Stores name/score/literal;
// the core/vehicle breakdown behind the verdict is recomputable and would only
// bloat every excerpt subdocument.
function annotateSourceDomains(excerpts) {
  if (!Array.isArray(excerpts) || excerpts.length === 0) return [];
  return excerpts.map((excerpt) => ({
    ...excerpt,
    sourceDomains: analyzeDomains(excerpt.text).map(({ name, score, literal }) => ({
      name,
      score,
      literal,
    })),
  }));
}

module.exports = {
  analyzeDomains,
  annotateSourceDomains,
  domainUsage,
  usesDomainFiguratively,
  figurativeDomains,
  literalDomains,
  dominantFigurativeDomain,
  dominantLiteralDomain,
  SOURCE_DOMAINS,
  DOMAIN_BY_NAME,
  DOMAIN_MIN,
  CORE_MIN,
};
