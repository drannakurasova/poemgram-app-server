// One-time migration: copies Poet, Poem, Pairing, and Suggestion documents
// from the local dev database to a target Atlas database.
//
// Two separate connections, deliberately: `require("../db")` opens the usual
// LOCAL connection every other script in this repo uses (MONGODB_URI, or the
// mongodb://127.0.0.1 fallback) — that's the SOURCE. A second connection, to
// ATLAS_URI, is the DESTINATION. Kept as a distinct env var from MONGODB_URI
// so there is no way to point both sides at the same database by accident.
//
// _id values are preserved on insert rather than left to auto-generate. This
// matters: Pairing.poem and Poem.poet are ObjectId references, and inserting
// with the SAME _ids means those references stay valid with zero remapping.
// Mongoose does not enforce referential integrity at the DB level, so this is
// the only thing keeping the cross-references intact across the copy.
//
// Idempotent per collection: if the Atlas side already has documents in a
// collection, that collection is skipped rather than risking a duplicate-key
// error or a partial double-migration. Delete the collection on the Atlas
// side first (Data Explorer, or `db.poems.deleteMany({})`) to re-run it.
//
// Usage:
//   ATLAS_URI="mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/poemgram-app-server?appName=Cluster0" \
//     node scripts/migrateToAtlas.js

require("dotenv").config();
require("../db"); // LOCAL connection — the source
const mongoose = require("mongoose");

const Poet = require("../models/Poet.model");
const Poem = require("../models/Poem.model");
const Pairing = require("../models/Pairing.model");
const Suggestion = require("../models/Suggestion.model");

const ATLAS_URI = process.env.ATLAS_URI;

// Order doesn't affect correctness (Mongoose refs aren't DB-enforced), but
// this reads naturally: poets before the poems that reference them, poems
// before the pairings that reference them.
const MODELS = [
  { name: "Poet", source: Poet },
  { name: "Poem", source: Poem, selectHidden: "+excerpts" }, // select:false field
  { name: "Pairing", source: Pairing },
  { name: "Suggestion", source: Suggestion },
];

async function main() {
  if (!ATLAS_URI) {
    throw new Error(
      "Set ATLAS_URI (not MONGODB_URI — that's local) to your Atlas connection " +
        "string, with the database name included before the ?, e.g.\n" +
        "  mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/poemgram-app-server?appName=Cluster0"
    );
  }

  const atlasConn = await mongoose.createConnection(ATLAS_URI).asPromise();
  console.log(`Connected to Atlas database: "${atlasConn.name}"\n`);

  const summary = [];

  for (const { name, source, selectHidden } of MODELS) {
    const target = atlasConn.model(name, source.schema);

    const existing = await target.countDocuments();
    if (existing > 0) {
      console.log(`[skip]  ${name}: Atlas already has ${existing} document(s) — not touching it`);
      summary.push({ name, status: "skipped", local: null, atlas: existing });
      continue;
    }

    let query = source.find();
    if (selectHidden) query = query.select(selectHidden);
    const docs = await query.lean();

    if (docs.length === 0) {
      console.log(`[empty] ${name}: 0 documents locally, nothing to migrate`);
      summary.push({ name, status: "empty", local: 0, atlas: 0 });
      continue;
    }

    await target.insertMany(docs, { ordered: true });
    const inserted = await target.countDocuments();
    console.log(`[ok]    ${name}: migrated ${docs.length} document(s)`);
    summary.push({ name, status: "migrated", local: docs.length, atlas: inserted });
  }

  // Referential integrity check on the ATLAS side, mirroring the checks run
  // after every poem edit earlier this session — cheap, and this is exactly
  // the kind of operation that silently drops a reference if something above
  // was skipped inconsistently (e.g. Poem migrated but Poet skipped).
  console.log("\n--- integrity check (Atlas side) ---");
  const AtlasPoet = atlasConn.model("Poet", Poet.schema);
  const AtlasPoem = atlasConn.model("Poem", Poem.schema);
  const AtlasPairing = atlasConn.model("Pairing", Pairing.schema);

  const poetIds = new Set((await AtlasPoet.find().select("_id").lean()).map((p) => String(p._id)));
  const poemIds = new Set((await AtlasPoem.find().select("_id").lean()).map((p) => String(p._id)));

  const orphanPoems = (await AtlasPoem.find().select("_id poet title").lean()).filter(
    (p) => p.poet && !poetIds.has(String(p.poet))
  );
  const orphanPairings = (await AtlasPairing.find().select("_id poem slug").lean()).filter(
    (p) => p.poem && !poemIds.has(String(p.poem))
  );

  console.log(`  poems referencing a missing poet: ${orphanPoems.length}`);
  console.log(`  pairings referencing a missing poem: ${orphanPairings.length}`);
  if (orphanPoems.length || orphanPairings.length) {
    console.log("  ^ non-zero means a partial migration — check the [skip] lines above");
  }

  console.log("\n--- summary ---");
  for (const s of summary) {
    console.log(`  ${s.name.padEnd(12)} ${s.status.padEnd(10)} local=${s.local ?? "-"}  atlas=${s.atlas}`);
  }

  await atlasConn.close();
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
