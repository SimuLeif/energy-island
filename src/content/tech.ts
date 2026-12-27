// All facts about the technologies, in one place. Used by the Teknik wiki,
// the Drift page and (later) the fact cards in the game.
// Texts about the lab's equipment come from the previous website.

import { ICONS } from './icons';

export type TechCategory = 'produktion' | 'lagring' | 'forbrukning' | 'nat' | 'begrepp';

export interface Tech {
  id: string;
  name: string;
  /** Icon (inline SVG) shown in a round badge. */
  icon: string;
  /** CSS colour for the badge. */
  color: string;
  category: TechCategory;
  /** The energy conversion chain, e.g. Sun -> DC -> AC. */
  chain?: string[];
  /** One or two sentences. Also used on the fact cards in the game. */
  short: string;
  /** How it works (electrically). */
  how: string;
  /** Heat and losses. */
  heat?: string;
  /** Its role in the grid. */
  role: string;
  /** In the lab (shown if the lab has it). */
  lab?: string;
  /** About Energiön, the game island. */
  island?: string;
  /** True if the technology exists on the island in the game today. */
  onIsland?: boolean;
  facts?: string[];
  related?: string[];
}

export const CATEGORIES: { id: TechCategory; label: string }[] = [
  { id: 'produktion', label: 'Produktion' },
  { id: 'lagring', label: 'Lagring' },
  { id: 'forbrukning', label: 'Förbrukning' },
  { id: 'nat', label: 'Nätet' },
  { id: 'begrepp', label: 'Begrepp' },
];

export const TECH: Tech[] = [
  // ------------------------------------------------------------ production
  {
    id: 'solceller', onIsland: true, name: 'Solceller', icon: ICONS.sun, color: 'var(--solar)', category: 'produktion',
    chain: ['Solstrålning', 'Likström', 'Växelström'],
    short: 'Gör el av solljus. Utsläppsfri, men producerar bara när det är ljust och mindre när det är molnigt.',
    how: 'Solceller producerar likström. En inverter omvandlar den till växelström och synkroniserar spänning och frekvens med AC-bussen.',
    heat: 'En del av solenergin blir värme i panelen. Högre celltemperatur sänker normalt den elektriska verkningsgraden.',
    role: 'Ger utsläppsfri men väderberoende produktion dagtid. Behöver kombineras med reglerbar produktion eller lagring.',
    lab: 'Labbets solceller syns på Driftsidan. Produktionen följer dagsljuset och når sin topp mitt på dagen.',
    island: 'Solcellsparken kan ge upp till 35 MW. I fri lek ger den exakt det du ställer in. I senare nivåer bestämmer vädret hur mycket som finns att få.',
    facts: [
      'Vanliga kiselpaneler gör el av ungefär 18–23 % av solljuset som träffar dem.',
      'På Åland ger solen mest el från maj till augusti och mycket lite i december och januari.',
    ],
    related: ['batteri', 'vatgas', 'vindkraft'],
  },
  {
    id: 'vindkraft', onIsland: true, name: 'Vindkraft', icon: ICONS.wind, color: 'var(--wind)', category: 'produktion',
    chain: ['Vind', 'Rotation', 'Elektricitet'],
    short: 'Gör el av vindens rörelse. Kan producera dygnet runt men varierar med vinden och går inte att beställa fram.',
    how: 'Rotorn driver en generator. I modern vindkraft anpassar en kraftelektronisk omriktare den varierande generatorfrekvensen till AC-bussens 50 Hz.',
    heat: 'Friktion, generatorförluster och kraftelektronik ger värme som måste ledas bort. Huvuddelen av vindens energi passerar dock turbinen.',
    role: 'Kan producera under hela dygnet men varierar med vinden. Omriktarstyrningen avgör hur turbinen bidrar till spänning och frekvens.',
    lab: 'Labbets vindkraftverk syns på Driftsidan och producerar även när solen inte gör det.',
    island: 'Vindkraften är öns största kraftkälla: tre vindkraftverk som du startar ett i taget. Tillsammans ger de upp till 60 MW när det blåser ordentligt.',
    facts: [
      'Effekten ökar ungefär med vindhastigheten i kubik: dubbelt så mycket vind ger ungefär åtta gånger så mycket effekt, upp till turbinens maxeffekt.',
      'Vindkraft är Ålands största egna elkälla.',
    ],
    related: ['solceller', 'batteri', 'frekvens'],
  },
  {
    id: 'biokraft', onIsland: true, name: 'Biokraft', icon: ICONS.leaf, color: '#8fae7a', category: 'produktion',
    chain: ['Biobränsle', 'Ånga', 'Elektricitet'],
    short: 'Eldar flis och andra biobränslen. Styrbar, så den går att öka och minska när man vill, men bränslet är begränsat.',
    how: 'Bränslet eldas i en panna. Värmen gör ånga som driver en turbin och en generator.',
    heat: 'Bara en del av bränslets energi blir el. Resten blir värme. I ett kraftvärmeverk används värmen till fjärrvärme, så nästan allt kommer till nytta.',
    role: 'Ger planerbar, förnybar el när sol och vind inte räcker. Begränsas av hur mycket bränsle som finns och av att pannan inte kan ändras hur snabbt som helst.',
    island: 'Biokraftverket kan ge upp till 30 MW. Röken ur skorstenen visar hur hårt det går.',
    facts: [
      'Biobränsle räknas som förnybart eftersom ny skog växer upp och binder koldioxiden igen.',
    ],
    related: ['diesel', 'vatgas'],
  },
  {
    id: 'diesel', name: 'Dieselgenerator', icon: ICONS.engine, color: 'var(--diesel)', category: 'produktion',
    chain: ['Bränsle', 'Rotation', 'Elektricitet'],
    short: 'Reservkraft som alltid går att starta. Ger stabilitet men förbrukar bränsle och släpper ut koldioxid.',
    how: 'Dieselmotorn driver en synkrongenerator. Den kan bilda nät, hålla spänning och frekvens samt ge hög kortslutningsström.',
    heat: 'En stor del av bränsleenergin lämnar systemet som värme i kylning och avgaser. Värmen kan återvinnas i ett kraftvärmesystem.',
    role: 'Ger planerbar effekt och stabilitet när sol och vind inte räcker, men orsakar bränsleförbrukning och koldioxidutsläpp.',
    lab: 'Dieselgeneratorn står i standby och startar vid stora laster. Driftsidan räknar hur mycket koldioxid den har släppt ut under dygnet.',
    island: 'Finns inte på ön än. Den kan komma i en senare nivå som reservkraft, med en mätare för koldioxidutsläppen.',
    facts: ['Varje liter diesel ger ungefär 2,7 kg koldioxid när den förbränns.'],
    related: ['biokraft', 'batteri'],
  },

  // ------------------------------------------------------------ storage
  {
    id: 'batteri', onIsland: true, name: 'Batteri & inverter', icon: ICONS.battery, color: 'var(--battery)', category: 'lagring',
    chain: ['Växelström', 'Inverter', 'Kemisk lagring'],
    short: 'Lagrar el och kan ge eller ta effekt på bråkdelen av en sekund. Snabbt, men energin räcker bara en begränsad tid.',
    how: 'Batteriet lagrar energin på likströmssidan, och invertern kopplar lagret till AC-bussen. Den kan reagera snabbt och köras grid-following eller grid-forming.',
    heat: 'Laddning, urladdning och kraftelektronik ger värme. Temperaturkontroll påverkar säkerhet, tillgänglig effekt och batteriets livslängd.',
    role: 'Tar snabba effektförändringar och kan hålla nätet stabilt medan långsammare resurser startar. Energin räcker under en begränsad tid.',
    lab: 'Labbets batteri syns på Driftsidan med laddningsnivå i procent. Det laddar när det finns överskott och laddar ur när det behövs.',
    island: 'Batteriet ansluts med spaken. Sedan jämnar det automatiskt ut skillnaden mellan produktion och förbrukning, upp till 20 MW och så länge de 40 MWh räcker.',
    related: ['vatgas', 'frekvens'],
  },
  {
    id: 'vatgas', onIsland: true, name: 'Vätgas', icon: ICONS.hydrogen, color: 'var(--hydrogen)', category: 'lagring',
    chain: ['Elektricitet', 'Vätgas', 'Elektricitet'],
    short: 'Lagrar el som vätgas. Elektrolysören tar överskottsel, och bränslecellen ger el tillbaka. Kan lagra länge, men mycket energi går förlorad på vägen.',
    how: 'Elektrolysören är en reglerbar last som delar vatten i vätgas och syrgas. Bränslecellen omvandlar sedan vätgasens kemiska energi tillbaka till likström, och därefter till växelström.',
    heat: 'Både elektrolysör och bränslecell avger värme. Den låga verkningsgraden för hela kedjan gör värmeåtervinning viktig när hela energisystemet bedöms.',
    role: 'Lagrar större energimängder under längre tid än batteriet, till exempel från en blåsig vecka till en vindstilla. Reagerar långsammare och förlorar mer energi i omvandlingskedjan.',
    lab: 'Labbets vätgassystem syns på Driftsidan. Elektrolysören tar emot överskott, och bränslecellen kan ge effekt på kvällen.',
    island: 'Reglaget har nollan i mitten. Åt höger kör bränslecellen (upp till +30 MW), åt vänster elektrolysören (upp till −30 MW). Tanken rymmer 600 MWh. Av elen som går in kommer ungefär 36 % tillbaka.',
    facts: [
      'Elektrolys: el delar vatten (H₂O) i vätgas (H₂) och syrgas (O₂).',
      'Bränslecell: vätgas och syre från luften blir el, värme och vatten. Det blir inga avgaser.',
    ],
    related: ['batteri', 'vindkraft'],
  },

  // ------------------------------------------------------------ consumption
  {
    id: 'bostader', onIsland: true, name: 'Bostäder', icon: ICONS.house, color: 'var(--orange)', category: 'forbrukning',
    short: 'Hem med belysning, matlagning, varmvatten och ofta elvärme. Förbrukningen är störst på morgonen och kvällen.',
    how: 'Bostädernas elbehov består av många små laster: belysning, vitvaror, elektronik och i många hus uppvärmning. Varje apparat är liten, men tillsammans blir det en stor och ganska förutsägbar kurva.',
    role: 'Den största förbrukaren på de flesta öar. Förbrukningen följer ett dygnsmönster: låg på natten, toppar på morgonen och kvällen, och högre på vintern.',
    island: 'Bostäderna kan behöva upp till 45 MW. Fönstren tänds när de får el och flimrar när elen inte räcker.',
    related: ['varmepump', 'frekvens'],
  },
  {
    id: 'industri', onIsland: true, name: 'Fabrik', icon: ICONS.factory, color: 'var(--orange)', category: 'forbrukning',
    short: 'Stora maskiner och processer som ofta går jämnt dygnet runt. Vissa kan flytta förbrukning till tider när det finns mycket el.',
    how: 'Industrins förbrukning kommer från motorer, pumpar, ugnar och tryckluft. Den är ofta jämn, men en stor maskin som startar ger ett tydligt hopp i förbrukningen.',
    role: 'En stor och ofta jämn last. Industri som kan pausa eller flytta delar av sin förbrukning är ett värdefullt verktyg för att hålla balansen.',
    island: 'Fabriken kan behöva upp till 45 MW.',
    related: ['lastbank', 'bostader'],
  },
  {
    id: 'sjukhus', onIsland: true, name: 'Sjukhus', icon: ICONS.hospital, color: 'var(--red)', category: 'forbrukning',
    short: 'Måste alltid ha el. Har egen reservkraft och prioriteras när elen inte räcker.',
    how: 'Sjukhus har livsviktig utrustning, operationssalar, ventilation och kyla. Viktiga delar har avbrottsfri kraft med batterier och en reservgenerator.',
    role: 'När det blir underskott kan nätoperatören koppla bort andra laster för att skydda viktiga funktioner, till exempel sjukhus.',
    island: 'Sjukhuset behöver upp till 10 MW. I en senare nivå får sjukhuset förtur när elen inte räcker.',
    related: ['frekvens', 'diesel'],
  },
  {
    id: 'varmepump', name: 'Värmepump', icon: ICONS.heatpump, color: '#5fb0c9', category: 'forbrukning',
    chain: ['Elektricitet', 'Kompressor', 'Värme'],
    short: 'Flyttar värme med hjälp av el och ger ungefär tre gånger mer värme än den använder el. Kan bli en flexibel last.',
    how: 'Elmotorn driver en kompressor och ger en varierande last på nätet. Startförlopp och styrning påverkar effektbehovet.',
    heat: 'Värmepumpen flyttar värme från en kallare till en varmare sida. Därför kan avgiven värme vara flera gånger större än tillförd el. Förhållandet uttrycks med COP.',
    role: 'Kopplar elsystemet till värmesystemet och kan bli en flexibel last när byggnaden eller en ackumulatortank lagrar värme.',
    lab: 'Labbets värmepumpar ger en baslast som är högst på morgonen och kvällen. Driftsidan visar COP.',
    island: 'Finns inte på ön än. De kan komma i en senare nivå som flexibel förbrukning.',
    facts: ['COP 3 betyder att 1 kWh el ger 3 kWh värme.'],
    related: ['bostader', 'lastbank'],
  },
  {
    id: 'lastbank', name: 'Resistiv lastbank', icon: ICONS.resistor, color: 'var(--load)', category: 'forbrukning',
    chain: ['Elektricitet', 'Resistans', 'Värme'],
    short: 'En styrbar last som gör el till värme. Används för att prova systemet och kan ta hand om överskott.',
    how: 'Lastbanken ger en känd och styrbar aktiv effekt med effektfaktor nära ett. Laststeg gör systemets dynamiska respons lätt att studera.',
    heat: 'Nästan all tillförd el omvandlas till värme. Kylflödet måste föra bort samma effekt som lastbanken förbrukar.',
    role: 'Används för kontrollerade laststeg, prov av generatorer och demonstrationer av effektbalans i microgridet.',
    lab: 'Lastbanken kopplas in i tydliga steg (20 och 40 kW) så att man kan se hur systemet svarar.',
    island: 'Finns inte på ön än. Den kan komma i en senare nivå som ett sätt att ta hand om överskott.',
    related: ['frekvens', 'diesel'],
  },

  // ------------------------------------------------------------ grid
  {
    id: 'elnat', name: 'Elnät och kabel', icon: ICONS.pylon, color: 'var(--grid)', category: 'nat',
    chain: ['Kraftsystem', 'Transformator', 'AC-buss'],
    short: 'Förbindelsen till det större kraftsystemet. Kan leverera och ta emot el och fungerar som referens för spänning och frekvens.',
    how: 'Det yttre nätet kan leverera eller ta emot aktiv och reaktiv effekt. I nätansluten drift fungerar det normalt som referens för spänning och frekvens.',
    heat: 'Transformatorer och kablar får resistiva förluster som blir värme. Förlusterna ökar ungefär med strömmens kvadrat.',
    role: 'Täcker obalans mellan lokal produktion och förbrukning. Vid ö-drift måste en lokal källa i stället bilda nätet.',
    lab: 'Labbet är nätanslutet. Driftsidan visar om labbet köper (import) eller säljer (export) el.',
    island: 'Energiön har ingen kabel, eftersom målet är att ön ska klara sig själv. Därför måste produktion och förbrukning alltid vara lika stora på ön.',
    facts: ['Åland är anslutet till både Sverige och Finland med sjökablar.'],
    related: ['frekvens', 'spanning'],
  },

  // ------------------------------------------------------------ concepts
  {
    id: 'frekvens', onIsland: true, name: 'Frekvens och balans', icon: ICONS.hertz, color: '#3d4248', category: 'begrepp',
    short: 'Nätets frekvens, 50 Hz, visar om produktion och förbrukning är i balans. Är produktionen för liten sjunker frekvensen, och är den för stor stiger frekvensen.',
    how: 'Alla generatorer i ett växelströmsnät snurrar i takt. När förbrukningen är större än produktionen bromsas de och frekvensen sjunker. När produktionen är större ökar farten och frekvensen stiger.',
    role: 'I Norden ska frekvensen normalt hållas mellan 49,9 och 50,1 Hz. Om den sjunker för mycket kopplas förbrukning bort automatiskt för att rädda nätet.',
    island: 'Visarna på kontrolltornet och på stationernas skyltar står rakt upp vid 50 Hz. I spelet räknas nätet som i balans när skillnaden mellan produktion och förbrukning är högst 0,5 MW.',
    related: ['spanning', 'batteri'],
  },
  {
    id: 'spanning', onIsland: true, name: 'Spänning', icon: ICONS.volt, color: '#3d4248', category: 'begrepp',
    short: 'Spänningen ska hållas inom ett smalt band runt det nominella värdet: 230 V i vägguttaget, 400 V mellan faserna.',
    how: 'Spänningen beror på hur mycket ström som flyter och var i nätet man mäter. Transformatorer och kraftelektronik justerar den.',
    role: 'För låg spänning gör att motorer och apparater fungerar dåligt, och för hög kan skada dem. I verkligheten styrs spänningen främst med reaktiv effekt.',
    island: 'I spelet är det förenklat: spänningen följer balansen och stiger vid överskott och sjunker vid underskott.',
    related: ['frekvens', 'elnat'],
  },
];

export const techById = (id: string): Tech | undefined => TECH.find((t) => t.id === id);

/** Which wiki article belongs to each station in the game. */
export const GAME_STATION_TECH: Record<string, string> = {
  wind: 'vindkraft',
  solar: 'solceller',
  bio: 'biokraft',
  hydrogen: 'vatgas',
  battery: 'batteri',
  housing: 'bostader',
  factory: 'industri',
  hospital: 'sjukhus',
};
