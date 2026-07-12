require("dotenv").config();
require("../db");
const Poet = require("../models/Poet.model");

const BASE = "https://commons.wikimedia.org/wiki/Special:FilePath/";

const images = [
  // ── ORIGINAL 26 ────────────────────────────────────────────────────────────
  {
    firstName: "Anna",
    lastName: "Akhmatova",
    image: BASE + "Akhmatova_by_Altman.jpeg",
  },
  {
    firstName: "George",
    lastName: "Byron",
    image: BASE + "George_Gordon_Byron,_6th_Baron_Byron_by_Richard_Westall.jpg",
  },
  {
    firstName: "Percy",
    lastName: "Shelley",
    image: BASE + "Portrait_of_Percy_Bysshe_Shelley_by_Curran,_1819.jpg",
  },
  {
    firstName: "Thomas Stearns",
    lastName: "Eliot",
    image: BASE + "T.S._Eliot,_1923.JPG",
  },
  {
    firstName: "Emily",
    lastName: "Dickinson",
    image: BASE + "Emily_Dickinson_daguerreotype.jpg",
  },
  {
    firstName: "William",
    lastName: "Shakespeare",
    image: BASE + "William_Shakespeare_Chandos_Portrait.jpg",
  },
  {
    firstName: "Federico Garcia",
    lastName: "Lorca",
    image: BASE + "Federico_Garc%C3%ADa_Lorca_1989_Albania_stamp.jpg",
  },
  {
    firstName: "William",
    lastName: "Blake",
    image: BASE + "William_Blake_by_Thomas_Phillips.jpg",
  },
  {
    firstName: "Elizabeth Barrett",
    lastName: "Browning",
    image: BASE + "Elizabeth_Barrett_Browning_by_Michele_Gordigiani_1858.jpg",
  },
  {
    firstName: "Robert",
    lastName: "Browning",
    image: BASE + "Robert_Browning_by_Rudolph_Lehmann.jpg",
  },
  {
    firstName: "William",
    lastName: "Wordsworth",
    image: BASE + "Wordsworth_on_Helvellyn_by_Benjamin_Robert_Haydon.jpg",
  },
  {
    firstName: "John",
    lastName: "Keats",
    image: BASE + "John_Keats,_portrait_by_Joseph_Severn.jpg",
  },
  {
    firstName: "Edgar Allan",
    lastName: "Poe",
    image: BASE + "Edgar_Allan_Poe_by_Samuel_S_Osgood,_1845.png",
  },
  {
    firstName: "Henry Wadsworth",
    lastName: "Longfellow",
    image:
      BASE +
      "Henry_Wadsworth_Longfellow_by_Ernest_Longfellow,_1876_(34041abb-5d59-4cf4-a648-df11e06adae8).jpg",
  },
  {
    firstName: "Rupert",
    lastName: "Brooke",
    image: BASE + "Rupert_Brooke.jpg",
  },
  {
    firstName: "Stephen",
    lastName: "Crane",
    image: BASE + "Stephen_Crane_c1895.png",
  },
  {
    firstName: "Thomas",
    lastName: "Hood",
    image: BASE + "Thomas_Hood_from_NPG.jpg",
  },
  {
    firstName: "Walt",
    lastName: "Whitman",
    image: BASE + "Walt_Whitman,_steel_engraving,_July_1854.jpg",
  },
  {
    firstName: "Alfred",
    lastName: "Tennyson",
    image:
      BASE + "Alfred_Tennyson,_1st_Baron_Tennyson_by_George_Frederic_Watts.jpg",
  },
  {
    firstName: "Christina",
    lastName: "Rossetti",
    image: BASE + "Dante_Gabriel_Rossetti_-_Christina_Rossetti_(1877).jpg",
  },
  {
    firstName: "Robert",
    lastName: "Burns",
    image:
      BASE +
      "Alexander_Nasmyth_-_Robert_Burns,_1759_-_1796._Poet_-_Google_Art_Project.jpg",
  },
  {
    firstName: "Paul Laurence",
    lastName: "Dunbar",
    image: BASE + "Paul_Laurence_Dunbar_1903.png",
  },
  {
    firstName: "William Ernest",
    lastName: "Henley",
    image: BASE + "William_Ernest_Henley_Vanity_Fair_1892.jpg",
  },
  {
    firstName: "Emma",
    lastName: "Lazarus",
    image: BASE + "Emma_Lazarus.jpg",
  },
  {
    firstName: "Wilfred",
    lastName: "Owen",
    image: BASE + "Wilfred_Owen.png",
  },
  {
    firstName: "William Cullen",
    lastName: "Bryant",
    image: BASE + "Portrait_of_William_Cullen_Bryant.jpg",
  },

  // ── FIRST BATCH OF 30 ─────────────────────────────────────────────────────
  {
    firstName: "Sappho",
    lastName: "of Lesbos",
    image: BASE + "1877_Charles_Mengin_-_Sappho.jpg",
  },
  {
    firstName: "Murasaki",
    lastName: "Shikibu",
    image:
      BASE +
      "Tosa_Mitsuoki%E2%80%94Portrait_of_Murasaki_Shikibu.jpg",
  },
  {
    firstName: "Sor Juana Inés",
    lastName: "de la Cruz",
    image: BASE + "Sor_Juana_by_Miguel_Cabrera.png",
  },
  {
    firstName: "Phillis",
    lastName: "Wheatley",
    image: BASE + "Phillis_Wheatley_frontispiece.jpg",
  },
  {
    firstName: "Charlotte",
    lastName: "Brontë",
    image: BASE + "Charlotte_Bronte_by_George_Richmond.jpg",
  },
  {
    firstName: "Maya",
    lastName: "Angelou",
    image: BASE + "Portrait_photograph_of_Maya_Angelou,_c._1955.jpg",
  },
  {
    firstName: "Sylvia",
    lastName: "Plath",
    image: BASE + "Sylvia_Plath.jpg",
  },
  {
    firstName: "Audre",
    lastName: "Lorde",
    image: BASE + "Audre_Lorde.jpg",
  },
  {
    firstName: "Joy",
    lastName: "Harjo",
    image: BASE + "Joy_Harjo.jpg",
  },
  {
    firstName: "Yoko",
    lastName: "Tawada",
    image: BASE + "Yoko_Tawada_(2022).jpg",
  },
  {
    firstName: "Ovid",
    lastName: "Publius Ovidius Naso",
    image: BASE + "Ovid_by_an_anonymous_sculptor.jpg",
  },
  {
    firstName: "Li",
    lastName: "Bai",
    image: BASE + "Liang_Kai_-_Li_Bai_Strolling.jpg",
  },
  {
    firstName: "Dante",
    lastName: "Alighieri",
    image: BASE + "Sandro_Botticelli_-_Ritratto_di_Dante_Alighieri.jpg",
  },
  {
    firstName: "Francesco",
    lastName: "Petrarch",
    image: BASE + "Petrarch_by_Bargilla.jpg",
  },
  {
    firstName: "Miguel",
    lastName: "de Cervantes",
    image: BASE + "Cervantes_J%C3%A1uregui.jpg",
  },
  {
    firstName: "John",
    lastName: "Donne",
    image: BASE + "John_Donne_by_Isaac_Oliver.jpg",
  },
  {
    firstName: "Matsuo",
    lastName: "Bashō",
    image: BASE + "Basho_by_Hokusai-small.jpg",
  },
  {
    firstName: "Johann Wolfgang",
    lastName: "Goethe",
    image:
      BASE +
      "Johann_Heinrich_Wilhelm_Tischbein_-_Goethe_in_der_roemischen_Campagna.jpg",
  },
  {
    firstName: "Alexander",
    lastName: "Pushkin",
    image: BASE + "Kiprensky_Pushkin.jpg",
  },
  {
    firstName: "Charles",
    lastName: "Baudelaire",
    image: BASE + "Baudelaire_en_1844_par_%C3%89mile_Deroy.jpg",
  },
  {
    firstName: "Victor",
    lastName: "Hugo",
    image: BASE + "F%C3%A9lix_Vallotton,_1902_-_Victor_Hugo.jpg",
  },
  {
    firstName: "José",
    lastName: "Martí",
    image: BASE + "Dibujo_de_Jos%C3%A9_Mart%C3%AD,_1895.jpg",
  },
  {
    firstName: "Pablo",
    lastName: "Neruda",
    image: BASE + "Pablo_Neruda_1963.jpg",
  },
  {
    firstName: "Aimé",
    lastName: "Césaire",
    image: BASE + "Aime_Cesaire_2003.jpg",
  },
  {
    firstName: "W. H.",
    lastName: "Auden",
    image: BASE + "W._H._Auden_(1956_press_photo).jpg",
  },
  {
    firstName: "Samuel",
    lastName: "Beckett",
    image: BASE + "Samuel_Beckett_DCP_1341.JPG",
  },
  {
    firstName: "Seamus",
    lastName: "Heaney",
    image: BASE + "Seamus_Heaney.jpg",
  },
  {
    firstName: "Derek",
    lastName: "Walcott",
    image: BASE + "Derek_Walcott.jpg",
  },
  {
    firstName: "Mahmoud",
    lastName: "Darwish",
    image: BASE + "Mahmoud_Darwish.jpg",
  },
  {
    firstName: "Adam",
    lastName: "Zagajewski",
    image: BASE + "Adam_Zagajewski.jpg",
  },

  // ── MORE POETS ─────────────────────────────────────────────────────────────
  {
    firstName: "Marina",
    lastName: "Tsvetaeva",
    image: BASE + "%D0%95%D0%BB%D0%B8%D0%B7%D0%B0%D0%B2%D0%B5%D1%82%D0%B0_%D0%9A%D1%80%D1%83%D0%B3%D0%BB%D0%B8%D0%BA%D0%BE%D0%B2%D0%B0._%D0%9C%D0%B0%D1%80%D0%B8%D0%BD%D0%B0_%D0%A6%D0%B2%D0%B5%D1%82%D0%B0%D0%B5%D0%B2%D0%B0._1922.jpg",
  },
  {
    firstName: "Joseph",
    lastName: "Brodsky",
    image: BASE + "%D0%9F%D0%BE%D1%87%D1%82%D0%BE%D0%B2%D0%B0%D1%8F_%D0%BC%D0%B0%D1%80%D0%BA%D0%B0_%D1%81_%D0%BF%D0%BE%D1%80%D1%82%D1%80%D0%B5%D1%82%D0%BE%D0%BC_%D0%98.%D0%90._%D0%91%D1%80%D0%BE%D0%B4%D1%81%D0%BA%D0%BE%D0%B3%D0%BE._2015_%D0%B3%D0%BE%D0%B4.jpg",
  },
  {
    firstName: "Rupi",
    lastName: "Kaur",
    image: BASE + "Rupi_Kaur_by_Baljit_Singh.jpg",
  },
  {
    firstName: "Edward",
    lastName: "Lear",
    image: BASE + "Edward_Lear_self-caricature.jpg",
  },
  {
    firstName: "Lewis",
    lastName: "Carroll",
    image: BASE + "Herkomer,_Carroll.jpg",
  },
  {
    firstName: "Shel",
    lastName: "Silverstein",
    image: BASE + "Portrait_of_Shel_Silverstein_in_c._1964_by_Jerry_Yulsman.jpg",
  },
  {
    firstName: "Ogden",
    lastName: "Nash",
    image: BASE + "Ogden_Nash_Dagmar_Masquerade_Party_1955_(cropped).jpg",
  },
  {
    firstName: "Roald",
    lastName: "Dahl",
    image: BASE + "Roald_Dahl.jpg",
  },
  {
    firstName: "e. e.",
    lastName: "cummings",
    image: BASE + "EECummings_pd4.jpg",
  },
  {
    firstName: "Carl",
    lastName: "Sandburg",
    image: BASE + "Carl_Sandburg_by_H._J._Turner.png",
  },
];

async function updateImages() {
  console.log("Updating poet images...\n");

  let updated = 0;
  let notFound = 0;

  for (const entry of images) {
    const poet = await Poet.findOneAndUpdate(
      { firstName: entry.firstName, lastName: entry.lastName },
      { image: entry.image },
      { new: true }
    );

    if (poet) {
      console.log(`✅ Updated: ${entry.firstName} ${entry.lastName}`);
      updated++;
    } else {
      console.log(`❌ Not found: ${entry.firstName} ${entry.lastName}`);
      notFound++;
    }
  }

  console.log(`\nUpdated: ${updated} | Not found: ${notFound}`);
  process.exit(0);
}

updateImages().catch((err) => {
  console.error(err);
  process.exit(1);
});
