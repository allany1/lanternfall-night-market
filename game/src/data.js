// Lanternfall content tables: every card, foe, relic, snack and event in the
// night market. Pure data — the engine in engine.js interprets these rows,
// so balancing a run means editing numbers here, never logic there.
//
// Card fields: cost (energy), kind atk/skl/pow, rarity, art (icon key drawn
// by art.js), text with {n} placeholders filled from the numeric fields,
// and one effect verb the engine knows how to resolve:
//   hit    damage to one foe          hitAll  damage to every foe
//   block  gain block (+draw/energy riders in the extra fields)
//   buff   self status (str/dex/regen/thorns via `status`)
//   debuff foe status (weak/vuln/ember via `status`)
//   draw   draw cards, maybe gain energy / exhaust self
// `plus` holds the upgraded overrides; `exhaust`/`ethereal` are keywords.

export const CARDS = {
  spark:      { name:"Spark Strike",  cost:1, kind:"atk", rar:"starter", art:"lantern",
                dmg:8, text:"Deal {dmg} damage.", plus:{dmg:11} },
  paper:      { name:"Paper Guard",   cost:1, kind:"skl", rar:"starter", art:"umbrella",
                block:8, text:"Gain {block} Block.", plus:{block:11} },
  skewer:     { name:"Skewer Jab",    cost:0, kind:"atk", rar:"common", art:"skewer",
                dmg:4, text:"Deal {dmg} damage.", plus:{dmg:7} },
  twin:       { name:"Twin Lanterns", cost:1, kind:"atk", rar:"common", art:"twin",
                dmg:4, hits:2, text:"Deal {dmg} damage twice.", plus:{dmg:6} },
  steamer:    { name:"Bamboo Steamer",cost:1, kind:"skl", rar:"common", art:"steamer",
                block:6, draw:1, text:"Gain {block} Block. Draw {draw}.", plus:{block:9} },
  fan:        { name:"Gust Fan",      cost:1, kind:"skl", rar:"common", art:"fan",
                status:"weak", amount:2, text:"Apply {amount} Weak.", plus:{amount:3} },
  chili:      { name:"Chili Oil",     cost:1, kind:"atk", rar:"common", art:"chili",
                dmg:5, status:"ember", amount:3, text:"Deal {dmg} damage. Apply {amount} Ember.",
                plus:{dmg:8, amount:4} },
  noodle:     { name:"Longevity Noodles", cost:1, kind:"skl", rar:"common", art:"noodle",
                heal:4, exhaust:true, text:"Heal {heal} HP. Exhaust.", plus:{heal:7} },
  drum:       { name:"Festival Drum", cost:1, kind:"skl", rar:"common", art:"drum",
                draw:2, text:"Draw {draw} cards.", plus:{draw:3} },
  kite:       { name:"Kite String",   cost:1, kind:"atk", rar:"common", art:"kite",
                dmg:6, draw:1, text:"Deal {dmg} damage. Draw {draw}.", plus:{dmg:9} },
  tofu:       { name:"Stinky Tofu",   cost:1, kind:"skl", rar:"common", art:"tofu",
                status:"vuln", amount:2, text:"Apply {amount} Vulnerable.", plus:{amount:3} },
  firework:   { name:"Firework Mortar", cost:2, kind:"atk", rar:"uncommon", art:"firework",
                dmg:9, all:true, text:"Deal {dmg} damage to ALL foes.", plus:{dmg:13} },
  dragon:     { name:"Dragon Dance",  cost:2, kind:"atk", rar:"uncommon", art:"dragon",
                dmg:8, hits:3, text:"Deal {dmg} damage 3 times.", plus:{dmg:11} },
  tea:        { name:"Midnight Tea",  cost:0, kind:"skl", rar:"uncommon", art:"tea",
                energy:1, draw:1, exhaust:true, text:"Gain {energy} Energy. Draw {draw}. Exhaust.",
                plus:{draw:2} },
  awning:     { name:"Stall Awning",  cost:2, kind:"skl", rar:"uncommon", art:"awning",
                block:14, text:"Gain {block} Block.", plus:{block:19} },
  sugar:      { name:"Sugar Painting", cost:1, kind:"pow", rar:"uncommon", art:"sugar",
                status:"str", amount:2, text:"Gain {amount} Strength.", plus:{amount:3} },
  silk:       { name:"Silk Sleeves",  cost:1, kind:"pow", rar:"uncommon", art:"silk",
                status:"dex", amount:2, text:"Gain {amount} Dexterity.", plus:{amount:3} },
  emberrain:  { name:"Ember Rain",    cost:2, kind:"atk", rar:"uncommon", art:"ember",
                status:"ember", amount:4, all:true, text:"Apply {amount} Ember to ALL foes.",
                plus:{amount:6} },
  shadow:     { name:"Shadow Puppet", cost:1, kind:"atk", rar:"uncommon", art:"puppet",
                dmg:11, ethereal:true, text:"Deal {dmg} damage. Ethereal.", plus:{dmg:16} },
  mooncake:   { name:"Mooncake Feast",cost:2, kind:"skl", rar:"uncommon", art:"cake",
                heal:6, block:8, exhaust:true, text:"Heal {heal} HP. Gain {block} Block. Exhaust.",
                plus:{heal:9, block:12} },
  grand:      { name:"Grand Illumination", cost:3, kind:"atk", rar:"rare", art:"grand",
                dmg:26, text:"Deal {dmg} damage.", plus:{dmg:36} },
  stormbreak: { name:"Stormbreak Bell", cost:2, kind:"atk", rar:"rare", art:"bell",
                dmg:14, status:"vuln", amount:2, text:"Deal {dmg} damage. Apply {amount} Vulnerable.",
                plus:{dmg:19, amount:3} },
  thousand:   { name:"Thousand Lanterns", cost:2, kind:"pow", rar:"rare", art:"thousand",
                status:"regen", amount:3, text:"Gain {amount} Regen.", plus:{amount:5} },
  thornstall: { name:"Thornwood Stall", cost:1, kind:"pow", rar:"rare", art:"thorn",
                status:"thorns", amount:4, text:"Gain {amount} Thorns.", plus:{amount:6} },
  encore:     { name:"Encore!",       cost:0, kind:"skl", rar:"rare", art:"encore",
                energy:2, exhaust:true, text:"Gain {energy} Energy. Exhaust.", plus:{energy:3} },
  phoenix:    { name:"Phoenix Kite",  cost:3, kind:"atk", rar:"rare", art:"phoenix",
                dmg:12, all:true, status:"ember", amount:3,
                text:"Deal {dmg} damage and apply {amount} Ember to ALL foes.",
                plus:{dmg:16, amount:4} },
};

export const STARTER_DECK = [
  "spark","spark","spark","spark","paper","paper","paper","paper","skewer","drum",
];

// Foe rows: hp range, a move table the intent picker cycles through with
// weights, and a sprite key for art.js. Moves: atk (dmg, optional hits),
// def (block), buff (strength), hex (player Weak/Vuln), summon is boss-only.
export const FOES = {
  drizzle: { name:"Drizzle Imp",   sprite:"imp",    hp:[19,25], gold:[10,16],
             moves:[{t:"atk",dmg:5,w:3},{t:"hex",status:"weak",amount:1,w:1},{t:"def",block:5,w:1}] },
  gust:    { name:"Gust Sprite",   sprite:"gust",   hp:[16,22], gold:[10,15],
             moves:[{t:"atk",dmg:3,hits:2,w:3},{t:"buff",amount:1,w:1}] },
  puddle:  { name:"Puddle Bully",  sprite:"puddle", hp:[28,36], gold:[12,18],
             moves:[{t:"atk",dmg:8,w:3},{t:"def",block:7,w:2}] },
  hail:    { name:"Hailstone Brute",sprite:"hail",  hp:[38,48], gold:[16,24],
             moves:[{t:"atk",dmg:10,w:3},{t:"atk",dmg:5,hits:2,w:1},{t:"buff",amount:2,w:1}] },
  fog:     { name:"Fog Lantern-Eater",sprite:"fog", hp:[32,40], gold:[16,22],
             moves:[{t:"hex",status:"vuln",amount:1,w:2},{t:"atk",dmg:8,w:3},{t:"def",block:8,w:1}] },
  thunder: { name:"Thunder Herald",sprite:"thunder",hp:[64,76], gold:[38,50], elite:true,
             moves:[{t:"atk",dmg:12,w:3},{t:"atk",dmg:5,hits:3,w:2},{t:"buff",amount:2,w:1},{t:"def",block:12,w:1}] },
  monsoon: { name:"Monsoon Matriarch",sprite:"monsoon",hp:[78,90],gold:[42,55], elite:true,
             moves:[{t:"atk",dmg:14,w:3},{t:"hex",status:"weak",amount:2,w:2},{t:"def",block:14,w:1}] },
  tempest: { name:"THE TEMPEST SOVEREIGN", sprite:"boss", hp:[175,175], gold:[120,120], boss:true,
             moves:[{t:"atk",dmg:16,w:3},{t:"atk",dmg:7,hits:3,w:2},{t:"summon",w:1},
                    {t:"buff",amount:3,w:1},{t:"hex",status:"vuln",amount:2,w:1},{t:"def",block:18,w:1}] },
};

// Encounter pools by map depth band; the engine scales foe HP/damage a
// little as the run climbs so late rooms still bite.
export const ENCOUNTERS = {
  early: [["drizzle"],["gust","drizzle"],["puddle"],["gust","gust"],["drizzle","drizzle"]],
  mid:   [["hail"],["fog","gust"],["puddle","drizzle"],["hail","drizzle"],["fog","fog"]],
  late:  [["hail","fog"],["hail","hail"],["fog","puddle","gust"],["hail","gust","gust"]],
  elite: [["thunder"],["monsoon"]],
  boss:  [["tempest"]],
};

export const RELICS = {
  oilflask: { name:"Brass Oil Flask", icon:"🪔", text:"+1 Energy every turn." },
  jade:     { name:"Jade Abacus",     icon:"🧮", text:"Shop prices are 25% lower." },
  pepper:   { name:"Pepper Charm",    icon:"🌶", text:"Start each combat: apply 3 Ember to all foes." },
  mirror:   { name:"Bronze Mirror",   icon:"🪞", text:"Start each combat with 8 Block." },
  ribbon:   { name:"Red Ribbon",      icon:"🎀", text:"Draw 1 extra card on turn 1." },
  coinpurse:{ name:"Coin Purse",      icon:"👛", text:"Gain 25% more gold from foes." },
  bell:     { name:"Temple Bell",     icon:"🔔", text:"Heal 4 HP after every combat." },
  whetstone:{ name:"Whetstone",       icon:"🪨", text:"Start each combat with 1 Strength." },
  umbrella: { name:"Oiled Umbrella",  icon:"☂", text:"Start each combat with 1 Dexterity." },
  lanternheart:{ name:"Lantern Heart",icon:"🏮", text:"+12 Max HP. Heal 12 now." },
  foxmask:  { name:"Fox Mask",        icon:"🦊", text:"The first attack against you each combat deals 0." },
  teapot:   { name:"Bottomless Teapot",icon:"🫖",text:"Gain 1 Energy on turn 1." },
};

export const SNACKS = {
  bun:    { name:"Pork Bun",    icon:"🥟", text:"Heal 12 HP.", heal:12 },
  candy:  { name:"Haw Candy",   icon:"🍡", text:"Gain 2 Energy.", energy:2 },
  tonic:  { name:"Herb Tonic",  icon:"🧪", text:"Draw 3 cards.", draw:3 },
  bomb:   { name:"Pepper Bomb", icon:"💣", text:"Deal 14 damage to all foes.", dmgAll:14 },
};

export const EVENTS = [
  { id:"fortune", title:"The Fortune Teller", icon:"🔮",
    body:"An old woman shakes her bamboo sticks. “One coin for your fate, keeper — or take the free one and trust the wind.”",
    choices:[
      { label:"Pay 30 gold — upgrade a random card", need:{gold:30}, fx:{gold:-30, upgradeRandom:1} },
      { label:"Trust the wind — 50% heal 10, 50% lose 6 HP", fx:{gamble:{win:{heal:10}, lose:{hurt:6}}} },
      { label:"Walk away", fx:{} },
    ] },
  { id:"shrine", title:"Rain Shrine", icon:"⛩",
    body:"A mossy shrine to the rain god, its offering bowl empty. The storm watches to see what you leave.",
    choices:[
      { label:"Offer 8 HP — gain a random relic", fx:{hurt:8, relic:1} },
      { label:"Offer a card — remove it from your deck", fx:{removeRandom:1, heal:6} },
      { label:"Bow and leave", fx:{heal:3} },
    ] },
  { id:"gambler", title:"Dice Gambler", icon:"🎲",
    body:"“Double or nothing, keeper! My dice are only slightly haunted.”",
    choices:[
      { label:"Bet 40 gold — 55% to win 80", need:{gold:40}, fx:{gamble:{p:.55, win:{gold:80}, lose:{gold:-40}, stake:40}} },
      { label:"Buy his lucky snack — 20 gold", need:{gold:20}, fx:{gold:-20, snack:1} },
      { label:"Keep your coins", fx:{} },
    ] },
  { id:"poet", title:"Drunken Poet", icon:"🍶",
    body:"A poet recites verses to a puddle. “Trade me a story, keeper, and I shall trade you a spark.”",
    choices:[
      { label:"Listen — gain a random rare card", fx:{rareCard:1} },
      { label:"Share your wine — heal 9 HP", fx:{heal:9} },
      { label:"Hurry past", fx:{} },
    ] },
];

export const STATUS_INFO = {
  str:    { label:"Strength",   good:true,  hint:"+damage on attacks" },
  dex:    { label:"Dexterity",  good:true,  hint:"+Block from cards" },
  regen:  { label:"Regen",      good:true,  hint:"heal each turn" },
  thorns: { label:"Thorns",     good:true,  hint:"attackers take damage" },
  weak:   { label:"Weak",       good:false, hint:"attacks deal 25% less" },
  vuln:   { label:"Vulnerable", good:false, hint:"takes 50% more damage" },
  ember:  { label:"Ember",      good:false, hint:"burns at turn start" },
};
