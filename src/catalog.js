// Brightwater: catalog.js

var ZONES = [
  null,
  { k: "R1", name: "Homes", den: "low density", cost: 8, text: "Houses and terraces. Quiet streets, few services needed." },
  { k: "R2", name: "Apartments", den: "high density", cost: 18, lvl: 4, text: "Blocks and towers. Needs good services to grow tall." },
  { k: "C1", name: "Shops", den: "low density", cost: 8, text: "Corner shops and small malls. Put them near homes." },
  { k: "C2", name: "Downtown", den: "high density", cost: 18, lvl: 5, text: "Department stores and hotels. Brings heavy traffic." },
  { k: "IN", name: "Industry", den: "factories", cost: 8, text: "Jobs and goods, but noisy and dirty. Keep it downwind." },
  { k: "OF", name: "Offices", den: "clean jobs", cost: 20, lvl: 5, text: "Clean, well-paid work for educated residents." }
];
var S = {
  watertower: { c: "water", n: "Water tower", w: 1, d: 1, cost: 1800, up: 45, water: 220, t: "A quick start. Works anywhere." },
  pump: { c: "water", n: "Pumping station", w: 2, d: 2, cost: 5200, up: 130, water: 1100, shore: 1, t: "High output, but must stand on a shore." },
  sewage: { c: "water", n: "Sewage works", w: 3, d: 3, cost: 6500, up: 170, sewage: 1300, pol: [4, 0.35], t: "Treats waste water. Smells a little." },
  wind: { c: "power", n: "Wind turbine", w: 1, d: 1, cost: 2200, up: 40, power: 16, noise: [4, 0.3], windy: 1, t: "Clean. Makes more on high ground and by the sea." },
  coal: { c: "power", n: "Coal plant", w: 3, d: 3, cost: 9500, up: 360, power: 130, pol: [11, 0.95], noise: [6, 0.5], t: "Cheap bulk power with heavy smoke." },
  gas: { c: "power", n: "Gas plant", w: 2, d: 2, cost: 15e3, up: 420, power: 150, pol: [6, 0.45], noise: [5, 0.4], lvl: 4, t: "Compact, with half the smoke of coal." },
  solar: { c: "power", n: "Solar farm", w: 3, d: 3, cost: 17e3, up: 150, power: 75, lvl: 5, t: "Silent and clean, but hungry for land." },
  nuclear: { c: "power", n: "Nuclear plant", w: 4, d: 4, cost: 78e3, up: 1500, power: 780, lvl: 8, noise: [6, 0.3], t: "Enough for a metropolis." },
  landfill: { c: "waste", n: "Landfill", w: 3, d: 3, cost: 3800, up: 110, trash: 260, pol: [6, 0.6], t: "Cheap, ugly, and unpopular with neighbours." },
  incinerator: { c: "waste", n: "Incinerator", w: 2, d: 2, cost: 12e3, up: 300, trash: 620, power: 25, pol: [6, 0.42], lvl: 4, t: "Burns waste and returns some power." },
  recycle: { c: "waste", n: "Recycling centre", w: 2, d: 2, cost: 14500, up: 260, trash: 480, lvl: 5, t: "Clean handling of waste, with no smoke." },
  fire: { c: "safety", n: "Fire station", w: 2, d: 2, cost: 4200, up: 130, cov: ["fire", 26, 0.95], trucks: 2, t: "Sends two engines. Lowers fire risk along nearby roads." },
  firehq: { c: "safety", n: "Fire headquarters", w: 3, d: 3, cost: 16e3, up: 380, cov: ["fire", 50, 1], trucks: 5, lvl: 5, t: "Five engines and a helipad for a large district." },
  police: { c: "safety", n: "Police station", w: 2, d: 2, cost: 4600, up: 140, cov: ["police", 26, 0.95], lvl: 2, t: "Keeps crime down within reach by road." },
  policehq: { c: "safety", n: "Police headquarters", w: 3, d: 3, cost: 18e3, up: 420, cov: ["police", 50, 1], lvl: 5, t: "Covers a whole side of the city." },
  clinic: { c: "health", n: "Clinic", w: 2, d: 2, cost: 4800, up: 150, cov: ["health", 24, 0.85], cap: 2200, lvl: 2, t: "Everyday care for 2,200 residents." },
  hospital: { c: "health", n: "Hospital", w: 3, d: 3, cost: 24e3, up: 640, cov: ["health", 48, 1], cap: 14e3, lvl: 5, t: "Full care for 14,000 residents." },
  school: { c: "school", n: "Primary school", w: 2, d: 2, cost: 5200, up: 160, cov: ["edu1", 24, 1], cap: 1800, lvl: 2, t: "The first step: homes near a school reach higher levels." },
  high: { c: "school", n: "High school", w: 3, d: 3, cost: 13500, up: 340, cov: ["edu2", 34, 1], cap: 5e3, lvl: 4, t: "Skilled workers let industry and shops improve." },
  university: { c: "school", n: "University", w: 4, d: 4, cost: 42e3, up: 900, cov: ["edu3", 60, 1], cap: 18e3, lvl: 6, t: "Graduates fill offices and clean industry." },
  library: { c: "school", n: "Library", w: 2, d: 1, cost: 4e3, up: 90, park: [7, 0.35], cov: ["edu1", 12, 0.5], cap: 500, lvl: 3, t: "A small lift to learning and land value." },
  park1: { c: "parks", n: "Pocket park", w: 1, d: 1, cost: 500, up: 12, park: [5, 0.4], t: "Four trees, a fountain and a bench." },
  play: { c: "parks", n: "Playground", w: 1, d: 1, cost: 650, up: 14, park: [5, 0.45], t: "Slides and swings for families." },
  plaza: { c: "parks", n: "Paved plaza", w: 1, d: 1, cost: 800, up: 16, park: [5, 0.45], t: "Suits downtown blocks." },
  park2: { c: "parks", n: "Lake park", w: 2, d: 2, cost: 2600, up: 45, park: [8, 0.7], lvl: 2, t: "A pond, a bandstand and old trees." },
  sports: { c: "parks", n: "Sports ground", w: 2, d: 2, cost: 3400, up: 60, park: [9, 0.65], lvl: 3, t: "A floodlit pitch and two courts." },
  garden: { c: "parks", n: "Botanical garden", w: 3, d: 3, cost: 11e3, up: 160, park: [13, 0.95], lvl: 5, t: "Glasshouse and flower beds. Lifts a whole district." },
  bus: { c: "transit", n: "Bus depot", w: 2, d: 2, cost: 6e3, up: 220, cov: ["transit", 28, 0.7], lvl: 3, t: "Takes about a third of trips off nearby roads." },
  metro: { c: "transit", n: "Metro station", w: 1, d: 1, cost: 9e3, up: 260, cov: ["transit", 16, 1], lvl: 5, t: "Best in pairs: each station serves the streets around it." },
  airport: { c: "transit", n: "Airport", w: 7, d: 4, cost: 95e3, up: 1600, noise: [12, 0.8], tour: 900, lvl: 8, one: 1, t: "Planes, visitors and noise. Boosts shops and offices." },
  cityhall: { c: "marks", n: "City hall", w: 3, d: 3, cost: 12e3, up: 120, park: [14, 0.6], lvl: 3, one: 1, happy: 3, t: "Civic pride. Unlocks city policies." },
  wheel: { c: "marks", n: "Ferris wheel", w: 2, d: 2, cost: 16e3, up: 140, park: [12, 0.8], tour: 180, lvl: 4, one: 1, t: "A slow turn above the rooftops. Lovely at night." },
  museum: { c: "marks", n: "Modern museum", w: 3, d: 3, cost: 26e3, up: 260, park: [14, 0.85], tour: 320, lvl: 6, one: 1, t: "Odd angles, famous visitors." },
  stadium: { c: "marks", n: "Stadium", w: 4, d: 4, cost: 48e3, up: 480, park: [16, 0.8], noise: [6, 0.4], tour: 600, lvl: 7, one: 1, t: "Match days fill the shops." },
  spire: { c: "marks", n: "Lookout spire", w: 2, d: 2, cost: 6e4, up: 350, park: [18, 1], tour: 700, lvl: 8, one: 1, t: "A sky deck over the whole region." },
  arcology: { c: "marks", n: "Garden arcology", w: 4, d: 4, cost: 24e4, up: 900, park: [20, 1], lvl: 10, one: 1, home: 5e3, happy: 5, t: "Five thousand people in one green tower. The final project." }
};
var CATS = [
  { k: "roads", n: "Roads" },
  { k: "zones", n: "Zones" },
  { k: "power", n: "Power" },
  { k: "water", n: "Water" },
  { k: "waste", n: "Waste" },
  { k: "safety", n: "Safety" },
  { k: "health", n: "Health" },
  { k: "school", n: "Schools" },
  { k: "parks", n: "Parks" },
  { k: "transit", n: "Transit" },
  { k: "marks", n: "Landmarks" },
  { k: "land", n: "Land" }
];
var LEVELS = [
  // population, title, cash reward
  [0, "Settlement", 0],
  [120, "Hamlet", 6e3],
  [400, "Village", 9e3],
  [1e3, "Small town", 14e3],
  [2400, "Town", 22e3],
  [5e3, "Large town", 32e3],
  [9e3, "City", 48e3],
  [16e3, "Big city", 7e4],
  [28e3, "Metropolis", 11e4],
  [45e3, "Megacity", 18e4]
];
var POLICIES = {
  smoke: { n: "Smoke alarms", t: "Halves fire risk.", per: 0.05 },
  recycle: { n: "Kerbside recycling", t: "A quarter less garbage.", per: 0.07 },
  transit: { n: "Free transit", t: "A third more trips by bus and metro.", per: 0.12 },
  watch: { n: "Neighbourhood watch", t: "Less crime where police are thin.", per: 0.05 },
  green: { n: "Clean air rules", t: "Industry pollutes 35% less and pays 10% less tax.", per: 0.04 },
  shops: { n: "Late opening", t: "Shops earn 12% more; nights are noisier.", per: 0.03 }
};

export { CATS, LEVELS, POLICIES, S, ZONES };
