// Every My Tribe team: what the picker shows and what each team's links are built from.
// Columns per team are documented above each table. build-packs.js turns this into
// tools/tribe/packs/*.json.

// MLB: id, city, name, division, color, rival,
//   mlb.com slug, ESPN abbr, ESPN/Spotrac slug, Baseball-Reference code,
//   FanGraphs slug, Savant team id, subreddit, [fan blog name, fan blog url]
const MLB = [
  ["giants", "San Francisco", "Giants", "NL West", "#FD5A1E", "dodgers", "giants", "sf", "san-francisco-giants", "SFG", "giants", 137, "SFGiants", ["McCovey Chronicles", "https://www.mccoveychronicles.com"]],
  ["dodgers", "Los Angeles", "Dodgers", "NL West", "#005A9C", "giants", "dodgers", "lad", "los-angeles-dodgers", "LAD", "dodgers", 119, "Dodgers", ["True Blue LA", "https://www.truebluela.com"]],
  ["padres", "San Diego", "Padres", "NL West", "#2F241D", "dodgers", "padres", "sd", "san-diego-padres", "SDP", "padres", 135, "Padres", ["Gaslamp Ball", "https://www.gaslampball.com"]],
  ["dbacks", "Arizona", "Diamondbacks", "NL West", "#A71930", "dodgers", "dbacks", "ari", "arizona-diamondbacks", "ARI", "diamondbacks", 109, "azdiamondbacks", ["AZ Snake Pit", "https://www.azsnakepit.com"]],
  ["rockies", "Colorado", "Rockies", "NL West", "#33006F", "dbacks", "rockies", "col", "colorado-rockies", "COL", "rockies", 115, "ColoradoRockies", ["Purple Row", "https://www.purplerow.com"]],
  ["cubs", "Chicago", "Cubs", "NL Central", "#0E3386", "cardinals", "cubs", "chc", "chicago-cubs", "CHC", "cubs", 112, "CHICubs", ["Bleed Cubbie Blue", "https://www.bleedcubbieblue.com"]],
  ["cardinals", "St. Louis", "Cardinals", "NL Central", "#C41E3A", "cubs", "cardinals", "stl", "st-louis-cardinals", "STL", "cardinals", 138, "Cardinals", ["Viva El Birdos", "https://www.vivaelbirdos.com"]],
  ["brewers", "Milwaukee", "Brewers", "NL Central", "#12284B", "cubs", "brewers", "mil", "milwaukee-brewers", "MIL", "brewers", 158, "Brewers", ["Brew Crew Ball", "https://www.brewcrewball.com"]],
  ["reds", "Cincinnati", "Reds", "NL Central", "#C6011F", "cardinals", "reds", "cin", "cincinnati-reds", "CIN", "reds", 113, "Reds", ["Red Reporter", "https://www.redreporter.com"]],
  ["pirates", "Pittsburgh", "Pirates", "NL Central", "#27251F", "reds", "pirates", "pit", "pittsburgh-pirates", "PIT", "pirates", 134, "buccos", ["Bucs Dugout", "https://www.bucsdugout.com"]],
  ["braves", "Atlanta", "Braves", "NL East", "#CE1141", "mets", "braves", "atl", "atlanta-braves", "ATL", "braves", 144, "Braves", ["Battery Power", "https://www.batterypower.com"]],
  ["mets", "New York", "Mets", "NL East", "#002D72", "yankees", "mets", "nym", "new-york-mets", "NYM", "mets", 121, "NewYorkMets", ["Amazin' Avenue", "https://www.amazinavenue.com"]],
  ["phillies", "Philadelphia", "Phillies", "NL East", "#E81828", "mets", "phillies", "phi", "philadelphia-phillies", "PHI", "phillies", 143, "Phillies", ["The Good Phight", "https://www.thegoodphight.com"]],
  ["marlins", "Miami", "Marlins", "NL East", "#00A3E0", "braves", "marlins", "mia", "miami-marlins", "MIA", "marlins", 146, "letsgofish", ["Fish On First", "https://fishonfirst.com"]],
  ["nationals", "Washington", "Nationals", "NL East", "#AB0003", "orioles", "nationals", "wsh", "washington-nationals", "WSN", "nationals", 120, "Nationals", ["Federal Baseball", "https://www.federalbaseball.com"]],
  ["astros", "Houston", "Astros", "AL West", "#EB6E1F", "rangers", "astros", "hou", "houston-astros", "HOU", "astros", 117, "Astros", ["The Crawfish Boxes", "https://www.crawfishboxes.com"]],
  ["rangers", "Texas", "Rangers", "AL West", "#003278", "astros", "rangers", "tex", "texas-rangers", "TEX", "rangers", 140, "TexasRangers", ["Lone Star Ball", "https://www.lonestarball.com"]],
  ["mariners", "Seattle", "Mariners", "AL West", "#005C5C", "astros", "mariners", "sea", "seattle-mariners", "SEA", "mariners", 136, "Mariners", ["Lookout Landing", "https://www.lookoutlanding.com"]],
  ["angels", "Los Angeles", "Angels", "AL West", "#BA0021", "dodgers", "angels", "laa", "los-angeles-angels", "LAA", "angels", 108, "angelsbaseball", ["Halo Hangout", "https://halohangout.com"]],
  ["athletics", "Sacramento", "Athletics", "AL West", "#003831", "giants", "athletics", "ath", "athletics", "OAK", "athletics", 133, "OaklandAthletics", ["Athletics Nation", "https://www.athleticsnation.com"]],
  ["yankees", "New York", "Yankees", "AL East", "#0C2340", "redsox", "yankees", "nyy", "new-york-yankees", "NYY", "yankees", 147, "NYYankees", ["Pinstripe Alley", "https://www.pinstripealley.com"]],
  ["redsox", "Boston", "Red Sox", "AL East", "#BD3039", "yankees", "redsox", "bos", "boston-red-sox", "BOS", "red-sox", 111, "redsox", ["Over the Monster", "https://www.overthemonster.com"]],
  ["orioles", "Baltimore", "Orioles", "AL East", "#DF4601", "yankees", "orioles", "bal", "baltimore-orioles", "BAL", "orioles", 110, "orioles", ["Camden Chat", "https://www.camdenchat.com"]],
  ["rays", "Tampa Bay", "Rays", "AL East", "#092C5C", "yankees", "rays", "tb", "tampa-bay-rays", "TBR", "rays", 139, "tampabayrays", ["DRaysBay", "https://www.draysbay.com"]],
  ["bluejays", "Toronto", "Blue Jays", "AL East", "#134A8E", "yankees", "bluejays", "tor", "toronto-blue-jays", "TOR", "blue-jays", 141, "Torontobluejays", ["Bluebird Banter", "https://www.bluebirdbanter.com"]],
  ["guardians", "Cleveland", "Guardians", "AL Central", "#00385D", "tigers", "guardians", "cle", "cleveland-guardians", "CLE", "guardians", 114, "ClevelandGuardians", ["Covering the Corner", "https://www.coveringthecorner.com"]],
  ["tigers", "Detroit", "Tigers", "AL Central", "#0C2340", "guardians", "tigers", "det", "detroit-tigers", "DET", "tigers", 116, "motorcitykitties", ["Bless You Boys", "https://www.blessyouboys.com"]],
  ["twins", "Minnesota", "Twins", "AL Central", "#002B5C", "whitesox", "twins", "min", "minnesota-twins", "MIN", "twins", 142, "minnesotatwins", ["Twinkie Town", "https://www.twinkietown.com"]],
  ["royals", "Kansas City", "Royals", "AL Central", "#004687", "cardinals", "royals", "kc", "kansas-city-royals", "KCR", "royals", 118, "KCRoyals", ["Royals Review", "https://www.royalsreview.com"]],
  ["whitesox", "Chicago", "White Sox", "AL Central", "#27251F", "cubs", "whitesox", "chw", "chicago-white-sox", "CHW", "white-sox", 145, "whitesox", ["South Side Sox", "https://www.southsidesox.com"]],
];

// NFL: id, city, name, division, color, rival,
//   official site, ESPN abbr, ESPN/Spotrac/Over The Cap slug, Pro Football Reference code,
//   subreddit, [fan blog name, fan blog url]
const NFL = [
  ["49ers", "San Francisco", "49ers", "NFC West", "#AA0000", "rams", "https://www.49ers.com", "sf", "san-francisco-49ers", "sfo", "49ers", ["Niners Nation", "https://www.ninersnation.com"]],
  ["rams", "Los Angeles", "Rams", "NFC West", "#003594", "49ers", "https://www.therams.com", "lar", "los-angeles-rams", "ram", "LosAngelesRams", ["Turf Show Times", "https://www.turfshowtimes.com"]],
  ["seahawks", "Seattle", "Seahawks", "NFC West", "#002244", "49ers", "https://www.seahawks.com", "sea", "seattle-seahawks", "sea", "Seahawks", ["Field Gulls", "https://www.fieldgulls.com"]],
  ["az-cardinals", "Arizona", "Cardinals", "NFC West", "#97233F", "seahawks", "https://www.azcardinals.com", "ari", "arizona-cardinals", "crd", "AZCardinals", ["Revenge of the Birds", "https://www.revengeofthebirds.com"]],
  ["cowboys", "Dallas", "Cowboys", "NFC East", "#041E42", "eagles", "https://www.dallascowboys.com", "dal", "dallas-cowboys", "dal", "cowboys", ["Blogging The Boys", "https://www.bloggingtheboys.com"]],
  ["eagles", "Philadelphia", "Eagles", "NFC East", "#004C54", "cowboys", "https://www.philadelphiaeagles.com", "phi", "philadelphia-eagles", "phi", "eagles", ["Bleeding Green Nation", "https://www.bleedinggreennation.com"]],
  ["ny-giants", "New York", "Giants", "NFC East", "#0B2265", "eagles", "https://www.giants.com", "nyg", "new-york-giants", "nyg", "NYGiants", ["Big Blue View", "https://www.bigblueview.com"]],
  ["commanders", "Washington", "Commanders", "NFC East", "#5A1414", "cowboys", "https://www.commanders.com", "wsh", "washington-commanders", "was", "Commanders", ["Hogs Haven", "https://www.hogshaven.com"]],
  ["packers", "Green Bay", "Packers", "NFC North", "#203731", "bears", "https://www.packers.com", "gb", "green-bay-packers", "gnb", "GreenBayPackers", ["Acme Packing Company", "https://www.acmepackingcompany.com"]],
  ["bears", "Chicago", "Bears", "NFC North", "#0B162A", "packers", "https://www.chicagobears.com", "chi", "chicago-bears", "chi", "CHIBears", ["Windy City Gridiron", "https://www.windycitygridiron.com"]],
  ["vikings", "Minnesota", "Vikings", "NFC North", "#4F2683", "packers", "https://www.vikings.com", "min", "minnesota-vikings", "min", "minnesotavikings", ["Daily Norseman", "https://www.dailynorseman.com"]],
  ["lions", "Detroit", "Lions", "NFC North", "#0076B6", "packers", "https://www.detroitlions.com", "det", "detroit-lions", "det", "detroitlions", ["Pride of Detroit", "https://www.prideofdetroit.com"]],
  ["saints", "New Orleans", "Saints", "NFC South", "#101820", "falcons", "https://www.neworleanssaints.com", "no", "new-orleans-saints", "nor", "Saints", ["Canal Street Chronicles", "https://www.canalstreetchronicles.com"]],
  ["falcons", "Atlanta", "Falcons", "NFC South", "#A71930", "saints", "https://www.atlantafalcons.com", "atl", "atlanta-falcons", "atl", "falcons", ["The Falcoholic", "https://www.thefalcoholic.com"]],
  ["panthers", "Carolina", "Panthers", "NFC South", "#0085CA", "falcons", "https://www.panthers.com", "car", "carolina-panthers", "car", "panthers", ["Cat Scratch Reader", "https://www.catscratchreader.com"]],
  ["buccaneers", "Tampa Bay", "Buccaneers", "NFC South", "#D50A0A", "saints", "https://www.buccaneers.com", "tb", "tampa-bay-buccaneers", "tam", "buccaneers", ["Bucs Nation", "https://www.bucsnation.com"]],
  ["chiefs", "Kansas City", "Chiefs", "AFC West", "#E31837", "raiders", "https://www.chiefs.com", "kc", "kansas-city-chiefs", "kan", "KansasCityChiefs", ["Arrowhead Pride", "https://www.arrowheadpride.com"]],
  ["raiders", "Las Vegas", "Raiders", "AFC West", "#000000", "chiefs", "https://www.raiders.com", "lv", "las-vegas-raiders", "rai", "raiders", ["Silver and Black Pride", "https://www.silverandblackpride.com"]],
  ["chargers", "Los Angeles", "Chargers", "AFC West", "#0080C6", "chiefs", "https://www.chargers.com", "lac", "los-angeles-chargers", "sdg", "Chargers", ["Bolts From The Blue", "https://www.boltsfromtheblue.com"]],
  ["broncos", "Denver", "Broncos", "AFC West", "#FB4F14", "raiders", "https://www.denverbroncos.com", "den", "denver-broncos", "den", "DenverBroncos", ["Mile High Report", "https://www.milehighreport.com"]],
  ["patriots", "New England", "Patriots", "AFC East", "#002244", "jets", "https://www.patriots.com", "ne", "new-england-patriots", "nwe", "Patriots", ["Pats Pulpit", "https://www.patspulpit.com"]],
  ["bills", "Buffalo", "Bills", "AFC East", "#00338D", "patriots", "https://www.buffalobills.com", "buf", "buffalo-bills", "buf", "buffalobills", ["Buffalo Rumblings", "https://www.buffalorumblings.com"]],
  ["dolphins", "Miami", "Dolphins", "AFC East", "#008E97", "jets", "https://www.miamidolphins.com", "mia", "miami-dolphins", "mia", "miamidolphins", ["The Phinsider", "https://www.thephinsider.com"]],
  ["jets", "New York", "Jets", "AFC East", "#125740", "patriots", "https://www.newyorkjets.com", "nyj", "new-york-jets", "nyj", "nyjets", ["Gang Green Nation", "https://www.ganggreennation.com"]],
  ["ravens", "Baltimore", "Ravens", "AFC North", "#241773", "steelers", "https://www.baltimoreravens.com", "bal", "baltimore-ravens", "rav", "ravens", ["Baltimore Beatdown", "https://www.baltimorebeatdown.com"]],
  ["steelers", "Pittsburgh", "Steelers", "AFC North", "#101820", "ravens", "https://www.steelers.com", "pit", "pittsburgh-steelers", "pit", "steelers", ["Behind the Steel Curtain", "https://www.behindthesteelcurtain.com"]],
  ["browns", "Cleveland", "Browns", "AFC North", "#311D00", "steelers", "https://www.clevelandbrowns.com", "cle", "cleveland-browns", "cle", "Browns", ["Dawgs By Nature", "https://www.dawgsbynature.com"]],
  ["bengals", "Cincinnati", "Bengals", "AFC North", "#FB4F14", "steelers", "https://www.bengals.com", "cin", "cincinnati-bengals", "cin", "bengals", ["Cincy Jungle", "https://www.cincyjungle.com"]],
  ["texans", "Houston", "Texans", "AFC South", "#03202F", "titans", "https://www.houstontexans.com", "hou", "houston-texans", "htx", "Texans", ["Battle Red Blog", "https://www.battleredblog.com"]],
  ["colts", "Indianapolis", "Colts", "AFC South", "#002C5F", "texans", "https://www.colts.com", "ind", "indianapolis-colts", "clt", "Colts", ["Stampede Blue", "https://www.stampedeblue.com"]],
  ["titans", "Tennessee", "Titans", "AFC South", "#0C2340", "texans", "https://www.tennesseetitans.com", "ten", "tennessee-titans", "oti", "Tennesseetitans", ["Music City Miracles", "https://www.musiccitymiracles.com"]],
  ["jaguars", "Jacksonville", "Jaguars", "AFC South", "#006778", "titans", "https://www.jaguars.com", "jax", "jacksonville-jaguars", "jax", "Jaguars", ["Big Cat Country", "https://www.bigcatcountry.com"]],
];

// Names that appear twice across leagues get the city in front wherever space is short.
const SHORT = { giants: "SF Giants", "ny-giants": "NY Giants", cardinals: "STL Cardinals", "az-cardinals": "AZ Cardinals" };

module.exports = { MLB, NFL, SHORT };
