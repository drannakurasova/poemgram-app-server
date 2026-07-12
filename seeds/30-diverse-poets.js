require("dotenv").config();
require("../db");
const Poet = require("../models/Poet.model");
const Poem = require("../models/Poem.model");

const poetsData = [
  // FEMALE POETS (10)
  {
    firstName: "Sappho",
    lastName: "of Lesbos",
    bornIn: -630,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/sappho.jpg",
    poems: [
      {
        title: "Fragment 31: He is more than a hero",
        text: "He is more than a hero\nHe is a god and king,\nCompared to him the proudest king\nIs but a thing of naught."
      },
      {
        title: "Fragment 1: Immortal Aphrodite",
        text: "Immortal Aphrodite of the fair throne,\nChild of Zeus, weaver of wiles, I pray thee\nBreak not my spirit with heartache and anguish,\nO Queen."
      }
    ]
  },
  {
    firstName: "Murasaki",
    lastName: "Shikibu",
    bornIn: 978,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/murasaki.jpg",
    poems: [
      {
        title: "In the twilight",
        text: "In the twilight\nOf the spring garden,\nA girl walks among\nThe blossoms—her robe\nIs the color of dawn."
      },
      {
        title: "Watching the Moon",
        text: "The moon rises above\nThe dark cypress trees.\nWho knows in this world\nWhether we meet again?\nTodayI saw your face."
      }
    ]
  },
  {
    firstName: "Sor Juana Inés",
    lastName: "de la Cruz",
    bornIn: 1651,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/sorjuana.jpg",
    poems: [
      {
        title: "This Whole House I Have Made a Poesy",
        text: "This whole house I have made a poesy;\nAnd a new Daedalus, with subtle skill,\nAll architecture now that is my will.\nHere Pallas teaches us philosophy."
      },
      {
        title: "A Man's Nonsense",
        text: "Stupid men, who will accuse\nWoman with no reason used,\nSee you not you are the cause\nOf the very ill you bruise?"
      }
    ]
  },
  {
    firstName: "Phillis",
    lastName: "Wheatley",
    bornIn: 1753,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/phillis.jpg",
    poems: [
      {
        title: "On Being Brought from Africa to America",
        text: "Twas mercy brought me from my Pagan land,\nTaught my benighted soul to understand\nThat there's a God, that there's a Saviour too:\nOnce I redemption neither sought nor knew."
      },
      {
        title: "To the University of Cambridge",
        text: "While an intrinsic ardor prompts to write,\nThe muses promise to assist my pen;\nTwas not long since I left my native shore\nThe land of errors, and Egyptian gloom."
      }
    ]
  },
  {
    firstName: "Charlotte",
    lastName: "Brontë",
    bornIn: 1816,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/charlotte.jpg",
    poems: [
      {
        title: "He Did Not Raise His Eyes",
        text: "He did not raise his eyes upon her face;\nYet he spoke gently, rising from his place—\n'I only heard that you had left the sphere\nOf common life—had quitted all to here.'"
      },
      {
        title: "Passion",
        text: "Some have won a wild delight,\nBy daring wilds that culture shuns;\nSome have sought an arctic night,\nFor the morn of arctic suns."
      }
    ]
  },
  {
    firstName: "Maya",
    lastName: "Angelou",
    bornIn: 1928,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/maya.jpg",
    poems: [
      {
        title: "Still I Rise",
        text: "You may write me down in history\nWith your bitter, twisted lies,\nYou may trod me in the very dirt\nBut still, like dust, I'll rise.\n\nDoes it disturb you that I dance like I've got diamonds\nAt the meeting of my thighs?"
      },
      {
        title: "Phenomenal Woman",
        text: "I'm a woman\nPhenomenally.\nPhenomenal woman,\nThat's me.\n\nI walk into a room\nJust as cool as you please,\nAnd to a man,\nThe fellas stand or\nFall down on their knees."
      }
    ]
  },
  {
    firstName: "Sylvia",
    lastName: "Plath",
    bornIn: 1932,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/sylvia.jpg",
    poems: [
      {
        title: "Mad Girl's Love Song",
        text: "I shut my eyes and all the world drops dead;\nI lift my lids and all is born again.\n(I think I made you up inside my head.)\n\nThe moon was but a chin: soon it had grown\nThe sky went out and in like an eye opening."
      },
      {
        title: "Metaphors",
        text: "I'm a riddle in nine syllables,\nAn elephant, a ponderous house,\nA melon strolling on two tendrils.\nO red fruit, ivory, fine timbers!\nThis loaf's big with its yeasty rising.\nMoney's new-minted in this fat purse.\nI'm a means, a stage, a cow in calf."
      }
    ]
  },
  {
    firstName: "Audre",
    lastName: "Lorde",
    bornIn: 1934,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/audre.jpg",
    poems: [
      {
        title: "Uses of the Erotic",
        text: "The erotic is a resource within each of us that lies in a deeply female and spiritual plane, firmly rooted in the power of our unexpressed or unrecognized feeling. In order to perpetuate itself, every oppression must corrupt or distort those various sources of power within the culture of the oppressed that provide energy for change."
      },
      {
        title: "A Litany for Survival",
        text: "For those of us who live at the shoreline\nstanding upon the constant edges of decision\nceaselessly risking our lives to the hunger\nof a system rearranging us for its use\nthis might not be a matter of passion."
      }
    ]
  },
  {
    firstName: "Joy",
    lastName: "Harjo",
    bornIn: 1951,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/joy.jpg",
    poems: [
      {
        title: "She Had Some Horses",
        text: "She had horses who were bodies of sand.\nShe had horses who were maps drawn of blood.\nShe had horses who were skins of ocean water.\nShe had horses who were the blue air of sky.\nShe had horses who were fur and teeth.\nShe had horses who were clay and would break."
      },
      {
        title: "For Earth's Grandsons",
        text: "Tell them that we have heard their crying,\nTell them that we have answered the bell.\nTell them that we have danced in the fire,\nTell them that we have kept the faith."
      }
    ]
  },
  {
    firstName: "Yoko",
    lastName: "Tawada",
    bornIn: 1960,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/yoko.jpg",
    poems: [
      {
        title: "Longing for Language",
        text: "The German language wraps around my tongue\nlike a scarf in winter,\nwarm but foreign.\nI dream in Japanese\nbut wake in German.\nMy words are orphans\nsearching for a mother tongue."
      },
      {
        title: "Transformation",
        text: "A butterfly was once a caterpillar.\nNow it speaks a different language.\nIt has forgotten how to crawl.\nIt remembers only flight.\nI too am learning a new way\nof being in this world."
      }
    ]
  },

  // MALE POETS (20)
  {
    firstName: "Ovid",
    lastName: "Publius Ovidius Naso",
    bornIn: -43,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/ovid.jpg",
    poems: [
      {
        title: "Metamorphoses - The Creation",
        text: "Before the ocean was, before the earth was formed,\nBefore the sky stretched over all the world, one chaos held the whole\nOf limitless infinity unified."
      },
      {
        title: "The Art of Love",
        text: "I sing of weapons and a man: his exile was fated\nFirst by the powers above, and cruel\nJuno's remorseless anger held him on the seas."
      }
    ]
  },
  {
    firstName: "Li",
    lastName: "Bai",
    bornIn: 701,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/libai.jpg",
    poems: [
      {
        title: "Drinking Alone Under the Moon",
        text: "A cup of wine, under the flowering trees;\nI drink alone, for no friend is here.\nRaising my cup I beckon the bright moon,\nFor he, with my shadow, will make three men."
      },
      {
        title: "The Road to Shu",
        text: "Beware, O Traveler, the Road to Shu is hard,\nHarder than reaching to the Blue Sky.\nI hear men speak of five noble rulers\nWho passed into the past so long ago."
      }
    ]
  },
  {
    firstName: "Dante",
    lastName: "Alighieri",
    bornIn: 1265,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/dante.jpg",
    poems: [
      {
        title: "Inferno - First Circle",
        text: "In the midway of this our mortal life,\nI found me in a gloomy wood, astray\nGone from the path direct: and e'en to tell\nIt were no easy task, how savage wild\nThat forest, how robust and rough its growth."
      },
      {
        title: "Vita Nuova - Love's Awakening",
        text: "In that book which is my memory,\nOn the first page that is the chapter when\nI first beheld my lady, there I read:\nHere begins a new life."
      }
    ]
  },
  {
    firstName: "Francesco",
    lastName: "Petrarch",
    bornIn: 1304,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/petrarch.jpg",
    poems: [
      {
        title: "To Laura",
        text: "When she moves, all sweetly turns and gazes;\nHer features, noble and serene.\nLight breaks forth from her eyes divine,\nAnd in their gaze the very heavens shine."
      },
      {
        title: "Sonnet 292",
        text: "The eyes that drew from me such fervent praise,\nThe arms, hands, feet, the beauty that did bind\nMe, and the golden curls about confined,\nThe fair face radiating heavenly rays."
      }
    ]
  },
  {
    firstName: "Miguel",
    lastName: "de Cervantes",
    bornIn: 1547,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/cervantes.jpg",
    poems: [
      {
        title: "Epistle to Mateo Vázquez",
        text: "Since Providence disposes all things well,\nWhat mortal dares complain of destiny?\nThe wisest course is to accept all things\nThat come, whether they bring joy or pain."
      },
      {
        title: "Love's Labor",
        text: "To love and serve another soul is hard,\nWhen that dear soul may never know the pain\nThat rends the heart of one who loves in vain."
      }
    ]
  },
  {
    firstName: "John",
    lastName: "Donne",
    bornIn: 1572,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/donne.jpg",
    poems: [
      {
        title: "A Valediction: Forbidding Mourning",
        text: "As virtuous men pass mildly away,\nAnd whisper to their souls to go,\nWhilst some of their sad friends do say\nThe breath goes now, and some say, No."
      },
      {
        title: "No Man Is an Island",
        text: "No man is an island, entire of itself;\nEvery man is a piece of the continent,\nA part of the main;\nIf a clod be washed away by the sea,\nEurope is the less."
      }
    ]
  },
  {
    firstName: "Matsuo",
    lastName: "Bashō",
    bornIn: 1644,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/basho.jpg",
    poems: [
      {
        title: "The Old Silent Pond",
        text: "An old silent pond...\nA frog jumps into the pond,\nSplash! Silence again."
      },
      {
        title: "Winter Solitude",
        text: "In the midst of winter,\nI suddenly knew\nSpringtime in my heart."
      }
    ]
  },
  {
    firstName: "Johann Wolfgang",
    lastName: "Goethe",
    bornIn: 1749,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/goethe.jpg",
    poems: [
      {
        title: "The Erlking",
        text: "Who rides so late through night and wind?\nIt is the father with his child.\nHe holds the boy close in his arm,\nAnd holds him safe and warm."
      },
      {
        title: "Wanderer's Nightsong",
        text: "Over all the mountain tops\nIs peace;\nIn all the treetops\nYou feel\nScarcely a breath;\nThe small birds are silent in the woods.\nWait; soon\nYou too will have rest."
      }
    ]
  },
  {
    firstName: "Alexander",
    lastName: "Pushkin",
    bornIn: 1799,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/pushkin.jpg",
    poems: [
      {
        title: "A Toast",
        text: "A moment! One more moment!\nLet us not yet depart,\nBut linger on this magic night\nThat trembles through my heart."
      },
      {
        title: "To the Poet",
        text: "Heed not the noisy world, O Poet,\nSing your song in silence deep;\nThe soul that feeds on dreams eternal\nSees truths that wake hearts cannot keep."
      }
    ]
  },
  {
    firstName: "Charles",
    lastName: "Baudelaire",
    bornIn: 1821,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/baudelaire.jpg",
    poems: [
      {
        title: "The Flowers of Evil - Beauty",
        text: "I love the beautiful season when the sky rains fire,\nAnd when the air is transformed into a copper-hued atmosphere,\nWhen each ray of light seems to ignite the very soul\nWith mysterious and profound desire."
      },
      {
        title: "Correspondences",
        text: "Nature is a temple where the living columns\nSometimes emit words;\nMan walks there through forests of symbols\nThat watch him with familiar eyes."
      }
    ]
  },
  {
    firstName: "Victor",
    lastName: "Hugo",
    bornIn: 1802,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/hugo.jpg",
    poems: [
      {
        title: "To a Woman",
        text: "Your eyes contain the night; your breasts contain\nThe day; your bosom holds the spring;\nIn your heart all beauty dwells,\nAll the world's light burns bright."
      },
      {
        title: "Autumn Leaves",
        text: "Season of mists and mellow fruitfulness!\nClose bosom-friend of the maturing sun;\nConspiring with him how to load and bless\nWith fruit the vines that round the thatch eves run."
      }
    ]
  },
  {
    firstName: "José",
    lastName: "Martí",
    bornIn: 1853,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/marti.jpg",
    poems: [
      {
        title: "Simple Verses",
        text: "I am a sincere man from where the palm trees grow,\nAnd before I die I want to share my verses from my soul.\nI cultivate a white rose in July and January,\nFor the true friend who gives me his frank hand."
      },
      {
        title: "Two Homelands",
        text: "Two homelands have I: Cuba and the night.\nOr would the night not be, also Cuba?"
      }
    ]
  },
  {
    firstName: "Pablo",
    lastName: "Neruda",
    bornIn: 1904,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/neruda.jpg",
    poems: [
      {
        title: "Tonight I Can Write the Saddest Lines",
        text: "Tonight I can write the saddest lines.\nThe night is broken and the blue stars shiver in the distance.\nThe night is shattered into a thousand pieces.\nSomewhere an invisible bird is singing.\nListen. Listen."
      },
      {
        title: "Love",
        text: "I love you without knowing how, or when, or from where.\nI love you straightforwardly, without complexities or pride;\nSo I love you because I know no other way."
      }
    ]
  },
  {
    firstName: "Aimé",
    lastName: "Césaire",
    bornIn: 1913,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/cesaire.jpg",
    poems: [
      {
        title: "Cahier d'un retour au pays natal",
        text: "At the end of the wee hours...\nI would rediscover the secret of great communications and great combustions.\nI would say strange things.\nI would shout them at the full length of my days.\nMy negritude is not a stone,\nIts deafness hurled against the clamor of the day."
      },
      {
        title: "Ode to Guadeloupe",
        text: "Island of my birth,\nYour beauty haunts my dreams.\nIn the sweetness of your tropical nights,\nI taste freedom."
      }
    ]
  },
  {
    firstName: "W. H.",
    lastName: "Auden",
    bornIn: 1907,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/auden.jpg",
    poems: [
      {
        title: "As I Walked Out One Evening",
        text: "As I walked out one evening,\nWalking down Bristol Street,\nThe crowds upon the pavement\nWere fields of harvest wheat.\n\nAnd down by the brimming river\nLaugh all the lovers passed;\nBesides them on the grass\nLay the piled-up past."
      },
      {
        title: "Stop All the Clocks",
        text: "Stop all the clocks, cut off the telephone,\nPrevent the dog from barking with a juicy bone,\nSilence the pianos and with muffled drum\nBring out the coffin, let the mourners come."
      }
    ]
  },
  {
    firstName: "Samuel",
    lastName: "Beckett",
    bornIn: 1906,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/beckett.jpg",
    poems: [
      {
        title: "Serena",
        text: "Serena the unambitious\nfinds in the eyes of the monster\nthat glane perhaps of humanity which she had despaired\nof finding in the eyes of man."
      },
      {
        title: "Echo's Bones",
        text: "who may tell the tale\nof the old man?\naged he was\nand heavily damaged\nin the nights that were.\nhe lived in a long cave\nwith his cat."
      }
    ]
  },
  {
    firstName: "Seamus",
    lastName: "Heaney",
    bornIn: 1939,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/heaney.jpg",
    poems: [
      {
        title: "Digging",
        text: "Between my finger and my thumb\nThe squat pen rests; snug as a gun.\n\nUnder my window, a clean rasping sound\nWhen the spade sinks into gravelly ground:\nMy father, digging. I look down\n\nTill his straining rump among the flower-beds\nBends low, comes up twenty years away\nStooping in rhythm through potato drills."
      },
      {
        title: "Bogland",
        text: "We have no prairies\nTo slice a big sun at evening—\nEmbattled eye of a druid,\nPower-darkened face.\n\nOur bogs are central and curving,\nThe wet centre is bottomless."
      }
    ]
  },
  {
    firstName: "Derek",
    lastName: "Walcott",
    bornIn: 1930,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/walcott.jpg",
    poems: [
      {
        title: "Love After Love",
        text: "The time will come\nwhen, with elation\nyou will greet yourself arriving\nat your own door, in your own mirror\nand each will smile at the other's welcome."
      },
      {
        title: "A Far Cry from Africa",
        text: "A wind is ruffling the tawny pelt\nof Africa. Kikuyu, spirit of the wind.\nSomeone is dead.\nDancing the juju of a man who's gone.\nA trout skitters. Spotlight it."
      }
    ]
  },
  {
    firstName: "Mahmoud",
    lastName: "Darwish",
    bornIn: 1941,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/darwish.jpg",
    poems: [
      {
        title: "Identity Card",
        text: "Write it down!\nI am an Arab.\nMy ID card number is 50,000.\nMy children number eight.\nThe ninth is coming after a summer.\nWill you be angry?"
      },
      {
        title: "Passport",
        text: "I carry my homeland within me\nlike a passport,\nlike a secret document\nin the folds of my clothes."
      }
    ]
  },
  {
    firstName: "Adam",
    lastName: "Zagajewski",
    bornIn: 1945,
    image: "https://res.cloudinary.com/dsga5cngq/image/upload/v1703860944/Poemgram/zagajewski.jpg",
    poems: [
      {
        title: "Try to Praise the Mutilated World",
        text: "Try to praise the mutilated world.\nRemember June's long days.\nAnd wild strawberries, drops of rose juice on the tongue.\nOn the path toward the shoulder of the little hope\nwalk only the old inklings."
      },
      {
        title: "Self-Portrait",
        text: "I am dust, but I am also dust of an ancient star.\nI am water, but I am also the memory of water.\nI am fire, but I am also the shadow of fire.\nI am nothing, but I am also the eternal return of nothing."
      }
    ]
  }
];

async function seedPoets() {
  try {
    console.log("Starting to seed poets and poems...");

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

    console.log("\n✅ Successfully seeded 30 poets with their poems!");
    process.exit(0);
  } catch (error) {
    console.error("Error seeding poets:", error);
    process.exit(1);
  }
}

seedPoets();
