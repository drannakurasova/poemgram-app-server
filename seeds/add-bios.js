require("dotenv").config();
require("../db");
const Poet = require("../models/Poet.model");

const bios = [
  // ── ORIGINAL 26 ────────────────────────────────────────────────────────────

  {
    firstName: "Anna",
    lastName: "Akhmatova",
    bio: `Anna Akhmatova was born in 1889 near Odessa and grew up to become one of the greatest voices of twentieth-century Russian poetry — not despite the catastrophes she lived through, but because of how unflinchingly she bore witness to them. She was married young, divorced, remarried, widowed; her son was arrested by Stalin's secret police and spent years in the Gulag. For seventeen months she stood in prison queues outside Leningrad's Kresty Prison, waiting for news, and out of that vigil she wrote Requiem — a cycle of poems she and her friends memorised and then burned, circulating only in whispered memory because committing it to paper meant death.\n\nYet Akhmatova was never merely a tragic figure. She was famously beautiful, acutely witty, and commanding in any room she entered. Her early Acmeist poems — precise, sensory, intimate — broke from the vague mysticism fashionable at the time and made readers feel they were overhearing the most private thoughts of a fiercely alive woman. Later, after decades of Soviet censorship and silence, she was celebrated again; in 1965 she received an honorary doctorate from Oxford. She died in 1966, still writing, still formidable.`,
    bioSource: "https://www.poetryfoundation.org/poets/anna-akhmatova",
  },
  {
    firstName: "George",
    lastName: "Byron",
    bio: `George Gordon Byron, the sixth Baron Byron, was born in London in 1788 and spent his life at a heroic and often absurd collision between genius and scandal. Lame from birth, beautiful despite it, and possessed of a satirical intelligence that could strip a room of pretension in a single line, he published Childe Harold's Pilgrimage in 1812 and woke up — in his own memorable phrase — to find himself famous. The poem made Romanticism fashionable and made Byron into its reluctant mascot.\n\nHis personal life was a cascade of affairs, debts, and controversies that eventually made England too hot for him; he left in 1816 and never returned. He settled in Italy, wrote Don Juan — a vast, ironical mock-epic that is probably the funniest serious poem in English — and finally sailed to Greece to join the fight for Greek independence. He died of fever at Missolonghi in 1824, aged thirty-six, and was mourned across Europe as a hero. Byron was genuinely brave, genuinely kind to his friends, genuinely cruel in print, and constitutionally unable to be dull.`,
    bioSource: "https://www.poetryfoundation.org/poets/lord-byron",
  },
  {
    firstName: "Percy",
    lastName: "Shelley",
    bio: `Percy Bysshe Shelley was born in 1792 into a wealthy Sussex family and spent his short life systematically outraging it. Expelled from Oxford for co-writing a pamphlet arguing for atheism, he eloped at nineteen, abandoned his first wife (who drowned herself in the Serpentine), married Mary Godwin, and moved permanently to Italy, where he could be scandalous in a warmer climate. He was also a poet of astonishing lyrical power and an idealist so thoroughgoing that some contemporaries found it maddening.\n\nShelley believed — truly believed — that poetry could change the world, that beauty and justice were the same thing, and that the oppressors of mankind deserved merciless mockery. Ode to the West Wind, Prometheus Unbound, and The Mask of Anarchy (written in furious response to the Peterloo massacre) crackle with this conviction. He drowned in a storm off the Gulf of Spezia in 1822, aged twenty-nine, and was cremated on the beach — his friend Trelawny plucked the heart from the flames. He was infuriating, idealistic, brilliant, and impossible to forget.`,
    bioSource: "https://www.poetryfoundation.org/poets/percy-bysshe-shelley",
  },
  {
    firstName: "Thomas Stearns",
    lastName: "Eliot",
    bio: `T. S. Eliot was born in St. Louis, Missouri, in 1888, educated at Harvard, the Sorbonne, and Oxford, and became the most influential English-language poet of the twentieth century while working as a bank clerk. The Waste Land, published in 1922, broke the mould of what a poem could do — fragmentary, allusive, ventriloquising voices across languages and centuries — and left readers either electrified or bewildered, often both.\n\nEliot was a deeply private, formally precise man: impeccably dressed, quietly sardonic, profoundly serious about tradition. He became a British citizen and converted to Anglo-Catholicism in 1927, surprising those who had read into his poetry only despair. His later work — the Four Quartets — is contemplative, spiritual, and in many ways more nakedly personal than the earlier pyrotechnics. He won the Nobel Prize in 1948 and spent his final years in an unexpectedly happy second marriage, finally, it seems, at peace with the world whose chaos he had catalogued so brilliantly.`,
    bioSource: "https://www.poetryfoundation.org/poets/t-s-eliot",
  },
  {
    firstName: "Emily",
    lastName: "Dickinson",
    bio: `Emily Dickinson was born in Amherst, Massachusetts, in 1830 and in her later years rarely left the house — and yet the 1,800 poems she produced in that stillness contain more psychological terrain than most poets cover in a lifetime of wandering. She dressed only in white, conducted friendships almost entirely by letter, and seems to have been almost entirely unconcerned with publication: fewer than a dozen of her poems appeared in print during her lifetime.\n\nWhat makes Dickinson so startling is that her apparent domesticity — her bees and her garden and her bread-baking — coexists with an absolutely fearless confrontation with death, immortality, and the nature of consciousness. Her slant rhymes and dashes feel modern even now; she was doing formally original things while her neighbours were reading Longfellow. She died in 1886, and her poems were discovered in bundles in her room. Her sister published them, then editors "corrected" them for decades, before scholars finally restored her idiosyncratic punctuation and showed readers what she had actually written.`,
    bioSource: "https://www.poetryfoundation.org/poets/emily-dickinson",
  },
  {
    firstName: "William",
    lastName: "Shakespeare",
    bio: `William Shakespeare was born in Stratford-upon-Avon in 1564, the son of a glover who also served as alderman, and died there in 1616, a prosperous man of property. In between he wrote thirty-seven plays, 154 sonnets, and several longer poems, and became — by any measure — the most performed and quoted writer in human history. He was a practical man of the theatre, an actor and shareholder as well as playwright, and his genius was inseparable from the pressure of performance: lines written to be heard, not read.\n\nThe sonnets, which concern themselves with time, beauty, desire, jealousy, and the consolations of art, reveal a poet of intense and sometimes anguished subjectivity beneath the public dramatist. The identity of the "Fair Youth" and the "Dark Lady" has occupied scholars for centuries. Shakespeare seems to have been content to leave no memoir, no letters, no diary — only the work, dense enough to sustain any number of interpretations and still give back something new.`,
    bioSource: "https://www.poetryfoundation.org/poets/william-shakespeare",
  },
  {
    firstName: "Federico Garcia",
    lastName: "Lorca",
    bio: `Federico García Lorca was born in 1898 in Fuente Vaqueros, Andalusia, and grew up soaked in the music, folklore, and landscapes of southern Spain — the cante jondo of flamenco, the whitewashed walls, the smell of orange blossom and gunpowder. He was a playwright, a musician, and a poet of extraordinary physical immediacy: his images hit you before you understand them, like a chord in a dark room.\n\nLorca was also a gay man in a deeply conservative Catholic country, and the tension between desire and repression runs through everything he wrote. His Romancero gitano (Gypsy Ballads) made him a national celebrity; his New York poems, written during a fellowship at Columbia, are as dislocated and surreal as anything in the American avant-garde. He was shot by Francoist forces in August 1936, at the age of thirty-eight, at the beginning of the Spanish Civil War. His body has never been found. He remains Spain's most beloved and most mourned poet.`,
    bioSource: "https://www.poetryfoundation.org/poets/federico-garcia-lorca",
  },
  {
    firstName: "William",
    lastName: "Blake",
    bio: `William Blake was born in London in 1757 and from childhood reported visions: angels in a tree on Peckham Rye, the prophet Ezekiel sitting under a bush. He never stopped seeing things others did not. A trained engraver, he invented his own method of illuminated printing and produced his books — Songs of Innocence and of Experience, The Marriage of Heaven and Hell, the prophetic books — as complete artistic objects, writing, illustrating, and printing each copy by hand.\n\nBlake was poor, largely ignored during his lifetime, and regarded by some contemporaries as mad. He was also one of the most original thinkers of his era: fiercely anti-authoritarian, anti-war, anti-slavery, anti-Newtonian, suspicious of organised religion while being profoundly mystical. His mythology — Urizen, Los, Albion — is vast and strange and still not fully mapped. He died in 1827 singing hymns, reportedly, in a state of joy. His reputation grew steadily after his death; the Romantics, the Pre-Raphaelites, and eventually the counterculture of the 1960s all claimed him as their own.`,
    bioSource: "https://www.poetryfoundation.org/poets/william-blake",
  },
  {
    firstName: "Elizabeth Barrett",
    lastName: "Browning",
    bio: `Elizabeth Barrett was born in 1806 in Durham, England, into a wealthy family that owed much of its fortune to Jamaican slave plantations — a fact that made her later abolitionist convictions the more pointed. A serious illness in her twenties left her largely bedridden and under the obsessive control of her father, who had forbidden any of his eleven children to marry. She wrote anyway, voluminously, and by the time Robert Browning wrote to praise her work she was already one of the most admired poets in England.\n\nTheir courtship — carried out in letters, then in secret visits — is one of literature's great love stories, all the more so because it required real courage: she was an invalid in her forties, terrified of her father's wrath, and she still climbed into a carriage one September morning in 1846 and eloped. They lived in Florence, happy, productive, and in each other's company almost constantly, until her death in 1861. Her Sonnets from the Portuguese, the sequence she wrote for Browning during their courtship, contains some of the most luminous love poems in the language.`,
    bioSource: "https://www.poetryfoundation.org/poets/elizabeth-barrett-browning",
  },
  {
    firstName: "Robert",
    lastName: "Browning",
    bio: `Robert Browning was born in Camberwell, London, in 1812, the son of a Bank of England clerk with a large personal library and the good sense to let his son read freely in it. Browning educated himself voraciously and developed an early passion for Shelley and Keats, though his own mature voice would be utterly unlike either: dramatic, muscular, often deliberately difficult, and fascinated by the psychology of speakers who are — quietly, sometimes horrifyingly — revealing more about themselves than they know.\n\nHis dramatic monologues — My Last Duchess, Andrea del Sarto, Fra Lippo Lippi — remain the gold standard of the form: compressed novels in verse, the villain or the failure speaking with perfect self-assurance while the reader assembles the real story between the lines. After Elizabeth's death he returned to London, where he was a celebrated and sociable figure, though never again quite the passionate man of the Florentine years. The Ring and the Book, his vast twelve-volume murder narrative told from nine different perspectives, may be the Victorian novel he never wrote.`,
    bioSource: "https://www.poetryfoundation.org/poets/robert-browning",
  },
  {
    firstName: "William",
    lastName: "Wordsworth",
    bio: `William Wordsworth was born in the Lake District in 1770 and the landscape never left him — it became, in a very real sense, the primary subject of his poetry. He walked obsessively; by some estimates he covered 180,000 miles on foot in his lifetime, composing aloud as he went. The poetry he produced on those walks — the spots of time in The Prelude, the luminous stillness of Tintern Abbey — changed what English poetry could be about.\n\nWordsworth and Coleridge together launched English Romanticism with the Lyrical Ballads of 1798, arguing in their famous Preface that poetry should use the real language of real people and find the extraordinary in the ordinary. Wordsworth in his youth was a republican who crossed to France to witness the Revolution and fell in love with a French woman, by whom he had a daughter. By his old age he was a Tory and Poet Laureate, which disappointed many. But the poetry of his middle years — The Prelude above all — remains one of the great accounts of how a human mind is shaped.`,
    bioSource: "https://www.poetryfoundation.org/poets/william-wordsworth",
  },
  {
    firstName: "John",
    lastName: "Keats",
    bio: `John Keats was born in London in 1795, the son of a livery stable manager who died young, leaving his son in the care of a guardian who wanted him to be an apothecary. Keats qualified, then abandoned medicine for poetry — a decision made in the full knowledge that he had very little time. His brother Tom had died of tuberculosis; Keats recognized the same symptoms in himself and pressed on regardless, writing at a pace and a quality that still astonishes.\n\nIn the single year of 1819 he wrote Ode to a Nightingale, Ode on a Grecian Urn, Ode to Melancholy, The Eve of St. Agnes, Lamia, and La Belle Dame sans Merci. This from a man who was coughing blood, nursing his brother, struggling financially, and desperately in love with Fanny Brawne, whom he could not afford to marry. He sailed to Rome for his health in 1820, died in February 1821 at twenty-five, and asked that his gravestone read: "Here lies one whose name was writ in water." His name has not been writ in water.`,
    bioSource: "https://www.poetryfoundation.org/poets/john-keats",
  },
  {
    firstName: "Edgar Allan",
    lastName: "Poe",
    bio: `Edgar Allan Poe was born in Boston in 1809, orphaned by the age of two, raised (though never legally adopted) by the Allan family of Richmond, Virginia, and lived a life of spectacular, self-inflicted disaster that has made him the definitive romantic archetype of the doomed artist. He was expelled from West Point, court-martialled before that, drank ruinously, gambled, feuded with editors, married his thirteen-year-old cousin Virginia, and wrote, in the interstices of all this chaos, some of the most technically perfect and psychologically disturbing poetry and fiction in American literature.\n\nThe Raven made him famous and earned him almost nothing. Annabel Lee, written in the year of his death, is one of the most haunting elegies in the language. Poe was a serious and sophisticated literary critic, a pioneer of both the detective story and the modern short story, and a poet who understood the musical physics of verse with rare precision. He died in Baltimore in 1849, aged forty, found delirious in a gutter, wearing someone else's clothes. The cause of death remains unknown.`,
    bioSource: "https://www.poetryfoundation.org/poets/edgar-allan-poe",
  },
  {
    firstName: "Henry Wadsworth",
    lastName: "Longfellow",
    bio: `Henry Wadsworth Longfellow was born in Portland, Maine, in 1807, studied at Bowdoin alongside Nathaniel Hawthorne, travelled extensively in Europe, and returned to become a professor of modern languages at Harvard — the most popular American poet of the nineteenth century, beloved in parlours from Boston to London. His narrative poems — Evangeline, The Song of Hiawatha, Paul Revere's Ride — gave the young republic myths it could claim as its own.\n\nLongfellow's life contained real grief beneath the domestic comfort: his first wife died after a miscarriage in Rotterdam; his second, Fanny, died in a terrible accident when her dress caught fire in 1861. He threw a rug over her and beat out the flames with his bare hands, but she died the next morning. His beard, which he grew to hide the burns on his face, became one of the most recognizable faces in America. He bore the loss with a stoicism that reads, in his later poetry, as something hard-won rather than easy.`,
    bioSource: "https://www.poetryfoundation.org/poets/henry-wadsworth-longfellow",
  },
  {
    firstName: "Rupert",
    lastName: "Brooke",
    bio: `Rupert Brooke was born in Rugby in 1887 and was, by most accounts, almost unfairly beautiful — W. B. Yeats called him "the handsomest young man in England." He was also genuinely brilliant, elected a fellow of King's College, Cambridge, at twenty-three, widely travelled, and the centre of a glittering intellectual circle that included Virginia Woolf and E. M. Forster. His early poetry is more complex and ironic than the war sonnets for which he is remembered.\n\nThe 1914 sonnets — particularly The Soldier ("If I should die, think only this of me...") — made him the spokesman for a generation's idealistic rush to war. He died in April 1915 of blood poisoning from a mosquito bite, en route to Gallipoli, before he had seen any real fighting. He was buried on the Greek island of Skyros, mourned as a hero. History would complicate that mourning; the poets who survived — Owen, Sassoon — wrote very differently about the war. But Brooke remains the emblematic figure of the brief, doomed moment when war still seemed noble.`,
    bioSource: "https://www.poetryfoundation.org/poets/rupert-brooke",
  },
  {
    firstName: "Stephen",
    lastName: "Crane",
    bio: `Stephen Crane was born in Newark, New Jersey, in 1871, the fourteenth child of a Methodist minister, and became one of the most original voices of American literary naturalism before dying of tuberculosis at twenty-eight. He never witnessed combat before writing The Red Badge of Courage, the most psychologically accurate Civil War novel ever written — he researched it by reading newspaper accounts and interviewing veterans, then wrote entirely from inside the consciousness of fear.\n\nHis poetry, collected in The Black Riders and War Is Kind, is as strange as anything being written in America at the time: free verse, spare, parable-like, almost Biblical in syntax, and bracingly anti-heroic. Crane worked as a journalist, covered the Greco-Turkish War, the Cuban insurrection, and the Spanish-American War, and finally collapsed in England, where he had retreated for his health and where Henry James and Joseph Conrad were among his concerned visitors. He was writing frantically to the end, trying to clear his debts.`,
    bioSource: "https://www.poetryfoundation.org/poets/stephen-crane",
  },
  {
    firstName: "Thomas",
    lastName: "Hood",
    bio: `Thomas Hood was born in London in 1799 and spent most of his career producing the comic verse and whimsical drawings that made him one of the most popular journalists and humorists of the early Victorian period. Behind the jokes — and he was genuinely, brilliantly funny — he was chronically ill, perpetually in debt, and deeply aware of the misery that industrialisation was producing around him.\n\nHis poem The Song of the Shirt, published anonymously in Punch on Christmas Day 1843, depicted the exhaustion and exploitation of seamstresses working for starvation wages and caused a sensation — it was reprinted, set to music, embroidered on handkerchiefs, and read aloud in factories. Hood wrote it in a single night from his sickbed. He died in 1845, having spent the last months of his life receiving a civil list pension that arrived too late to matter much. He was kind, generous to other writers, and far more serious beneath the comic surface than his reputation suggested.`,
    bioSource: "https://www.poetryfoundation.org/poets/thomas-hood",
  },
  {
    firstName: "Walt",
    lastName: "Whitman",
    bio: `Walt Whitman was born on Long Island in 1819 and spent most of his life in and around New York and New Jersey, working as a printer, journalist, teacher, and government clerk. In 1855 he self-published the first edition of Leaves of Grass — twelve untitled poems, expansive and unruly and frankly sensory in a way that scandalized some readers and electrified others. He kept revising and expanding it for the rest of his life; the final "deathbed" edition of 1891 is nine times the size of the first.\n\nWhitman was an extraordinary human presence: large, bearded, unhurried, convinced of the democratic promise of America and equally convinced of the dignity of every body — the working man, the prostitute, the slave, the soldier — in a way that was not common in 1855 and is still challenging now. During the Civil War he worked as a volunteer nurse in Washington hospitals, sitting with the dying, writing letters for the illiterate, offering what comfort he could. Out of that experience came Drum-Taps and the great elegy for Lincoln, When Lilacs Last in the Dooryard Bloom'd.`,
    bioSource: "https://www.poetryfoundation.org/poets/walt-whitman",
  },
  {
    firstName: "Alfred",
    lastName: "Tennyson",
    bio: `Alfred Lord Tennyson was born in Lincolnshire in 1809, the fourth of twelve children of a rector who was disinherited by his own father and struggled with depression and alcoholism. Alfred inherited the melancholy — it suffuses his best work — but also inherited a superb ear and an almost physical pleasure in the sounds of English words that made him, in the opinion of many, the greatest melodist the language has produced.\n\nThe death of his closest friend, Arthur Hallam, in 1833 produced seventeen years of grief and eventually In Memoriam A.H.H., the long elegy that Queen Victoria said comforted her after the death of Prince Albert. The poem was published in 1850, the same year Tennyson became Poet Laureate — a post he held for forty-two years, longer than anyone. He was genuinely popular in a way that seems almost impossible now: Maud sold out on publication day, The Charge of the Light Brigade was recited in schools and parlours across the empire. He was made a baron in 1883, the first poet so honoured, and died in 1892 with a copy of Shakespeare in his hand.`,
    bioSource: "https://www.poetryfoundation.org/poets/alfred-lord-tennyson",
  },
  {
    firstName: "Christina",
    lastName: "Rossetti",
    bio: `Christina Rossetti was born in London in 1830, the youngest child of an Italian political exile turned professor and a mother of strong Anglo-Catholic convictions. She grew up in a household where intellect and faith were inseparable, and those two forces — the theological and the lyrical — never separated in her work. Her brother Dante Gabriel and his Pre-Raphaelite circle made a certain amount of noise; Christina quietly wrote better poems than most of them.\n\nShe twice refused marriage on religious grounds, devoting herself instead to her mother, her poetry, and volunteer work at a refuge for "fallen women" in Highgate — a phrase that sanitised the reality of young women driven to prostitution by poverty. Her best poems — Goblin Market, Remember, Song — have a strange sensuous tension between longing and renunciation that is entirely her own. She suffered from Graves' disease for much of her later life and died in 1894. Gerard Manley Hopkins considered her the best woman poet of the century; he may not have needed the qualifier.`,
    bioSource: "https://www.poetryfoundation.org/poets/christina-rossetti",
  },
  {
    firstName: "Robert",
    lastName: "Burns",
    bio: `Robert Burns was born in Alloway, Ayrshire, in 1759, the son of a struggling tenant farmer. He worked the land himself, knew poverty intimately, fathered several children by several women (some of whom he later married), drank enthusiastically, and wrote in Scots at a time when polite literary society considered the language beneath serious use. The Kilmarnock edition of his poems, published in 1786, caused an immediate sensation and turned him into a celebrity.\n\nBurns was a man of radical democratic sympathies — he admired the American and French Revolutions — and his poems and songs reflect an egalitarianism that was genuinely felt, not merely fashionable. A Man's A Man for A' That remains one of the most straightforwardly stated arguments for human equality in the language. He collected and rewrote hundreds of Scottish folk songs for the Scots Musical Museum, rescuing tunes and lyrics that would otherwise have been lost. He died in 1796 at thirty-seven, worn out by farm labour, bad health, and an excess of everything. He is celebrated every 25 January, Burns Night, by Scots across the world.`,
    bioSource: "https://www.poetryfoundation.org/poets/robert-burns",
  },
  {
    firstName: "Paul Laurence",
    lastName: "Dunbar",
    bio: `Paul Laurence Dunbar was born in Dayton, Ohio, in 1872, the son of formerly enslaved parents. The only Black student in his high school class, he was elected class president and editor of the school newspaper — and then, graduating, found that no newspaper would hire him, and took a job as an elevator operator. He continued writing and self-published his first collection; William Dean Howells reviewed his second in Harper's Weekly, and Dunbar became, almost overnight, the most celebrated Black poet in America.\n\nThe fame was double-edged: Howells praised above all his dialect poems — the verse Dunbar wrote in the speech of Southern Black communities — and readers came to expect more of the same. Dunbar resented this, aware that his poems in standard English, which he considered more technically accomplished, were being overlooked. He wrote novels, short stories, song lyrics, and libretti; he collaborated with the composer Will Marion Cook. He developed tuberculosis and died in 1906 at thirty-three. The line "I know why the caged bird sings" — from his poem Sympathy — became the title of Maya Angelou's autobiography.`,
    bioSource: "https://www.poetryfoundation.org/poets/paul-laurence-dunbar",
  },
  {
    firstName: "William Ernest",
    lastName: "Henley",
    bio: `William Ernest Henley was born in Gloucester in 1849 and at the age of twelve contracted tuberculosis of the bone, which eventually led to the amputation of his left leg below the knee. He spent nearly two years in the Edinburgh Royal Infirmary under the care of the pioneering surgeon Joseph Lister, and it was there — in a ward full of suffering and unlikely survival — that he wrote the sequence of poems that would eventually include Invictus.\n\nHenley became a prominent editor, critic, and literary figure, befriending Robert Louis Stevenson (who based Long John Silver partly on him) and championing writers including Kipling and Hardy. Invictus, with its defiant final lines — "I am the master of my fate, / I am the captain of my soul" — has had a life far beyond the literary world, quoted by Nelson Mandela on Robben Island and by any number of athletes and politicians facing adversity. Henley's own adversity was real enough; his daughter Margaret, to whom Stevenson gave the name "Wendy" in Peter Pan, died aged five.`,
    bioSource: "https://www.poetryfoundation.org/poets/william-ernest-henley",
  },
  {
    firstName: "Emma",
    lastName: "Lazarus",
    bio: `Emma Lazarus was born in New York City in 1849 into a wealthy Sephardic Jewish family that had been in America since colonial times. She was writing accomplished verse in her teens and was corresponding with Ralph Waldo Emerson by seventeen; he included her work in his anthology Parnassus. But the pogroms of 1881–1882, which drove hundreds of thousands of Jews from Eastern Europe to American shores, galvanised her into something beyond the drawing-room poet she had been.\n\nShe spent time at the immigration processing centre on Ward's Island, teaching English to refugees, writing about their conditions, and arguing publicly for Jewish political organisation and homeland — positions that were radical for her time and class. The sonnet she wrote in 1883 for an auction to raise funds for the Statue of Liberty's pedestal — The New Colossus — was largely forgotten until it was installed on the statue's base in 1903, after her death, and became perhaps the most quoted poem in American civic life. She died of cancer in 1887 at thirty-eight, at the height of her engagement with the world.`,
    bioSource: "https://www.poetryfoundation.org/poets/emma-lazarus",
  },
  {
    firstName: "Wilfred",
    lastName: "Owen",
    bio: `Wilfred Owen was born in Oswestry, Shropshire, in 1893, the son of a railway worker, a deeply sensitive and literary child who read Keats obsessively and dreamed of being a poet. He enlisted in 1915, was wounded and shell-shocked on the Western Front, and was sent to Craiglockhart War Hospital near Edinburgh, where he met Siegfried Sassoon — the meeting that changed everything. Sassoon encouraged, criticised, and collaborated with him, and in the year Owen spent recovering, he wrote almost all of the poems for which he is remembered.\n\nOwens' poems — Dulce et Decorum Est, Anthem for Doomed Youth, Strange Meeting — are the most powerful indictment of the mechanised slaughter of the Great War in English. They are also technically masterful: his para-rhymes (groined/groaned, hall/Hell) create a sense of things almost fitting, almost resolving, that is the formal equivalent of a world that has come apart at the seams. He returned to France in 1918, was awarded the Military Cross, and was killed crossing the Sambre-Oise Canal on 4 November 1918, one week before the Armistice. His mother received the telegram as the church bells of Shrewsbury rang for peace.`,
    bioSource: "https://www.poetryfoundation.org/poets/wilfred-owen",
  },
  {
    firstName: "William Cullen",
    lastName: "Bryant",
    bio: `William Cullen Bryant was born in Cummington, Massachusetts, in 1794, and published his first notable poem, Thanatopsis — a meditation on death addressed to Nature — when he was seventeen, though it did not appear until he was twenty-three. It astonished readers who could not believe it had been written by an American; the editors of the North American Review assumed it must be a translation from some European original.\n\nBryant became a lawyer (reluctantly), then pivoted to journalism and spent half a century as editor of the New York Evening Post, where he used his influence to oppose slavery and support free trade and working men's rights. He translated Homer in his old age, walking through the fields of his Massachusetts childhood, composing in his head. He was a significant figure in American civic life — he introduced Abraham Lincoln at the Cooper Union speech of 1860 — and one of the founding figures of American nature poetry, though his verse has a classical restraint that sets it apart from the Romantics he admired.`,
    bioSource: "https://www.poetryfoundation.org/poets/william-cullen-bryant",
  },

  // ── FIRST BATCH OF 30 ───────────────────────────────────────────────────────

  {
    firstName: "Sappho",
    lastName: "of Lesbos",
    bio: `Sappho was born around 630 BCE on the island of Lesbos, off the coast of what is now Turkey, and is among the earliest poets in Western literature whose name and voice we can still hear, however fragmentarily. Ancient sources describe her as the leader of a thiasos — a community of young women devoted to music, poetry, and the worship of Aphrodite — in which she composed and taught. She was admired in antiquity as "the tenth Muse" and placed alongside Homer as one of the two defining poles of Greek literary achievement.\n\nOf her nine books of lyric poetry, only fragments survive: most of them discovered in papyrus scraps from Egypt, some quoted by ancient critics illustrating a metrical point (the "Sapphic stanza" still bears her name), and one complete poem — the Hymn to Aphrodite — that has come down intact. What survives is enough to show a poet of devastating directness: she writes about desire, jealousy, loss, and the beauty of young women with an immediacy that has nothing archaic about it. Her sexuality has been disputed and celebrated across millennia; the very word "lesbian" derives from her island.`,
    bioSource: "https://www.poetryfoundation.org/poets/sappho",
  },
  {
    firstName: "Murasaki",
    lastName: "Shikibu",
    bio: `Murasaki Shikibu was born around 978 CE in Kyoto into a minor branch of the powerful Fujiwara clan. Her father was a scholar of Chinese literature and a provincial governor; she was educated alongside her brother, absorbing the Chinese classics that were considered men's domain. She was widowed young, and it was apparently out of the grief and the long nights of widowhood that she began writing what would become The Tale of Genji — the world's first novel, and still one of the greatest.\n\nThe novel made her reputation at court, and around 1005 she was invited to serve as lady-in-waiting to the Empress Shōshi. Her diary from those years — the Murasaki Shikibu Diary — reveals a perceptive, occasionally sharp-tongued observer of court life who was slightly disdainful of the showy accomplishments expected of court women and quietly pleased with her own deeper learning. Her waka poems, composed in the intensely conventional form of the period, nonetheless carry a quality of private feeling — loneliness, longing, the awareness of transience — that feels entirely her own.`,
    bioSource: "https://www.britannica.com/biography/Murasaki-Shikibu",
  },
  {
    firstName: "Sor Juana Inés",
    lastName: "de la Cruz",
    bio: `Sor Juana Inés de la Cruz was born Juana Inés de Asbaje around 1651 in New Spain (present-day Mexico), the illegitimate daughter of a Spanish captain and a criolla woman. Exceptionally intelligent from childhood, she taught herself Latin as a girl by bribing the village schoolmaster, threatened to cut off her hair if she hadn't mastered a lesson by the time it grew back, and reportedly so astonished the viceregal court with her learning at age fifteen that a committee of forty scholars was convened to test her.\n\nFacing a world in which intellectual life for women meant the convent, she took holy orders in 1669 and became the most learned woman — and arguably the greatest poet — of colonial Latin America. Her cell at the convent of San Jerónimo was crammed with books, instruments, and curiosities; she wrote theology, natural philosophy, plays, and a brilliant defence of women's right to education (Reply to Sor Filotea) that anticipates feminist argument by two centuries. In 1694, under pressure from the Church, she gave away her library and devoted herself entirely to charity work. She died nursing victims of plague the following year. She is now celebrated as a proto-feminist and a national symbol in Mexico.`,
    bioSource: "https://www.poetryfoundation.org/poets/sor-juana-ins-de-la-cruz",
  },
  {
    firstName: "Phillis",
    lastName: "Wheatley",
    bio: `Phillis Wheatley was born around 1753 in West Africa, captured, and transported to Boston at about age seven or eight, where she was purchased by a tailor, John Wheatley, and given his surname. The Wheatleys recognised her extraordinary intelligence and, unusually for the time, allowed her to be educated alongside their own children. She learned English and Latin rapidly and began writing poetry as a teenager.\n\nIn 1773 she sailed to London with Nathaniel Wheatley and her collection Poems on Various Subjects, Religious and Moral was published — the first book of poetry by a Black American and only the third by an American woman. She met the Countess of Huntingdon, the Lord Mayor of London, and apparently Benjamin Franklin. On returning to Boston she was manumitted — freed — but the Wheatleys died, she married a man who proved feckless, and the comfortable patronage that had sustained her work dissolved. She died in poverty in 1784, aged around thirty, her third child dying with her. Her achievement — writing neoclassical poetry of genuine quality in a language not her own, under the conditions of enslavement — remains extraordinary by any measure.`,
    bioSource: "https://www.poetryfoundation.org/poets/phillis-wheatley",
  },
  {
    firstName: "Charlotte",
    lastName: "Brontë",
    bio: `Charlotte Brontë was born in Thornton, Yorkshire, in 1816, the third of six children of an Irish Anglican clergyman. She grew up in the parsonage at Haworth, on the edge of the Yorkshire moors, a childhood that was grim by most standards — her mother died when she was five, and two elder sisters died of tuberculosis contracted at the brutal Cowan Bridge school — but also intensely imaginative: the Brontë children invented a vast shared fantasy world called Angria whose chronicles filled hundreds of tiny notebooks.\n\nCharlotte worked as a teacher and governess, roles she found humiliating and which clearly fed the controlled fury of Jane Eyre. She published her poetry and that of her sisters under male pseudonyms (Currer, Ellis, and Acton Bell) in 1846; the poems sold two copies but the experiment of masculine anonymity led directly to the novels. The poetry itself is underrated — tightly controlled, emotionally fierce, and shot through with the Angrian romanticism she never fully abandoned. She married her father's curate Arthur Bell Nicholls in 1854 and died the following year, probably from hyperemesis gravidarum — severe morning sickness — while pregnant.`,
    bioSource: "https://www.poetryfoundation.org/poets/charlotte-brontë",
  },
  {
    firstName: "Maya",
    lastName: "Angelou",
    bio: `Maya Angelou was born Marguerite Annie Johnson in St. Louis, Missouri, in 1928, and her life before she became a celebrated author would fill several novels: raised partly in Stamps, Arkansas, during the Depression; raped at eight by her mother's boyfriend; mute for five years in the aftermath; dancer, singer, actress, civil rights organiser, journalist in Cairo and Accra, coordinator for the Southern Christian Leadership Conference at Martin Luther King's request. She was not someone who arrived at wisdom easily.\n\nI Know Why the Caged Bird Sings, the first of her seven autobiographical volumes, was published in 1970 and immediately recognised as a landmark — a Black woman's account of childhood, trauma, and the will to joy that was frank in a way American publishing had not previously permitted. Her poems — particularly Still I Rise and Phenomenal Woman — became anthems so embedded in the culture that it is easy to forget what technical care underlies them: the syncopated rhythms, the gospel cadences, the pleasure in the physical world that insists on surviving everything. She recited On the Pulse of Morning at President Clinton's inauguration in 1993. She died in 2014, still writing, still magnificent.`,
    bioSource: "https://www.poetryfoundation.org/poets/maya-angelou",
  },
  {
    firstName: "Sylvia",
    lastName: "Plath",
    bio: `Sylvia Plath was born in Boston in 1932, the daughter of a German-born entomologist who died of complications from diabetes when she was eight — an event that shadowed everything she wrote thereafter. She was brilliantly academically successful, won a guest editorship at Mademoiselle, suffered a severe breakdown, underwent electroconvulsive therapy, attempted suicide, and wrote about all of it with a precision and ferocity that left critics uncertain what to do with her.\n\nShe married the English poet Ted Hughes in 1956, moved to England, had two children, and separated from Hughes in 1962 after discovering his affair with Assia Wevill. The winter of 1962–63 was one of the coldest on record in England; Plath, alone with her children in a flat in London, wrote the Ariel poems in the early mornings before the children woke — forty poems in two months, poems of rage and grief and sardonic brilliance unlike anything in English poetry. She died by suicide on 11 February 1963, aged thirty. The poems, published posthumously, made her one of the most influential poets of the century and the debate about how to read her life and work has never stopped.`,
    bioSource: "https://www.poetryfoundation.org/poets/sylvia-plath",
  },
  {
    firstName: "Audre",
    lastName: "Lorde",
    bio: `Audre Lorde was born in New York City in 1934 to Caribbean immigrant parents and described herself as "a Black, lesbian, mother, warrior, poet" — each element of that self-definition chosen and defended against pressure to silence any one of them. She grew up in Harlem, was legally blind as a child and wore very thick glasses, learned to speak by reciting poetry. She worked as a librarian, then as a teacher, and eventually as a professor at Hunter College where she spent much of her career.\n\nHer poetry — collected in volumes including Coal, The Black Unicorn, and Our Dead Behind Us — insists with remarkable consistency that the self's margins are not weaknesses to be managed but sources of power to be claimed. Her essays and lectures, collected in Sister Outsider, articulate with surgical clarity what silence costs and what speaking risks. When she was diagnosed with breast cancer in 1978 she refused to wear a prosthesis after her mastectomy, arguing that the appearance of normalcy was a form of erasure; her prose memoir of the experience, The Cancer Journals, is a model of intellectual courage. She died in 1992 in St. Croix, where she had made her home.`,
    bioSource: "https://www.poetryfoundation.org/poets/audre-lorde",
  },
  {
    firstName: "Joy",
    lastName: "Harjo",
    bio: `Joy Harjo was born in Tulsa, Oklahoma, in 1951, a member of the Muscogee (Creek) Nation. She studied at the Institute of American Indian Arts, then at the University of New Mexico and the Iowa Writers' Workshop, where she found that the dominant modes of American poetry — confessional, imagist, academic — had no obvious place for the oral traditions, ceremonial songs, and communal ways of knowing she had grown up with. She made her own place.\n\nHer poetry — in She Had Some Horses, In Mad Love and War, and the later collections — moves between the contemporary and the mythic without transition, because for Harjo there is no boundary between them: the ancestors are present, the land remembers, the spirits of her people move through the modern city and the modern body. She is also a saxophonist and performs her poetry with musical accompaniment. In 2019 she became the first Native American to serve as Poet Laureate of the United States, a position she held for three terms. She uses the role to champion Indigenous literature and the restoration of Indigenous languages.`,
    bioSource: "https://www.poetryfoundation.org/poets/joy-harjo",
  },
  {
    firstName: "Yoko",
    lastName: "Tawada",
    bio: `Yoko Tawada was born in Tokyo in 1960 and has lived in Hamburg since 1982, writing in both Japanese and German — not translating herself but composing separately in each language, producing work that is subtly different in each. She has described the experience of living in a second language as a kind of estrangement from the self that is also a liberation: the adopted language has no childhood, no embarrassments attached, no unconscious associations, and can therefore be approached with a purity of attention impossible in one's mother tongue.\n\nThis linguistic uncanniness is the central subject of her work — not as a problem to be solved but as a productive strangeness to be inhabited. Her fiction and prose poetry circle around borders, translation, embodiment, the body's experience of an alien grammar, the way a word sounds before you know what it means. She has won the Akutagawa Prize in Japan and the Kleist Prize in Germany — rare distinction in two literary cultures simultaneously. Her writing is playful, precise, and deeply weird in the best possible way.`,
    bioSource: "https://www.britannica.com/biography/Tawada-Yoko",
  },
  {
    firstName: "Ovid",
    lastName: "Publius Ovidius Naso",
    bio: `Publius Ovidius Naso was born in Sulmo, in the Apennines, in 43 BCE, the year after Julius Caesar's assassination, and grew up in Augustan Rome — a world of imperial ambition, artistic patronage, and, beneath the golden surface, considerable anxiety about what the new order required. He studied rhetoric and law but abandoned both for poetry, which came to him easily and immediately: he claimed never to have written anything that didn't turn out to be verse.\n\nHis Metamorphoses — 250 myths of transformation, from the creation of the world to the deification of Julius Caesar, told in hexameters of extraordinary elegance and wit — is one of the most influential books ever written, the sourcebook for Shakespeare's mythological allusions, for Botticelli, for Titian, for Milton. His Ars Amatoria, a mock-didactic guide to seduction in three books, contributed to his exile from Rome in 8 CE — banished to Tomis on the Black Sea by Augustus, apparently for reasons the emperor never made entirely clear. He spent the last ten years of his life in Tomis, writing increasingly desperate appeals to be recalled, and died there around 17 CE. The exile never ended.`,
    bioSource: "https://www.poetryfoundation.org/poets/ovid",
  },
  {
    firstName: "Li",
    lastName: "Bai",
    bio: `Li Bai (also Li Po) was born in 701 CE, probably in what is now Kyrgyzstan, though his family moved to Sichuan when he was young. He grew up reading Daoist texts and Confucian classics, learned swordsmanship, and developed a lifelong passion for wine, moonlight, and solitary wandering that became his poetic signature. He spent much of his life travelling across China, occasionally employed at the Tang court, equally often in exile or simply moving on.\n\nHe was briefly summoned to the Imperial Academy in 742 by the Emperor Xuanzong, but his unconventional behaviour — he reportedly refused to be dictated to by court eunuchs and was often drunk — led to his dismissal. He then wandered again, was caught up in the An Lushan Rebellion, made the mistake of joining a military expedition on the wrong side, and was briefly exiled to the far south before being pardoned. According to legend he drowned while drunk, reaching from a boat to embrace the moon's reflection; more prosaically he probably died of illness in 762. His roughly 1,100 surviving poems — lyrical, free, companioned by wine and the moon and mountain peaks — define one of the two poles of Tang poetry.`,
    bioSource: "https://www.poetryfoundation.org/poets/li-po",
  },
  {
    firstName: "Dante",
    lastName: "Alighieri",
    bio: `Dante Alighieri was born in Florence in 1265 into the minor nobility, fell in love with Beatrice Portinari at age nine, married someone else (as did she), and was devastated by her death in 1290 at twenty-four. He turned his grief into La Vita Nuova, a sequence of poems with prose commentary that inaugurated the Italian lyric tradition, and then into the Commedia — the journey through Hell, Purgatory, and Paradise that is simply the most architecturally ambitious poem Western literature has produced.\n\nDante was also a man of passionate and dangerous political convictions. He served in the Florentine government, was on the wrong side of a factional dispute, and in 1302 was sentenced to perpetual exile from Florence on pain of death. He never returned. The Commedia, written in exile, is in part a vehicle for divine vision and in part an act of magnificent settling of scores: enemies, hypocrites, and corrupt popes are assigned to their appropriate circles of Hell with a specificity that still reads as personal. He died in Ravenna in 1321, having just completed the Paradiso.`,
    bioSource: "https://www.poetryfoundation.org/poets/dante-alighieri",
  },
  {
    firstName: "Francesco",
    lastName: "Petrarch",
    bio: `Francesco Petrarch was born in Arezzo in 1304, the son of a Florentine notary who had been exiled from Florence (as Dante had been) and settled in Avignon, where the papal court had relocated. Petrarch grew up between Avignon and the university towns of Montpellier and Bologna, where he studied law without enthusiasm, and on Good Friday 1327, in a church in Avignon, he saw Laura — a married woman he would love, in verse if not in life, for the next twenty-one years, until her death in the plague of 1348.\n\nThe 366 poems of the Canzoniere, addressed to Laura in life and in death, established the conventions of European love poetry for the next three centuries: the blazon of the beloved's features, the paradoxes of desire, the lover's simultaneous elevation and abasement. Petrarch himself was also the first modern humanist — the first person, arguably, to feel the gulf between the classical past and the degraded present and to propose that the study of classical texts might bridge it. He was crowned Poet Laureate in Rome in 1341 in a ceremony he largely arranged himself. He died in Arquà in 1374, his head resting on a book.`,
    bioSource: "https://www.poetryfoundation.org/poets/petrarch",
  },
  {
    firstName: "Miguel",
    lastName: "de Cervantes",
    bio: `Miguel de Cervantes was born in Alcalá de Henares in 1547, the fourth of seven children of an itinerant surgeon. He received little formal schooling, went to Rome as a young man in the service of a cardinal, fought at the naval battle of Lepanto in 1571 where his left hand was permanently disabled by gunfire, was captured by Barbary pirates on the voyage home, and spent five years as a slave in Algiers before his ransom was paid.\n\nHe is of course remembered primarily for Don Quixote — the novel that invented the novel, as has often been said — but his poetry, though rarely read today, is the work of a practitioner who cared deeply about the form: his Viaje del Parnaso, a satirical poem about contemporary poets, is full of sharp observation and self-deprecating humour. He spent his last years poor and prolific, writing novels, plays, and the second part of Don Quixote while aware that an unauthorised sequel had already been published. He died in Madrid in 1616, four days after Shakespeare and on almost exactly the same date — though the calendar difference means they died ten days apart.`,
    bioSource: "https://www.britannica.com/biography/Miguel-de-Cervantes",
  },
  {
    firstName: "John",
    lastName: "Donne",
    bio: `John Donne was born in London in 1572 into a devout Catholic family — a dangerous affiliation in Elizabethan England — and spent his early life navigating between ambition and conscience. He read law at Lincoln's Inn, sailed on two naval expeditions, served as secretary to Sir Thomas Egerton, and ruined his career prospects in 1601 by secretly marrying Egerton's sixteen-year-old niece, Anne More, without her father's permission. He was briefly imprisoned; they lived in poverty for years.\n\nDonne was a poet of extraordinary intellectual energy and range: his love poems — compressed, paradoxical, packed with metaphysical conceits drawn from astronomy, cartography, and alchemy — are unlike anything written before or since. He converted to Anglicanism, became a priest in 1615, and by 1621 was Dean of St Paul's, a preacher of massive reputation whose sermons drew enormous crowds. His Holy Sonnets, wrestling with death and doubt and divine love, are as passionate in their way as the erotic verse. He preached his own funeral sermon, "Death's Duel," from St Paul's pulpit in 1631, visibly dying, and died soon after.`,
    bioSource: "https://www.poetryfoundation.org/poets/john-donne",
  },
  {
    firstName: "Matsuo",
    lastName: "Bashō",
    bio: `Matsuo Bashō was born in 1644 in Ueno, Iga Province, the son of a low-ranking samurai. He served a local lord, became attached to the lord's son, with whom he studied poetry, and after the young lord's early death moved to Edo (now Tokyo), where he became a respected haiku teacher. He was drawn, however, to wandering — to the idea of the journey as a spiritual discipline — and made a series of long walks across Japan that produced his greatest work.\n\nThe Narrow Road to the Deep North, his prose account of a journey to northern Japan in 1689, weaves haiku into travel diary in a way that blurs the boundary between inner and outer landscape: every waterfall, every ruined castle, becomes an occasion for a poem that compresses awareness into seventeen syllables and then stops. Bashō was a follower of Zen and his haiku reflect its values: the immediate moment, the particular thing, the stillness beneath movement. He died in Osaka in 1694, surrounded by students. His frog jumping into the old pond remains perhaps the most famous short poem ever written.`,
    bioSource: "https://www.poetryfoundation.org/poets/matsuo-basho",
  },
  {
    firstName: "Johann Wolfgang",
    lastName: "Goethe",
    bio: `Johann Wolfgang von Goethe was born in Frankfurt in 1749 into a prosperous bourgeois family and died in Weimar in 1832, having spent eighty-two years accumulating one of the most formidable bodies of work in European literature: novels, plays, scientific treatises on optics and plant morphology, autobiography, and poetry of every kind — lyric, epic, dramatic, occasional. He was also, for decades, effectively the chief minister of the Duchy of Weimar, running roads, mines, and the court theatre.\n\nThe Sorrows of Young Werther, his epistolary novel of a young man who kills himself for love, made him famous across Europe at twenty-four and reportedly triggered a wave of copycat suicides among its readers — though historians are sceptical of the extent. Faust, his great dramatic poem begun in youth and completed in the weeks before his death, is the definitive treatment of the Faustian bargain and one of the foundational texts of European modernity. Goethe was admired, respected, and slightly feared by contemporaries who found him Olympian; his conversation was apparently dazzling. He died reportedly saying, "More light."`,
    bioSource: "https://www.poetryfoundation.org/poets/johann-wolfgang-von-goethe",
  },
  {
    firstName: "Alexander",
    lastName: "Pushkin",
    bio: `Alexander Pushkin was born in Moscow in 1799 into the Russian nobility, with an African great-grandfather — Abram Petrovich Gannibal, a favourite of Peter the Great — whose portrait hung in the family home and whose story Pushkin began but never finished writing. He published his first poem at fifteen, was sent to a progressive lycée at Tsarskoe Selo where he befriended the men who would become the leaders of the Decembrist uprising, and spent years in internal exile for his politically subversive verse.\n\nHe is considered the founder of modern Russian literature — the man who demonstrated that the Russian vernacular could do what French and German had done, could carry the whole weight of lyric, dramatic, and novelistic ambition. Eugene Onegin, his verse novel, invented a template that Tolstoy and Dostoevsky would explore in prose; his fairy tales became the basis for operas by Tchaikovsky and Rimsky-Korsakov. He died in 1837 at thirty-seven, shot in a duel that he had arranged in defence of his wife's honour, having stood fire rather than kill his opponent. The duel, the wound, and the two days of dying were all thoroughly Pushkinian.`,
    bioSource: "https://www.poetryfoundation.org/poets/alexander-pushkin",
  },
  {
    firstName: "Charles",
    lastName: "Baudelaire",
    bio: `Charles Baudelaire was born in Paris in 1821 and spent his life in a state of productive misery. His father died when he was six, his mother remarried a military man whom Baudelaire detested, and he was packed off to boarding school in Lyon, where he was already writing verse and already developing the hatred of the conventional and the bourgeois that would sustain him intellectually for the rest of his life. He reached adulthood, received a modest inheritance, and spent it with admirable speed on clothes, art, hashish, opium, and the companions of his choice.\n\nLes Fleurs du Mal (The Flowers of Evil), published in 1857, was immediately prosecuted for obscenity — six poems were suppressed. It was also immediately recognised as something new in European poetry: an unflinching account of the experience of modern city life, with its boredom, its desire, its ugliness, and its strange transcendences. Baudelaire invented the concept of the flâneur — the wandering, observing urban idler — and with it a whole mode of modern aesthetic consciousness. He translated Edgar Allan Poe into French and made him a European literary figure. He died of syphilis in 1867, aged forty-six, having spent his last years partially paralysed and aphasic. His mother was at his bedside.`,
    bioSource: "https://www.poetryfoundation.org/poets/charles-baudelaire",
  },
  {
    firstName: "Victor",
    lastName: "Hugo",
    bio: `Victor Hugo was born in Besançon in 1802 and died in Paris in 1885, having been for most of that interval the most famous writer in France and possibly in the world. He published his first collection of verse at twenty, his first novel at twenty-four, and his manifesto for Romantic drama — the preface to Cromwell — at twenty-five, and he simply never stopped. Les Misérables (1862), written partly in exile on the island of Guernsey, where Napoleon III had banished him for his opposition to the coup d'état of 1851, runs to 1,500 pages and remains one of the most widely read novels ever written.\n\nHugo was a man of enormous appetites and contradictions: a conservative who became a republican, a moralist with a prodigious number of mistresses (his notebooks record sexual encounters into his seventies), a monarchist who died a democratic hero with a state funeral attended by two million people. His lyric poetry — particularly the collections written in mourning for his daughter Léopoldine, who drowned at nineteen — is luminous with grief and the effort to see beyond it. He remains a central figure in the French national self-image.`,
    bioSource: "https://www.poetryfoundation.org/poets/victor-hugo",
  },
  {
    firstName: "José",
    lastName: "Martí",
    bio: `José Martí was born in Havana in 1853, the son of a Spanish sergeant, and was arrested for subversive activities at sixteen, imprisoned in a quarry where the hard labour damaged his health for life, and then exiled to Spain at seventeen. He studied law in Madrid and Zaragoza, published his first political writings, and spent the next thirty years in exile — in Spain, Mexico, Guatemala, Venezuela, New York — organising, writing, and building the political movement that would eventually free Cuba from Spanish colonial rule.\n\nHis poetry — the Simple Verses, the Ismaelillo written for his son — is deceptively plain, classical in form and modern in sensibility, with the directness of a man who had no time for ornamentation because there was too much to do. His prose essays — on Emerson, on Grant, on Whitman, on the Spanish-American experience — are among the finest written in nineteenth-century Spanish. He returned to Cuba in 1895 to join the revolutionary war he had spent his life preparing, and was killed in a skirmish at Dos Ríos on 19 May 1895, two months after landing. He is the Cuban national hero, and his face is on every Cuban peso.`,
    bioSource: "https://www.poetryfoundation.org/poets/jos-mart",
  },
  {
    firstName: "Pablo",
    lastName: "Neruda",
    bio: `Pablo Neruda was born Neftalí Reyes Basoalto in Parral, Chile, in 1904, the son of a railway worker. He adopted a pen name as a teenager to hide his literary activities from a father who disapproved of poetry, and that name — borrowed from the Czech poet Jan Neruda — he eventually made legally his own. At nineteen he published Twenty Love Poems and a Song of Despair and became, essentially at once, the most famous poet in Latin America.\n\nNeruda was a lifelong communist and a passionate political man — Chilean consul in several countries, senator, Nobel laureate in 1971, and for a period candidate for the Chilean presidency — but his politics are inseparable from his eros, his eros from his politics: both are grounded in a physical, sensory love of the world that runs through everything from the love poems to the great Odes to Common Things, which celebrate the tomato, the lemon, the onion with the same intensity he brought to Machu Picchu. He died twelve days after the coup that overthrew Salvador Allende in September 1973; recent analysis suggests he may have been poisoned.`,
    bioSource: "https://www.poetryfoundation.org/poets/pablo-neruda",
  },
  {
    firstName: "Aimé",
    lastName: "Césaire",
    bio: `Aimé Césaire was born in Basse-Pointe, Martinique, in 1913, won a scholarship to the prestigious Lycée Louis-le-Grand in Paris, and there met the Senegalese poet Léopold Sédar Senghor. Together they developed the concept of Négritude — the affirmation of African cultural identity and the rejection of European cultural imperialism — that became one of the defining intellectual movements of the twentieth century and directly influenced the decolonisation movements across Africa and the Caribbean.\n\nHis Notebook of a Return to the Native Land, written between 1936 and 1939 while he was a student in Paris, is one of the great long poems of the century: a surrealist, anguished, furious, and ultimately triumphant account of returning to a colonised land and claiming it as one's own. He returned to Martinique, taught secondary school (one of his students was the young Frantz Fanon), was elected mayor of Fort-de-France, and served in the French National Assembly for decades, using both roles to advance the cause of his people. He died in 2008, aged ninety-four, one of the last great figures of his generation.`,
    bioSource: "https://www.poetryfoundation.org/poets/aim-csaire",
  },
  {
    firstName: "W. H.",
    lastName: "Auden",
    bio: `Wystan Hugh Auden was born in York in 1907, read English at Christ Church, Oxford, where he quickly established himself as a dominant poetic personality — opinionated, erudite, funny, inclined to deliver pronouncements about poetry in a way that somehow didn't irritate people as much as it should. He was gay, which in England in the 1930s meant a degree of secrecy, though his circle — Isherwood, Spender, MacNeice — were well aware of it and of the Berlin scene where he spent formative time.\n\nHe emigrated to the United States in 1939, became a citizen in 1946, converted to Anglicanism, and became the major English-language poet of the mid-twentieth century — prodigiously productive, technically masterly in almost every form, and possessed of an intelligence that could engage equally with theology, psychology, geology, and opera libretto. He famously revised and sometimes withdrew earlier poems that he felt made false political claims or sentimental gestures; his relationship to his own early work was critically rigorous to the point of severity. He died in Vienna in 1973, having read aloud from his work in the city the previous evening.`,
    bioSource: "https://www.poetryfoundation.org/poets/w-h-auden",
  },
  {
    firstName: "Samuel",
    lastName: "Beckett",
    bio: `Samuel Beckett was born in Foxrock, County Dublin, in 1906, into a Protestant middle-class family. He studied French at Trinity College Dublin, lectured at the École Normale Supérieure in Paris, met James Joyce, was stabbed in the street by a pimp who couldn't explain why ("Je ne sais pas, monsieur"), and during the Second World War worked for a French Resistance cell until it was betrayed, after which he hid in Roussillon for two years. He began writing primarily in French after the war, feeling that the adopted language's foreignness helped him strip away the rhetorical comfort of his mother tongue.\n\nBeckett's poetry — largely written in his early career — has the same qualities as his prose and drama: extreme compression, dark humour, a refusal of consolation, and an odd tenderness underneath the bleakness. He won the Nobel Prize in 1969 and reportedly said, when told he had won: "What a catastrophe." His late poems — short, luminous, stripped to almost nothing — are among the finest he wrote. He died in Paris in 1989, thirteen days after his wife Suzanne.`,
    bioSource: "https://www.poetryfoundation.org/poets/samuel-beckett",
  },
  {
    firstName: "Seamus",
    lastName: "Heaney",
    bio: `Seamus Heaney was born in 1939 in Castledawson, County Derry, in Northern Ireland, the eldest of nine children of a Catholic farmer and cattle dealer. He grew up with the sounds of farm work, the smell of peat and turned earth, and the English and Irish languages weaving through the local speech — all of which would become the primary material of his poetry. He went to Queen's University Belfast, published his first collection Death of a Naturalist in 1966, and was immediately recognised as something new and necessary in Irish literature.\n\nHis poetry moves between the intensely local — a father digging, a pump in the yard, the body of a bog person preserved for two thousand years — and the larger questions of history, violence, and what a poet's obligations are in a society torn apart by political conflict. He bore the burden of being "the voice of Northern Ireland" with a dignity that occasionally irritated those who wanted something more strident. He held professorships at Oxford and Harvard, won the Nobel Prize in 1995 ("the best news out of Ireland in a long time," said President Bill Clinton), and died in 2013, reportedly texting his wife noli timere — be not afraid — moments before the end.`,
    bioSource: "https://www.poetryfoundation.org/poets/seamus-heaney",
  },
  {
    firstName: "Derek",
    lastName: "Walcott",
    bio: `Derek Walcott was born in Castries, Saint Lucia, in 1930, and grew up in the complicated cultural position of the Caribbean: the colonial education that gave him Shakespeare and Marlowe alongside the creole patois and the landscape of his island, the African heritage and the European forms, the knowledge that you cannot simply accept or simply reject either. He made this tension — this "divided child" — the central subject and generative problem of his work for sixty years.\n\nOmeros, his 1990 retelling of Homer set in the Caribbean, is his most ambitious poem: a meditation on colonialism, memory, and belonging that finds in the Homeric heroes' wandering an image of the diasporic condition. His plays, written for and about a Caribbean audience, were equally important to him. He won the Nobel Prize in 1992, the citation praising his work for giving voice to "a multicultural commitment." He divided his time between Saint Lucia and Boston, where he taught, and died in 2017. His Collected Poems is one of the essential books of the twentieth century.`,
    bioSource: "https://www.poetryfoundation.org/poets/derek-walcott",
  },
  {
    firstName: "Mahmoud",
    lastName: "Darwish",
    bio: `Mahmoud Darwish was born in the village of al-Birwa in the Galilee in 1941. During the 1948 Arab-Israeli war his family fled to Lebanon; they returned the following year to find their village had been demolished and a new Israeli settlement built over it. He grew up a stateless person in his own land. His poetry began as political protest — Identity Card, with its anaphoric "Write down! I am an Arab," became an anthem — and deepened over decades into something more complex: an elegy for a people, a meditation on exile and memory and the nature of home.\n\nHe was arrested multiple times for reading his poetry without a permit, was placed under house arrest, and eventually left Israel in 1971, living in Beirut, Cairo, Tunis, Paris, and finally Ramallah. He edited the journal Al-Karmel from Cyprus for years, shaping Palestinian literary culture from a distance. His later poems — Memory for Forgetfulness, Mural — are meditations on identity, love, and death of great formal beauty, no longer simply political in the narrow sense. He died in Houston in 2008, after open-heart surgery. Three days of national mourning were declared in the Palestinian territories.`,
    bioSource: "https://www.poetryfoundation.org/poets/mahmoud-darwish",
  },
  {
    firstName: "Adam",
    lastName: "Zagajewski",
    bio: `Adam Zagajewski was born in Lwów (now Lviv, Ukraine) in 1945, months before the end of the Second World War, and was moved with his family to the western Polish city of Gliwice as part of the mass post-war population transfers that reshaped Eastern Europe. He grew up in a city that was physically German but officially Polish, with a father who looked westward toward Vienna and a grandfather who remembered a vanished world — a layered displacement that never left his poetry.\n\nHe was part of the Generation of '68, a group of Polish poets who in their youth rejected the official optimism of communist culture and committed to artistic honesty. His mature work moved away from direct political statement toward a lyrical attention to the world — music, painting, cities, the consolations of beauty in the face of history's catastrophes. He lived for many years in Paris and taught at the University of Chicago; he was widely seen as the leading Polish poet of his generation after Szymborska and Herbert. He died in Kraków in 2021. Try to Praise the Mutilated World, published in The New Yorker's first issue after 9/11, became one of the most shared poems in the English-speaking world.`,
    bioSource: "https://www.poetryfoundation.org/poets/adam-zagajewski",
  },

  // ── SECOND BATCH (Brodsky, Tsvetaeva, Kaur + nonsense) ────────────────────

  {
    firstName: "Marina",
    lastName: "Tsvetaeva",
    bio: `Marina Tsvetaeva was born in Moscow in 1892 into a cultured family — her father was an art historian and museum director, her mother a passionate pianist who wanted her daughter to become a pianist too. Tsvetaeva preferred poetry. She published her first collection at eighteen, paid for out of her own pocket, and was noticed by the poets who mattered. She was a woman of violent emotional intensity and absolute artistic seriousness — incapable, it seems, of doing anything by halves.\n\nThe Russian Revolution and Civil War tore her life apart: her husband Sergei Efron fought for the Whites, she remained in Moscow with her daughters, sold her possessions for food, watched one daughter die of starvation in an orphanage where she had sent her hoping she would be fed. She emigrated in 1922 to join Efron in Prague and then Paris, where she lived in bitter poverty on the margins of the émigré community, whose conservative social mores she found stifling. Her work — ferociously musical, metrically inventive, emotionally unguarded in a way that made even other poets uncomfortable — was barely published. She returned to the Soviet Union in 1939, where Efron and her daughter Ariadna had preceded her. Efron was shot; Ariadna was arrested. In 1941, evacuated from Moscow to a small town in Tatarstan where she knew no one and could find no work, she hanged herself.`,
    bioSource: "https://www.poetryfoundation.org/poets/marina-tsvetaeva",
  },
  {
    firstName: "Joseph",
    lastName: "Brodsky",
    bio: `Joseph Brodsky was born in Leningrad in 1940, the son of a Jewish naval photographer who had been demobilised after the war. He left school at fifteen, worked in factories, hospitals, and on a geological survey team, and educated himself ferociously — learning Polish so he could read Zbigniew Herbert, and English so he could read Donne and Auden, who became his touchstones. He was a protégé of Anna Akhmatova, who told him flatly that he was a poet and should act accordingly.\n\nIn 1964 the Soviet state tried him for "social parasitism" — the crime of not having a state-sanctioned job — in a trial at which, when asked who had authorised him to call himself a poet, he replied: "I think it comes from God." He was sentenced to five years of hard labour in the Arkhangelsk region; international protest secured his release after eighteen months. He was expelled from the Soviet Union in 1972, settled in the United States, and taught at Michigan, Columbia, and Mount Holyoke, writing in both Russian and English. He won the Nobel Prize in 1987, became US Poet Laureate in 1991, and died of a heart attack in 1996, at his desk, with a book open before him.`,
    bioSource: "https://www.poetryfoundation.org/poets/joseph-brodsky",
  },
  {
    firstName: "Rupi",
    lastName: "Kaur",
    bio: `Rupi Kaur was born in 1992 in Punjab, India, and immigrated to Canada with her family as a child. She grew up in Brampton, Ontario, and began writing and illustrating poetry as a teenager, posting her work to social media — a distribution method that, when milk and honey was published in 2014, resulted in a kind of literary success that had no precedent: a self-illustrated poetry collection that sold over three million copies without the initial support of a major publisher or mainstream critical attention.\n\nKaur writes about trauma, sexual violence, loss, migration, womanhood, and healing in a style that is immediately accessible — short lines, no capitalisation, spare punctuation, simple declarative statements — and has been both celebrated for democratising poetry and criticised by some critics for flattening it. The criticism matters less than the fact of millions of readers, many of them young women who had not previously found poetry speaking to their experience. She is unambiguously a phenomenon, and the question of what that means for poetry — whether it is an expansion or a dilution — is genuinely interesting. Her later collections, the sun and her flowers and home body, continue the project of emotional directness.`,
    bioSource: "https://www.poetryfoundation.org/poets/rupi-kaur",
  },
  {
    firstName: "Edward",
    lastName: "Lear",
    bio: `Edward Lear was born in Highgate, London, in 1812, the twentieth of twenty-one children of a stockbroker who went bankrupt when Edward was four, after which the child was raised by his eldest sister. He suffered from epilepsy, bronchitis, asthma, and depression; he called his epilepsy "the Demon" and kept it secret his entire life. He was a brilliant natural history illustrator — the Zoological Society employed him to draw parrots when he was eighteen — and spent many years travelling in the Mediterranean and the Middle East, producing landscapes that still hang in country houses.\n\nThe limericks and nonsense verse for which he is remembered were composed for the grandchildren of the Earl of Derby, at whose estate he worked as an artist in residence. A Book of Nonsense, published in 1846, created a genre. Lear's nonsense is not chaos — it has its own logic, its own grammar, its own melancholy — and The Owl and the Pussycat, written for a child friend, has a tenderness and a precision quite unlike anything in the comic tradition before him. He lived mostly in Italy in his later years, companioned by his cat Foss, lonely and self-deprecating and generous to friends, and died in San Remo in 1888.`,
    bioSource: "https://www.poetryfoundation.org/poets/edward-lear",
  },
  {
    firstName: "Lewis",
    lastName: "Carroll",
    bio: `Lewis Carroll was the pen name of Charles Lutwidge Dodgson, born in Daresbury, Cheshire, in 1832, the son of a clergyman. He was a lecturer in mathematics at Christ Church, Oxford, for twenty-six years — serious, devout, meticulous — and in his other life an inventor of logic puzzles, a pioneer portrait photographer, and the author of two books that permanently altered the landscape of English literature and of childhood.\n\nAlice's Adventures in Wonderland (1865) began as a story told on a boating trip to the three daughters of the Dean of Christ Church, one of whom — Alice Liddell — gave the heroine her name. Jabberwocky, the poem embedded in the sequel Through the Looking-Glass, is the most successful exercise in pure linguistic invention in English: words that carry meaning without meaning anything, grammar that makes sentences that parse without parsing. Carroll understood with mathematical precision how language generates the illusion of sense, and Jabberwocky plays that trick back on the reader. The nature of his affection for the real Alice has been much debated; the debate has, if anything, obscured the genuine strangeness of his genius.`,
    bioSource: "https://www.poetryfoundation.org/poets/lewis-carroll",
  },
  {
    firstName: "Shel",
    lastName: "Silverstein",
    bio: `Shel Silverstein was born in Chicago in 1930, failed to get a date in high school (his own account), decided he might as well spend his time drawing and writing, and eventually became a cartoonist for Playboy, a songwriter (A Boy Named Sue, written for Johnny Cash), a playwright, and one of the best-loved children's poets in the English language. He insisted he hadn't set out to write for children — Where the Sidewalk Ends (1974) was just poems, and children happened to love them.\n\nSilverstein's appeal is his refusal to talk down: his poems are funny and melancholy by turns, sympathetic to the position of the child who finds rules arbitrary and grown-ups inexplicable, and formally inventive in ways that feel playful rather than difficult. He lived in a houseboat in Sausalito, in a suite at the Algonquin Hotel in New York, and in various other unconventional arrangements; he was profoundly reluctant to be photographed or interviewed, preferring the work to stand on its own. He died in 1999, and a new collection assembled from his papers — Every Thing On It — was published posthumously in 2011.`,
    bioSource: "https://www.poetryfoundation.org/poets/shel-silverstein",
  },
  {
    firstName: "Ogden",
    lastName: "Nash",
    bio: `Ogden Nash was born in Rye, New York, in 1902, dropped out of Harvard after one year, tried briefly and unsuccessfully to teach Latin at his old school, worked in advertising, and found his way to The New Yorker in 1930, where his deliberately bad rhymes and comic free verse immediately found an audience. He published over thirty collections, wrote Broadway musicals, and became the most successful comic poet in American literary history.\n\nNash's technique is deceptively difficult: the apparently terrible rhymes are in fact precisely calculated, the scansion that seems chaotic is actually controlled, and the jokes — when they land, which they usually do — are sharp-edged beneath the whimsy. He wrote with affectionate exasperation about domestic life, middle-class convention, the natural world, and the English language itself, and his willingness to be silly in service of a comic effect that conceals a genuine observation makes him harder to dismiss than he appears. "The cow is of the bovine ilk; / One end is moo, one end is milk" is a perfect poem if a very small one. He died in Baltimore in 1971.`,
    bioSource: "https://www.poetryfoundation.org/poets/ogden-nash",
  },
  {
    firstName: "Roald",
    lastName: "Dahl",
    bio: `Roald Dahl was born in Llandaff, Wales, in 1916, the son of Norwegian immigrants, and had a childhood that a novelist might have invented: his father and sister died within months of each other when he was three, he was beaten by masters at Repton school, he became a fighter pilot in the Second World War, crashed in the Libyan desert, and survived injuries that should have killed him. He began writing short stories while recovering, partly at the suggestion of C. S. Forester, and by the late 1940s was established as one of the most distinctive voices in short fiction — dark, witty, surprising, not quite like anyone else.\n\nThe children's books — Charlie and the Chocolate Factory, James and the Giant Peach, Matilda, The BFG — came later and were written with the same qualities as the adult stories: a delight in the grotesque, a sympathy for the powerless against the powerful, and a refusal to pretend that children can't handle darkness. His Revolting Rhymes (retellings of fairy tales in irreverent verse) and Dirty Beasts demonstrate that he was a natural comic poet. He was also, by his own account and that of others, frequently awful to people he disliked, and his antisemitism is on the record. He died in Oxford in 1990.`,
    bioSource: "https://www.poetryfoundation.org/poets/roald-dahl",
  },
  {
    firstName: "e. e.",
    lastName: "cummings",
    bio: `Edward Estlin Cummings was born in Cambridge, Massachusetts, in 1894, the son of a Unitarian minister who was also a professor at Harvard. He graduated from Harvard, went to France as a volunteer ambulance driver in 1917, was detained in a French concentration camp on suspicion of treasonous correspondence (documented in his prose memoir The Enormous Room), and returned to America committed to painting and poetry simultaneously.\n\nHis typographical experiments — the lowercase self-signature, the eccentric punctuation, the words broken mid-line and scattered across the page — were not ornamental: they were attempts to score the poem for the eye as music is scored for the ear, to make the visual experience of reading part of the meaning. He was also a traditional lyric poet of great beauty — i carry your heart with me(i carry it in my heart) is a love poem of the purest kind — and a satirist of considerable savagery. He was suspicious of crowds, abstractions, and politics, which made him unpopular with the literary left in the 1930s. He painted every day, gave the Charles Eliot Norton Lectures at Harvard, and died in New Hampshire in 1962, reportedly splitting firewood hours before his death.`,
    bioSource: "https://www.poetryfoundation.org/poets/e-e-cummings",
  },
  {
    firstName: "Carl",
    lastName: "Sandburg",
    bio: `Carl Sandburg was born in Galesburg, Illinois, in 1878, the son of Swedish immigrants, and before he became a poet he was, in roughly this order: a milk deliverer, an ice cutter, a thresher hand, a coal shoveller, a porter, a soldier in the Spanish-American War, and a journalist. He brought all of that to his poetry: a knowledge of manual work, a democratic sympathy for the people who do it, and an ear for American speech trained in newsrooms and labour halls.\n\nHis Chicago Poems of 1916 — "Hog Butcher for the World," loud, urban, Whitmanesque — announced a poet who was unapologetically industrial and unapologetically American. His six-volume biography of Abraham Lincoln, which took thirty years to complete, won the Pulitzer Prize. He collected American folk songs in The American Songbag and sang them himself with a guitar. He was three times a Pulitzer Prize winner — twice for poetry, once for history — and by the end of his life a beloved national figure who seemed to embody something genuine about American democratic culture. He died in 1967 at eighty-nine, still writing.`,
    bioSource: "https://www.poetryfoundation.org/poets/carl-sandburg",
  },
];

async function addBios() {
  let updated = 0;
  let notFound = 0;

  for (const entry of bios) {
    const result = await Poet.findOneAndUpdate(
      { firstName: entry.firstName, lastName: entry.lastName },
      { bio: entry.bio, bioSource: entry.bioSource },
      { new: true }
    );

    if (result) {
      console.log(`✅  ${entry.firstName} ${entry.lastName}`);
      updated++;
    } else {
      console.log(`❌  NOT FOUND: ${entry.firstName} ${entry.lastName}`);
      notFound++;
    }
  }

  console.log(`\nDone. Updated: ${updated} | Not found: ${notFound}`);
  process.exit(0);
}

addBios().catch((err) => {
  console.error(err);
  process.exit(1);
});
