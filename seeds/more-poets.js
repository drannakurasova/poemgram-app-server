require("dotenv").config();
require("../db");
const Poet = require("../models/Poet.model");
const Poem = require("../models/Poem.model");

const poetsData = [
  // ADDITIONAL IMPORTANT POETS
  {
    firstName: "Marina",
    lastName: "Tsvetaeva",
    bornIn: 1892,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/tsvetaeva.jpg",
    poems: [
      {
        title: "I Knew Him",
        text: "I knew him: the slash of a cheekbone,\nThe lash of his eye—dark and tender.\nHe loved me. Those lips did not utter\nWords that another could say.\n\nEach glance held a universe,\nEach word was a bridge to heaven.\nI knew him—that's all that remains,\nAll that the heart can retain."
      },
      {
        title: "Prayer",
        text: "Let me be like a train in the night—\nDark, wild, and rushing through silence.\nLet me leave only echoes behind me,\nLet me be the scream that no one remembers,\nLet me burn like a comet that passes\nAnd leaves only ash in the sky."
      }
    ]
  },
  {
    firstName: "Joseph",
    lastName: "Brodsky",
    bornIn: 1940,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/brodsky.jpg",
    poems: [
      {
        title: "In England",
        text: "The gray colonnade of the English tradition\nStands mute under rain. The Thames\nflows with the same indifference\nit has shown for centuries.\nI am a stranger here,\nbut so is everyone—\neven the stones are exiles\nfrom somewhere else."
      },
      {
        title: "December",
        text: "December. A kind of self-pity\nsprings up from the pavement.\nThe year is dying without dignity.\nSnow falls on the shoulders\nof those who never asked for its weight.\nFriends are scattered like leaves.\nThe heart contracts in the cold,\nbecoming smaller, harder, indifferent."
      }
    ]
  },
  {
    firstName: "Rupi",
    lastName: "Kaur",
    bornIn: 1992,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/rupi.jpg",
    poems: [
      {
        title: "The Sun and Her Flowers",
        text: "you came in like the sun\nburning everything in its path\nthere was so much light\nin the way you held me\nthat i forgot\nwhat shadows\nlooked like"
      },
      {
        title: "Healing",
        text: "my mother told me\nthere are healing powers\nin the way our bodies\nhold each other\nin the way our hearts\nbeat in rhythm\nwhen pressed close enough\nthere is medicine\nin the simple act\nof being known"
      }
    ]
  },

  // NONSENSE POETS
  {
    firstName: "Edward",
    lastName: "Lear",
    bornIn: 1812,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/lear.jpg",
    poems: [
      {
        title: "The Owl and the Pussycat",
        text: "The Owl and the Pussycat went to sea\nIn a beautiful pea green boat,\nThey took some honey, and plenty of money,\nWrapped up in a five pound note.\nThe Owl looked up to the stars above,\nAnd sang to a small guitar,\n'O lovely Pussy! O Pussy my love,\nWhat a beautiful Pussy you are,\nYou are,\nYou are!\nWhat a beautiful Pussy you are!'"
      },
      {
        title: "The Jumblies",
        text: "They went to sea in a Sieve, they did,\nIn a Sieve they went to sea:\nIn spite of all their friends said no!\nIn spite of the Weather and Sea.\nFor they took an onion, some pickle and a spoon,\nA kettle, and a queer-shaped hat.\nBut ever since that day so dark and drear,\nThe Jumblies remain where they sat."
      }
    ]
  },
  {
    firstName: "Lewis",
    lastName: "Carroll",
    bornIn: 1832,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/carroll.jpg",
    poems: [
      {
        title: "Jabberwocky",
        text: "'Twas brillig, and the slithy toves\nDid gyre and gimble in the wabe:\nAll mimsy were the borogoves,\nAnd the mome raths outgrabe.\n\n'Beware the Jabberwock, my son!\nThe jaws that bite, the claws that catch!\nBeware the Jubjub bird, and shun\nThe frumious Bandersnatch!'"
      },
      {
        title: "The Walrus and the Carpenter",
        text: "The sun was shining on the sea,\nShining with all his might:\nHe did his very best to make\nThe billows smooth and bright—\nAnd this was odd, because it was\nThe middle of the night."
      }
    ]
  },
  {
    firstName: "Shel",
    lastName: "Silverstein",
    bornIn: 1930,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/silverstein.jpg",
    poems: [
      {
        title: "Where the Sidewalk Ends",
        text: "There is a place where the sidewalk ends\nAnd before the street begins,\nAnd there the grass grows soft and white,\nAnd there the sun burns crimson bright,\nAnd there the moon-bird rests from his flight\nTo cool in the peppermint wind.\n\nLet us leave this place where the smoke blows black\nAnd the dark street winds and bends.\nPast the pits where the asphalt flowers grow\nWe shall walk with a walk that is measured and slow,\nAnd watch where the chalk-white arrows go\nTo the place where the sidewalk ends."
      },
      {
        title: "Sarah Cynthia Sylvia Stout",
        text: "Sarah Cynthia Sylvia Stout\nWould not take the garbage out!\nShe'd scour the pots and scrub the pans,\nCook the yams and candied yams,\nBut refuse, plain and flat,\nTo take the garbage out—and that\nCaused quite a kerfuffle about."
      }
    ]
  },
  {
    firstName: "Ogden",
    lastName: "Nash",
    bornIn: 1902,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/nash.jpg",
    poems: [
      {
        title: "The Cow",
        text: "The cow is of the bovine ilk;\nOne end is moo, one end is milk."
      },
      {
        title: "A Chemist to His Love",
        text: "I loved you as a chemist loves his gold,\nAs a hunter loves the prey he yet pursues,\nAs sailors love the wind both hot and cold,\nAs the lost love the dusk and evening dews.\nBut now that we are seated side by side,\nThe fire burns low, the song has lost its note—\nI love you with a love so deep and wide\nIt scares me more than drowning in a moat."
      }
    ]
  },
  {
    firstName: "Roald",
    lastName: "Dahl",
    bornIn: 1916,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/dahl.jpg",
    poems: [
      {
        title: "Little Red Riding Hood and the Wolf",
        text: "As soon as Wolf began to feel\nThat he would like a decent meal,\nHe went and knocked upon the door\nOf Grandmother's humble cottage floor.\n'May I come in, dear Madam?' said he.\n'I'm terribly hungry, as you can see.'\nHe said it with a voice so sweet,\nAnd with such courtly, fine technique\nThat Grandma opened up the door,\nWide enough to see him more."
      },
      {
        title: "The Enormous Crocodile",
        text: "She came prowling, she came crawling,\nWith her teeth like a great big rack,\nDown the river she came sliding,\nWith her tail held high on her back,\nShe was looking for a feast today,\nSome tender victim, fresh, and raw,\nAnd she'd wash her down with a great big spray\nFrom the river that she knew."
      }
    ]
  },
  {
    firstName: "e. e.",
    lastName: "cummings",
    bornIn: 1894,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/cummings.jpg",
    poems: [
      {
        title: "i carry your heart with me(i carry it in",
        text: "i carry your heart with me(i carry it in\nmy heart)i am never without it\n(anywhere i go you go,my dear;and whatever is\ndone by only me is your doing,my darling)\ni fear\nno fate(for you are my fate,my sweet)i want\nno world(for beautiful you are my world,my true)"
      },
      {
        title: "r-p-o-p-h-e-s-s-a-g-r",
        text: "r-p-o-p-h-e-s-s-a-g-r\n  a)s w(e loo)k\nupnowgath\n  e\n  r\n    b(e)fr(ai)n\\\\g\n      .gS\n      \\\\A\n      l\n      \\\\(\ndr\n  u\n  m\n    m\n      i\n      n      g\\\\ )"
      }
    ]
  },
  {
    firstName: "Carl",
    lastName: "Sandburg",
    bornIn: 1878,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/sandburg.jpg",
    poems: [
      {
        title: "Fog",
        text: "The fog comes\non little cat feet.\n\nIt sits looking\nover harbor and city\non silent haunches\nand then moves on."
      },
      {
        title: "Chicago",
        text: "Hog Butcher for the World,\nTool Maker, Stacker of Wheat,\nPlayer with Railroads and the Nation's Freight Handler;\nSinging your songs of the Great Plains,\nSinging your songs of Industry and Commerce, of brutal might\nand terrible beauty."
      }
    ]
  }
];

async function seedPoets() {
  try {
    console.log("Starting to seed additional poets...");

    for (const poetData of poetsData) {
      // Create poet
      const newPoet = await Poet.create({
        firstName: poetData.firstName,
        lastName: poetData.lastName,
        bornIn: poetData.bornIn,
        image: poetData.image
      });

      console.log(`Created poet: ${newPoet.firstName} ${newPoet.lastName}`);

      // Create poems for this poet
      for (const poemData of poetData.poems) {
        await Poem.create({
          title: poemData.title,
          text: poemData.text,
          poet: newPoet._id
        });
        console.log(`  - Added poem: ${poemData.title}`);
      }
    }

    console.log("\n✅ Successfully seeded additional poets!");
    process.exit(0);
  } catch (error) {
    console.error("Error seeding poets:", error);
    process.exit(1);
  }
}

seedPoets();
