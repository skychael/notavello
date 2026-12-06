// Builds tools/tribe/packs/*.json (one per tribe, plus shared "more" packs and index.json)
// from teams.js and sources/*.tsv. Run: node tribe-automation/build-packs.js
const fs = require("fs");
const path = require("path");
const { MLB, NFL, SHORT } = require("./teams");

const OUT = path.join(__dirname, "..", "tools", "tribe", "packs");
const link = (name, url, note) => (note ? { name, url, note } : { name, url });

function tsv(file) {
  return fs.readFileSync(path.join(__dirname, "sources", file), "utf8").trim().split(/\r?\n/).map((line) => {
    const [kind, section, name, url, note] = line.split("\t");
    return { kind, section, name, url, note };
  });
}
function sectionsFrom(rows, rename = {}) {
  const out = [];
  for (const r of rows) {
    const title = rename[r.section] || r.section;
    let s = out.find((x) => x.title === title);
    if (!s) out.push((s = { title, links: [] }));
    s.links.push(link(r.name, r.url, r.note));
  }
  return out;
}

// Extra local links for teams we researched by hand.
const LOCAL = {
  giants: [
    link("KNBR", "https://www.knbr.com", "Giants radio, call-in shows"),
    link("NBC Sports Bay Area", "https://www.nbcsportsbayarea.com/mlb/san-francisco-giants/", "The TV home of the Giants"),
    link("SF Chronicle", "https://www.sfchronicle.com/sports/giants/", "The hometown paper's beat writers"),
    link("Around the Foghorn", "https://aroundthefoghorn.com", "Another fan blog"),
    link("Sacramento River Cats", "https://www.milb.com/sacramento", "Triple-A: who's coming up next"),
  ],
  dodgers: [link("Oklahoma City Comets", "https://www.milb.com/oklahoma-city", "Triple-A: who's coming up next")],
  "49ers": [link("KNBR", "https://www.knbr.com", "49ers radio, call-in shows"), link("Levi's Stadium", "https://www.levisstadium.com", "Getting to the game")],
  rams: [link("SoFi Stadium", "https://www.sofistadium.com", "Getting to the game")],
};

const index = [];
const packs = {};
function add(entry, sections, more) {
  const local = LOCAL[entry.id];
  if (local) sections.push({ title: "Local", links: local });
  index.push(entry);
  packs[entry.id] = { ...entry, more, sections };
}

for (const [id, city, name, division, color, rival, slug, espn, long, br, fg, savant, sub, blog] of MLB) {
  const sections = [
    { title: "Follow", links: [
      link("Official site", `https://www.mlb.com/${slug}`, "News, video and tickets"),
      link("Schedule", `https://www.mlb.com/${slug}/schedule`, "Every game, with TV and radio"),
      link(blog[0], blog[1], "Fan blog: game threads and long reads"),
      link(`r/${sub}`, `https://www.reddit.com/r/${sub}/`, "Fans arguing in real time"),
      link("ESPN", `https://www.espn.com/mlb/team/_/name/${espn}/${long}`, "Scores, standings and stats"),
    ] },
    { title: "Dig in", links: [
      link("Depth chart", `https://www.fangraphs.com/roster-resource/depth-charts/${fg}`, "Who's starting, who's hurt, who's next"),
      link("FanGraphs", `https://www.fangraphs.com/teams/${fg}`, "Advanced stats for every player"),
      link("Baseball Savant", `https://baseballsavant.mlb.com/team/${savant}`, "Statcast: exit velocity, spin, sprint speed"),
      link("Baseball-Reference", `https://www.baseball-reference.com/teams/${br}/`, "Every season in team history"),
      link("Payroll", `https://www.spotrac.com/mlb/${long}/`, "Who's paid what, and for how long"),
      link("Trade rumors", `https://www.mlbtraderumors.com/${id === "athletics" ? "oakland-athletics" : long}`, "Every rumor, signing and trade"),
      link("Top prospects", `https://www.mlb.com/prospects/${slug}`, "The farm system's top 30"),
    ] },
    { title: "The ballpark", links: [
      link("Ballpark guide", `https://www.mlb.com/${slug}/ballpark`, "Getting there, food, bag rules"),
      link("Team history", `https://www.mlb.com/${slug}/history`, "Retired numbers, records, the old days"),
    ] },
  ];
  add({ id, name, short: SHORT[id] || name, city, group: "Baseball", division, color, rival }, sections, "more-baseball");
}

for (const [id, city, name, division, color, rival, site, espn, long, pfr, sub, blog] of NFL) {
  const ourlads = { ari: "ARZ", wsh: "WAS" }[espn] || espn.toUpperCase();
  const sections = [
    { title: "Follow", links: [
      link("Official site", site, "News, video and tickets"),
      link(blog[0], blog[1], "Fan blog: game threads and long reads"),
      link(`r/${sub}`, `https://www.reddit.com/r/${sub}/`, "Fans arguing in real time"),
      link("ESPN", `https://www.espn.com/nfl/team/_/name/${espn}/${long}`, "Scores, standings and stats"),
      link("NFL.com", `https://www.nfl.com/teams/${long}/`, "Schedule and roster"),
    ] },
    { title: "Dig in", links: [
      link("Depth chart", `https://www.ourlads.com/nfldepthcharts/depthchart/${ourlads}`, "Who's starting at every position"),
      link("Injuries", `https://www.espn.com/nfl/team/injuries/_/name/${espn}/${long}`, "Who's out this week"),
      link("Pro Football Reference", `https://www.pro-football-reference.com/teams/${pfr}/`, "Every season in team history"),
      link("Salary cap", `https://overthecap.com/salary-cap/${long}`, "Cap space, dead money, contracts"),
      link("Spotrac", `https://www.spotrac.com/nfl/${long}/`, "Who's paid what, and for how long"),
    ] },
  ];
  add({ id, name, short: SHORT[id] || name, city, group: "Football", division, color, rival }, sections, "more-football");
}

const politics = tsv("politics.tsv");
const PARTY = {
  democrat: [link("Democrats.org", "https://democrats.org", "The party itself"), link("DCCC", "https://dccc.org", "House Democrats' campaign arm"), link("DSCC", "https://www.dscc.org", "Senate Democrats' campaign arm")],
  republican: [link("GOP.com", "https://gop.com", "The party itself"), link("NRCC", "https://www.nrcc.org", "House Republicans' campaign arm"), link("NRSC", "https://www.nrsc.org", "Senate Republicans' campaign arm")],
};
add({ id: "democrat", name: "Democrat", short: "Democrat", city: "", group: "Politics", division: "", color: "#1F56C8", rival: "republican" },
  [{ title: "The party", links: PARTY.democrat }, ...sectionsFrom(politics.filter((r) => r.kind === "left"))], "more-politics");
add({ id: "republican", name: "Republican", short: "Republican", city: "", group: "Politics", division: "", color: "#C8102E", rival: "democrat" },
  [{ title: "The party", links: PARTY.republican }, ...sectionsFrom(politics.filter((r) => r.kind === "right"))], "more-politics");

const MORE = {
  "more-baseball": { title: "More baseball", sections: [
    ...sectionsFrom(tsv("baseball.tsv"), { "The team": "Money & moves" }),
    { title: "Going to the game", links: [link("A View From My Seat", "https://aviewfrommyseat.com", "Fans' photos from the seat you're about to buy")] },
  ] },
  "more-football": { title: "More football", sections: [
    { title: "Stats & nerdery", links: [
      link("Next Gen Stats", "https://nextgenstats.nfl.com", "Speed, separation and catch odds from chips in the pads"),
      link("rbsdm.com", "https://rbsdm.com", "EPA charts: which offenses and quarterbacks are really good"),
      link("Pro Football Reference", "https://www.pro-football-reference.com", "Every stat back to 1920"),
      link("PFF", "https://www.pff.com", "A grade for every player on every play (some paywall)"),
      link("Sumer Sports", "https://sumersports.com", "Analytics built by former NFL front-office people"),
      link("Sharp Football Analysis", "https://www.sharpfootballanalysis.com", "Tendencies: who runs what, when"),
      link("ESPN FPI", "https://www.espn.com/nfl/fpi", "Every team's odds to make the playoffs"),
    ] },
    { title: "Money & moves", links: [
      link("Over The Cap", "https://overthecap.com", "The salary cap explained, team by team"),
      link("Spotrac", "https://www.spotrac.com/nfl/", "Contracts, free agents and cap space"),
      link("Pro Football Talk", "https://www.nbcsports.com/nfl/profootballtalk", "Rumors and news, all day"),
      link("RotoWire injuries", "https://www.rotowire.com/football/injury-report.php", "Every injury in the league, updated daily"),
    ] },
    { title: "The draft", links: [
      link("Tankathon", "https://www.tankathon.com/nfl", "The live draft order"),
      link("NFL Mock Draft Database", "https://www.nflmockdraftdatabase.com", "Every mock draft, averaged"),
    ] },
    { title: "Rules & refs", links: [
      link("NFL Football Operations", "https://operations.nfl.com", "The rulebook and how officiating works"),
      link("Football Zebras", "https://www.footballzebras.com", "Controversial calls, explained"),
    ] },
    { title: "History", links: [
      link("Pro Football Hall of Fame", "https://www.profootballhof.com", "Canton's own site"),
      link("Pro Football Archives", "https://www.profootballarchives.com", "Every team and season, back to the 1890s"),
    ] },
  ] },
  "more-politics": { title: "Both sides use these", sections: sectionsFrom(politics.filter((r) => r.kind === "both")) },
};

// The legacy packs from before (pack.links) are replaced wholesale.
for (const f of fs.readdirSync(OUT)) if (f.endsWith(".json")) fs.unlinkSync(path.join(OUT, f));
const write = (name, data) => fs.writeFileSync(path.join(OUT, name + ".json"), JSON.stringify(data, null, 2) + "\n");
const order = { Politics: 0, Baseball: 1, Football: 2 };
index.sort((a, b) => order[a.group] - order[b.group]);
write("index", { tribes: index });
for (const [id, pack] of Object.entries(packs)) write(id, pack);
for (const [id, pack] of Object.entries(MORE)) write(id, { id, ...pack });

const ids = new Set(index.map((t) => t.id));
for (const t of index) if (!ids.has(t.rival)) throw new Error(`${t.id}: unknown rival ${t.rival}`);
const count = (p) => p.sections.reduce((n, s) => n + s.links.length, 0);
console.log(`${index.length} tribes; links per tribe ${Math.min(...Object.values(packs).map(count))}-${Math.max(...Object.values(packs).map(count))};`,
  Object.entries(MORE).map(([id, p]) => `${id} ${count(p)}`).join(", "));
