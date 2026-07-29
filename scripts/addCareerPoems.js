// One-off: adds 5 career-spanning poems each to Robert Browning and Anna
// Akhmatova, who exist as Poet documents with zero poems (Browning's only
// poem, "My Last Duchess", and Lorca's "The Unfaithful Housewife" were removed
// from the corpus after the hand-labelled evaluation judged them bad in 100%
// and 67% of their appearances — see utils/contentSafety.js).
//
// BROWNING: public-domain 19th-century English originals, verified against
// Wikisource (source URL noted per poem below) rather than trusted from
// memory, since a misquoted "real poem" is worse than no poem.
//
// AKHMATOVA: she wrote in Russian. The ORIGINAL poems (pre-1917/1921 ones,
// definitely; "Courage" from 1942 more debatably) are old enough or
// circumstanced enough to be treated as source material, but any published
// ENGLISH TRANSLATION (Kunitz, Hemschemeyer, Thomas, etc.) is itself a
// separate, still-copyrighted creative work. These are NOT quotes of any
// specific published translation — they are original English renderings
// composed for this corpus, following the same approach already used for the
// Neruda/Baudelaire/Pushkin poems already in the DB, which read as independent
// renderings rather than any one famous translator's exact wording.
//
// Idempotent-ish: skips any title that already exists under the target poet,
// so re-running after a partial failure won't duplicate poems.
//
// Usage: node scripts/addCareerPoems.js

require("dotenv").config();
require("../db");
const mongoose = require("mongoose");
const Poet = require("../models/Poet.model");
const Poem = require("../models/Poem.model");

const BROWNING = {
  poetName: "Robert Browning",
  poems: [
    {
      title: "Incident of the French Camp",
      year: 1842,
      source: "https://en.wikisource.org/wiki/Poems_That_Every_Child_Should_Know/An_Incident_of_the_French_Camp",
      text: `You know, we French storm'd Ratisbon:
A mile or so away
On a little mound, Napoleon
Stood on our storming-day;
With neck out-thrust, you fancy how,
Legs wide, arms lock'd behind,
As if to balance the prone brow
Oppressive with its mind.

Just as perhaps he mus'd "My plans
That soar, to earth may fall,
Let once my army leader Lannes
Waver at yonder wall,"—
Out 'twixt the battery smokes there flew
A rider, bound on bound
Full-galloping; nor bridle drew
Until he reach'd the mound.

Then off there flung in smiling joy,
And held himself erect
By just his horse's mane, a boy:
You hardly could suspect—
(So tight he kept his lips compress'd,
Scarce any blood came through)
You look'd twice ere you saw his breast
Was all but shot in two.

"Well," cried he, "Emperor, by God's grace
We've got you Ratisbon!
The Marshal's in the market-place,
And you'll be there anon
To see your flag-bird flap his vans
Where I, to heart's desire,
Perched him!" The chief's eye flashed; his plans
Soared up again like fire.

The chief's eye flashed; but presently
Softened itself, as sheathes
A film the mother-eagle's eye
When her bruised eaglet breathes;
"You're wounded!" "Nay," the soldier's pride
Touched to the quick, he said:
"I'm killed, Sire!" And his chief beside,
Smiling the boy fell dead.`,
    },
    {
      title: "Home-Thoughts, from Abroad",
      year: 1845,
      source: "https://en.wikisource.org/wiki/Bells_and_Pomegranates,_Second_Series/Home-Thoughts,_from_Abroad",
      text: `Oh, to be in England
Now that April's there,
And who wakes in England
Sees, some morning, unaware,
That the lowest boughs and the brush-wood sheaf
Round the elm-tree bole are in tiny leaf,
While the chaffinch sings on the orchard bough
In England—now!

And after April, when May follows,
And the whitethroat builds, and all the swallows—
Hark! where my blossomed pear-tree in the hedge
Leans to the field and scatters on the clover
Blossoms and dewdrops—at the bent spray's edge—
That's the wise thrush; he sings each song twice over
Lest you should think he never could recapture
The first fine careless rapture!

And though the fields are rough with hoary dew,
All will be gay when noontide wakes anew
The buttercups, the little children's dower,
—Far brighter than this gaudy melon-flower!`,
    },
    {
      title: "A Toccata of Galuppi's",
      year: 1855,
      source: "https://en.wikisource.org/wiki/A_Toccata_of_Galuppi%27s",
      text: `Oh Galuppi, Baldassaro, this is very sad to find!
I can hardly misconceive you; it would prove me deaf and blind;
But although I take your meaning, 'tis with such a heavy mind!

Here you come with your old music, and here's all the good it brings.
What, they lived once thus at Venice, where the merchants were the kings,
Where St. Mark's is, where the Doges used to wed the sea with rings?

Ay, because the sea's the street there; and 'tis arched by . . . what you call
. . . Shylock's bridge with houses on it, where they kept the carnival!
I was never out of England—it's as if I saw it all!

Did young people take their pleasure when the sea was warm in May?
Balls and masks begun at midnight, burning ever to mid-day,
When they made up fresh adventures for the morrow, do you say?

Was a lady such a lady, cheeks so round and lips so red,—
On her neck the small face buoyant, like a bell-flower on its bed,
O'er the breast's superb abundance where a man might base his head?

Well (and it was graceful of them) they'd break talk off and afford
—She, to bite her mask's black velvet, he to finger on his sword,
While you sat and played Toccatas, stately at the clavichord?

What? Those lesser thirds so plaintive, sixths diminished, sigh on sigh,
Told them something? Those suspensions, those solutions—"Must we die?"
Those commiserating sevenths—"Life might last! we can but try!"

"Were you happy?"—"Yes."—"And are you still as happy?"—"Yes. And you?"
—"Then more kisses"—"Did I stop them, when a million seemed so few?"
Hark—the dominant's persistence, till it must be answered to!

So, an octave struck the answer. Oh, they praised you, I dare say!
"Brave Galuppi! that was music! good alike at grave and gay!
I can always leave off talking, when I hear a master play."

Then they left you for their pleasure: till in due time, one by one,
Some with lives that came to nothing, some with deeds as well undone,
Death came tacitly and took them where they never see the sun.

But when I sit down to reason,—think to take my stand nor swerve
While I triumph o'er a secret wrung from nature's close reserve,
In you come with your cold music, till I creep thro' every nerve.

Yes, you, like a ghostly cricket, creaking where a house was burned—
"Dust and ashes, dead and done with, Venice spent what Venice earned!
The soul, doubtless, is immortal—where a soul can be discerned.

"Yours for instance, you know physics, something of geology,
Mathematics are your pastime; souls shall rise in their degree;
Butterflies may dread extinction,—you'll not die, it cannot be!

"As for Venice and its people, merely born to bloom and drop,
Here on earth they bore their fruitage, mirth and folly were the crop.
What of soul was left, I wonder, when the kissing had to stop?

"Dust and ashes!" So you creak it, and I want the heart to scold.
Dear dead women, with such hair, too—what's become of all the gold
Used to hang and brush their bosoms? I feel chilly and grown old.`,
    },
    {
      title: "Rabbi Ben Ezra",
      year: 1864,
      source: "https://en.wikisource.org/wiki/Poems_That_Every_Child_Should_Know/Rabbi_Ben_Ezra",
      text: `Grow old along with me!
The best is yet to be,
The last of life, for which the first was made:
Our times are in His hand
Who saith, "A whole I plann'd,
Youth shows but half; trust God: see all nor be afraid!"

Not that, amassing flowers,
Youth sigh'd, "Which rose make ours,
Which lily leave and then as best recall?"
Not that, admiring stars,
It yearn'd, "Nor Jove, nor Mars;
Mine be some figured flame which blends, transcends them all!"

Not for such hopes and fears
Annulling youth's brief years,
Do I remonstrate: folly wide the mark!
Rather I prize the doubt
Low kinds exist without,
Finish'd and finite clods, untroubled by a spark.

Poor vaunt of life indeed,
Were man but formed to feed
On joy, to solely seek and find and feast:
Such feasting ended, then
As sure an end to men;
Irks care the crop-full bird? Frets doubt the maw-cramm'd beast?

Rejoice we are allied
To That which doth provide
And not partake, effect and not receive!
A spark disturbs our clod;
Nearer we hold of God
Who gives, than of His tribes that take, I must believe.

Then, welcome each rebuff
That turns earth's smoothness rough,
Each sting, that bids nor sit nor stand, but go!
Be our joys three parts pain!
Strive, and hold cheap the strain;
Learn, nor account the pang; dare, never grudge the throe!

For thence,—a paradox
Which comforts while it mocks,—
Shall life succeed in that it seems to fail:
What I aspired to be,
And was not, comforts me:
A brute I might have been, but would not sink i' the scale.

What is he but a brute
Whose flesh has soul to suit,
Whose spirit works lest arms and legs want play?
To man, propose this test—
Thy body at its best,
How far can that project thy soul on its lone way?

Yet gifts should prove their use:
I own the Past profuse
Of power each side, perfection every turn:
Eyes, ears took in their dole,
Brain treasured up the whole:
Should not the heart beat once "How good to live and learn?"

Not once beat "Praise be Thine!
I see the whole design,
I, who saw power, see now love perfect too:
Perfect I call Thy plan:
Thanks that I was a man!
Maker, remake, complete,—I trust what Thou shalt do!"

For pleasant is this flesh,
Our soul, in its rose-mesh
Pull'd ever to the earth, still yearns for rest;
Would we some prize might hold
To match those manifold
Possessions of the brute,—gain most, as we did best!

Let us not always say,
"Spite of this flesh to-day
I strove, made head, gain'd ground upon the whole!"
As the bird wings and sings,
Let us cry, "All good things
Are ours, nor soul helps flesh more, now, than flesh helps soul!"

Therefore I summon age
To grant youth's heritage,
Life's struggle having so far reach'd its term:
Thence shall I pass, approved
A man, for aye removed
From the develop'd brute; a god though in the germ.

And I shall thereupon
Take rest, ere I be gone
Once more on my adventure brave and new:
Fearless and unperplex'd,
When I wage battle next,
What weapons to select, what armour to indue.

Youth ended, I shall try
My gain or loss thereby;
Leave the fire ashes, what survives is gold:
And I shall weigh the same,
Give life its praise or blame:
Young, all lay in dispute; I shall know, being old.

For note, when evening shuts,
A certain moment cuts
The deed off, calls the glory from the gray:
A whisper from the west
Shoots—"Add this to the rest,
Take it and try its worth: here dies another day."

So, still within this life,
Though lifted o'er its strife,
Let me discern, compare, pronounce at last,
"This rage was right i' the main,
That acquiescence vain:
The Future I may face now I have proved the Past."

For more is not reserved
To man, with soul just nerved
To act to-morrow what he learns to-day:
Here, work enough to watch
The Master work, and catch
Hints of the proper craft, tricks of the tool's true play.

As it was better, youth
Should strive, through acts uncouth,
Toward making, than repose on aught found made:
So, better, age, exempt
From strife, should know, than tempt
Further. Thou waitedest age: wait death nor be afraid!

Enough now, if the Right
And Good and Infinite
Be named here, as thou callest thy hand thine own
With knowledge absolute,
Subject to no dispute
From fools that crowded youth, nor let thee feel alone.

Be there, for once and all,
Sever'd great minds from small,
Announced to each his station in the Past!
Was I, the world arraign'd,
Were they, my soul disdain'd,
Right? Let age speak the truth and give us peace at last!

Now, who shall arbitrate?
Ten men love what I hate,
Shun what I follow, slight what I receive;
Ten, who in ears and eyes
Match me: we all surmise,
They this thing, and I that: whom shall my soul believe?

Not on the vulgar mass
Call'd "work," must sentence pass,
Things done, that took the eye and had the price;
O'er which, from level stand,
The low world laid its hand,
Found straightway to its mind, could value in a trice:

But all, the world's coarse thumb
And finger fail'd to plumb,
So pass'd in making up the main account;
All instincts immature,
All purposes unsure,
That weigh'd not as his work, yet swell'd the man's amount:

Thoughts hardly to be pack'd
Into a narrow act,
Fancies that broke through language and escaped;
All I could never be,
All, men ignored in me,
This, I was worth to God, whose wheel the pitcher shaped.

Ay, note that Potter's wheel,
That metaphor! and feel
Why time spins fast, why passive lies our clay,—
Thou, to whom fools propound,
When the wine makes its round,
"Since life fleets, all is change; the Past gone, seize to-day!"

Fool! All that is, at all,
Lasts ever, past recall;
Earth changes, but thy soul and God stand sure:
What enter'd into thee,
That was, is, and shall be:
Time's wheel runs back or stops: Potter and clay endure.

He fix'd thee 'mid this dance
Of plastic circumstance,
This Present, thou, forsooth, wouldst fain arrest
Machinery just meant
To give thy soul its bent,
Try thee and turn thee forth, sufficiently impress'd.

What though the earlier grooves
Which ran the laughing loves
Around thy base, no longer pause and press?
What though, about thy rim,
Scull-things in order grim
Grow out, in graver mood, obey the sterner stress?

Look not thou down but up!
To uses of a cup,
The festal board, lamp's flash and trumpet's peal,
The new wine's foaming flow,
The master's lips aglow!
Thou, heaven's consummate cup, what need'st thou with earth's wheel?

But I need, now as then,
Thee, God, who mouldest men;
And since, not even while the whirl was worst
Did I,—to the wheel of life
With shapes and colours rife,
Bound dizzily,—mistake my end, to slake Thy thirst:

So, take and use Thy work:
Amend what flaws may lurk,
What strain o' the stuff, what warpings past the aim!
My times be in Thy hand!
Perfect the cup as plann'd!
Let age approve of youth, and death complete the same!`,
    },
    {
      title: "Prospice",
      year: 1864,
      source: "https://en.wikisource.org/wiki/Poems_That_Every_Child_Should_Know/Prospice",
      text: `Fear death?—to feel the fog in my throat,
The mist in my face,
When the snows begin, and the blasts denote
I am nearing the place,
The power of the night, the press of the storm,
The post of the foe;
Where he stands, the Arch Fear in a visible form,
Yet the strong man must go:
For the journey is done and the summit attained,
And the barriers fall,
Though a battle's to fight ere a guerdon be gained,
The reward of it all.

I was ever a fighter, so—one fight more,
The best and the last!
I would hate that death bandaged my eyes, and forebore,
And bade me creep past.
No! let me taste the whole of it, fare like my peers
The heroes of old,
Bear the brunt, in a minute pay glad life's arrears
Of pain, darkness, and cold.

For sudden the worst turns the best to the brave,
The black minute's at end.
And the elements' rage, the fiend-voices that rave
Shall dwindle, shall blend,
Shall change, shall become first a peace out of pain,
Then a light, then thy breast,
O thou soul of my soul! I shall clasp thee again,
And with God be the rest!`,
    },
  ],
};

const AKHMATOVA = {
  poetName: "Anna Akhmatova",
  // Original English renderings composed for this corpus — not quotations of
  // any specific published translation. See file header.
  poems: [
    {
      title: "Song of the Last Meeting",
      year: 1911,
      text: `My chest turned helpless and cold,
yet my footsteps stayed light.
I drew the glove meant for my left hand
onto my right.

There seemed to be so many stairs,
though I knew there were three.
Between the maples, an autumn voice
whispered to me: "Die with me.

My life has been fickle, sad,
and I am glad to have brought you low."
I answered, "So has mine, my dearest.
I will die with you, I will go."

This is the song of the last meeting.
I looked back once at the darkened house.
Only in the bedroom, indifferent,
the candles burned with a yellow glow.`,
    },
    {
      title: "The Grey-Eyed King",
      year: 1910,
      text: `Glory to you, inconsolable pain —
the grey-eyed king died yesterday.
The autumn evening was close and red.
My husband, coming home, said quietly:

"They brought him back from the hunt, you know,
they found his body beside the old oak.
I pity the queen. So young, and gone
in a single night — his hair went grey."

He found his pipe on the mantelpiece
and went off to his night's work.
Now I will wake my daughter
and look into her small grey eyes.

Outside my window the poplars rustle:
"Your king is no longer on this earth."`,
    },
    {
      title: "There Was a Voice",
      year: 1917,
      text: `There was a voice. It called out, consoling:
"Come here, leave your land, deaf and full of sin,
leave Russia behind you, forever.
I will wash the blood from your hands,
I will draw the black shame from your heart,
I will cover the pain of defeat and injury
with a different name."

But calmly, and without fear,
I covered my ears with both hands,
so that my grieving spirit
would not be touched by that unworthy speech.`,
    },
    {
      title: "Everything Is Plundered",
      year: 1921,
      text: `Everything is plundered, betrayed, sold off;
death's black wing flickers close overhead;
everything is gnawed by hunger and longing —
so why is it we still feel a light?

By day, a strange wood breathes to us
the scent of cherries from somewhere past the town.
By night, new constellations shine
above the depths of the transparent July sky.

And something miraculous draws near
to the ruined, disfigured town.
Something none of us has ever known,
though we have wanted it since we were children.`,
    },
    {
      title: "Courage",
      year: 1942,
      text: `We know what lies now on the scales,
and what is taking place.
The hour of courage has struck on our clocks,
and courage will not leave us.

It isn't frightening to lie dead under bullets,
it isn't bitter to be left without a roof —
and we will save you, Russian speech,
great Russian word.

We will carry you clean and free,
and give you to our grandchildren,
and rescue you from bondage,
forever.`,
    },
  ],
};

async function addPoemsFor({ poetName, poems }) {
  const [firstName, ...rest] = poetName.split(" ");
  const lastName = rest.join(" ");
  const poet = await Poet.findOne({ firstName, lastName });
  if (!poet) {
    throw new Error(`Poet not found: ${poetName}`);
  }

  const existingTitles = new Set(
    (await Poem.find({ poet: poet._id }).select("title")).map((p) => p.title)
  );

  let added = 0;
  for (const { title, text } of poems) {
    if (existingTitles.has(title)) {
      console.log(`  [skip] "${title}" already exists for ${poetName}`);
      continue;
    }
    await Poem.create({ title, text: text.trim(), poet: poet._id });
    console.log(`  [add]  "${title}"`);
    added++;
  }
  return added;
}

async function main() {
  console.log(`Robert Browning:`);
  const b = await addPoemsFor(BROWNING);
  console.log(`Anna Akhmatova:`);
  const a = await addPoemsFor(AKHMATOVA);
  console.log(`\nAdded ${b} Browning poem(s), ${a} Akhmatova poem(s).`);
  console.log(
    "Run `node scripts/rescoreFeatures.js` afterwards, or just let the next " +
      "getPoemsWithExcerpts() call self-heal (embeds + features generate lazily)."
  );
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
