const DATA_URL = "data/penrose-stats.json?v=20261208-home-final-layout-2";
const FINAL_ASSETS_URL = "data/grand-final-team-assets.json?v=20261208-nordlys-roster-1";
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const params = new URLSearchParams(location.search);
const page = document.body.dataset.page;
let scope = page === "details" ? (params.get("stage") || params.get("scope") || "overall") : document.body.dataset.scope;
const COMPETITION_STAGE = (() => {
  const requested = String(params.get("stage") || "group-stage").toLowerCase().replace(/_/g, "-");
  return ({ "group-stage": "Group Stage", group: "Group Stage", knockout: "Knockout", "semi-final": "Semi-Final", final: "Final" })[requested] || "Group Stage";
})();
const SCOPE_INFO = {
  overall: { title: "Overall competition", eyebrow: "Placement + competition stages · Overall", intro: "Cumulative totals follow each driver’s path through recorded Placement, Group, Knockout and later-stage races." },
  preliminary: { title: "Preliminary rounds", eyebrow: "Placement stage · Barcelona", intro: "Historical placement statistics across seven Placement Races. Manually entered Results count as participation; missing fastest laps remain unavailable." },
  "group-a": { title: "Group A", eyebrow: "Placement + competition stages · Group A", intro: "Cumulative totals follow Group A drivers from their assigned Placement Race through recorded Group A competition races." },
  "group-b": { title: "Group B", eyebrow: "Placement + competition stages · Group B", intro: "Cumulative totals follow Group B drivers from their assigned Placement Race through recorded Group B competition races." },
};
const STAGE_OPTIONS = [
  ["overall", "Overall · Group A/B"],
  ["preliminary", "Preliminary Rounds"],
  ["group-a", "Group A"],
  ["group-b", "Group B"],
];
let sourceData;
let scopeData;
let filters = {};
let detailEventKey = "";
let driverDataSearch = "";
let driverDataFilters = {
  group: scope === "preliminary" ? "Preliminary" : scope === "group-a" ? "Group A" : scope === "group-b" ? "Group B" : "All",
  event: "", team: "", circuit: "",
};
let driverDataSort = { key: "driver", direction: "asc" };

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}
function date(value) {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric" }).format(parsed);
}
function lastUpdatedLabel(value) {
  const target = $("#last-updated-value");
  if (!target) return;
  const label = $("#last-updated-label");
  const parsed = typeof value === "string" ? new Date(value) : null;
  if (!parsed || Number.isNaN(parsed.getTime())) {
    if (label) label.textContent = "Last Updated:";
    target.textContent = "Not available";
    target.removeAttribute("datetime");
    return;
  }
  if (label) label.textContent = "Last Updated from Race Director:";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London", day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(parsed).reduce((result, part) => {
    if (part.type !== "literal") result[part.type] = part.value;
    return result;
  }, {});
  target.textContent = `${parts.day} ${parts.month} ${parts.year} · ${parts.hour}:${parts.minute} UK`;
  target.setAttribute("datetime", parsed.toISOString());
}
function ukTime(value) {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hour12: false }).format(parsed);
}
function countryFlag(countryCode) {
  if (!/^[A-Z]{2}$/.test(countryCode || "")) return "";
  const points = [...countryCode].map((letter) => 127397 + letter.charCodeAt(0));
  return String.fromCodePoint(...points);
}
function countryName(countryCode) {
  if (!/^[A-Z]{2}$/.test(countryCode || "")) return "";
  try { return new Intl.DisplayNames(["en"], { type: "region" }).of(countryCode) || ""; }
  catch (_error) { return ""; }
}
const TEAM_ACCENT_COUNT = 8;
const TEAM_BADGES = {
  "apex f1 league": "apex-f1-league.png",
  "apex world series": "apex-world-series.jpg",
  "crash bandicunts": "crash-bandicunts.png",
  "dubby sim racing team": "dubby-sim-racing-team.png",
  "dykons racing team": "dykons-racing-team.png",
  "european virtual racing leagues": "european-virtual-racing-leagues.jpg",
  "falcon motorsports": "falcon-motorsports.png",
  "fast & curious": "fast-curious.jpg",
  "friday f1 championship": "friday-f1-championship.png",
  "frontier sim racing team": "frontier-sim-racing-team.jpg",
  "global league racing": "global-league-racing.jpg",
  "international world racing (iwr)": "international-world-racing-iwr.png",
  "jurassic formula one team": "jurassic-formula-one-team.jpg",
  "motorsport pinnacle racing team": "motorsport-pinnacle-racing-team.jpg",
  "nordlys racing": "nordlys-racing.png",
  "null point motorsports": "null-point-motorsports.png",
  "paddock records racing": "paddock-records-racing.png",
  "performance racing f1": "performance-racing-f1.png",
  "project 44 motorsport": "project-44-motorsport.jpg",
  "ptx racing series": "ptx-racing-series.jpg",
  "quantum racing league": "quantum-racing-league.png",
  "sfr f1 league": "sfr-f1-league.png",
  "shake dat haas": "shake-dat-haas.png",
  "supreme racing": "supreme-racing.jpg",
  "t5 & inshallah": "t5-inshallah.png",
  "tall wham athletic talent's": "tall-wham-athletic-talent-s.png",
  "the bad boys": "the-bad-boys.png",
  "ttdm racing": "ttdm-racing.png",
  "vitesse racing league": "vitesse-racing-league.jpg",
  "zypher esports team": "zypher-esports-team.png",
  "feather racing 2.0": "feather-racing-2-0.png",
  "nextgen formula league": "nextgen-formula-league.png",
  "pulp f1 racing": "pulp-f1-racing.png",
  "sidepod racing league": "sidepod-racing-league.png",
  "realistic racing league": "realistic-racing-league.jpg",
};
function teamAccentIndex(teamKey, teamName = "") {
  const source = String(teamKey || teamName || "");
  let hash = 0;
  for (const character of source) hash = ((hash * 31) + character.codePointAt(0)) | 0;
  return (hash >>> 0) % TEAM_ACCENT_COUNT;
}
function teamNameMarkup(name, teamKey = "") {
  const accent = teamAccentIndex(teamKey, name);
  const badge = TEAM_BADGES[String(name || "").toLocaleLowerCase("en-GB")];
  const badgeMarkup = badge ? `<img class="team-badge" src="assets/team-badges/${badge}" alt="" loading="lazy" decoding="async">` : `<span class="team-name-accent team-accent-${accent}" aria-hidden="true"></span>`;
  return `<span class="team-name-label">${badgeMarkup}<span class="team-name-text">${esc(name || "—")}</span></span>`;
}
function time(ms) {
  if (!Number.isFinite(Number(ms)) || Number(ms) <= 0) return "—";
  const value = Number(ms);
  return `${Math.floor(value / 60000)}:${String(Math.floor((value % 60000) / 1000)).padStart(2, "0")}.${String(value % 1000).padStart(3, "0")}`;
}
function selectedFilters() {
  return Object.fromEntries(Object.entries(filters).map(([key, el]) => [key, el?.value || ""]));
}
function selection() {
  const selected = selectedFilters();
  if (scope === "group-a") selected.group = "Group A";
  if (scope === "group-b") selected.group = "Group B";
  return window.PenroseCore.select(scopeData, selected);
}
function scopeEvents() { return window.PenroseCore.eventsForScope(sourceData, scope); }
function detailUrl(target = scope) { return `race-details.html?stage=${encodeURIComponent(target)}`; }

function baseShell() {
  $$(".main-nav a").forEach((link) => {
    const current = page === "home" ? link.dataset.pageLink === "home"
      : page === "mvps" ? link.dataset.pageLink === "mvps"
      : page === "details" ? link.dataset.pageLink === "details" && location.pathname.endsWith("race-details.html")
      : link.dataset.scopeLink === scope;
    link.classList.toggle("active", current);
    if (current) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}
function hero(title, eyebrow, intro) {
  return `<section class="hero page-hero"><div class="hero-copy"><p class="eyebrow"><span class="eyebrow-line"></span>${esc(eyebrow)}</p><h1>${title}</h1><p class="hero-subtitle">${esc(intro)}</p><a class="hero-link" href="#statistics">View statistics <span aria-hidden="true">↘</span></a></div></section>`;
}
function titleMarkup(title) {
  const words = title.split(" ");
  return `<span>${esc(words.slice(0, -1).join(" "))} <em>${esc(words.at(-1))}</em></span>`;
}
function filterPanel(events) {
  const circuits = [...new Set(events.map((event) => event.circuit).filter(Boolean))].sort();
  const pathGroup = scope === "group-a" ? "Group A" : scope === "group-b" ? "Group B" : "";
  const participations = sourceData.participations.filter((row) => events.some((event) => event.key === row.eventKey) && (!pathGroup || row.group === pathGroup));
  const teamKeys = [...new Set(participations.map((row) => row.teamKey))].sort((a, b) => (sourceData.teams.find((team) => team.key === a)?.name || a).localeCompare(sourceData.teams.find((team) => team.key === b)?.name || b));
  const driverKeys = [...new Set(participations.map((row) => row.driverKey))].sort((a, b) => (sourceData.drivers.find((driver) => driver.key === a)?.name || a).localeCompare(sourceData.drivers.find((driver) => driver.key === b)?.name || b));
  const currentFilters = selectedFilters();
  const options = (items, first, getLabel, getValue, filterKey) => `<option value="">${first}</option>${items.map((item) => {
    const value = getValue(item);
    return `<option value="${esc(value)}"${currentFilters[filterKey] === value ? " selected" : ""}>${esc(getLabel(item))}</option>`;
  }).join("")}`;
  return `<section class="filters-panel page-filters"><div class="filters-title"><span class="filter-glyph">≡</span><div><strong>Refine the view</strong><small>Filters stay within this competition stage</small></div></div><div class="filter-grid stage-filter-grid">
    <label>Event<select id="event-filter">${options(events, "All events", (item) => item.name, (item) => item.key, "event")}</select></label>
    <label>Circuit<select id="circuit-filter">${options(circuits, "All circuits", (item) => item, (item) => item, "circuit")}</select></label>
    <label>Team<select id="team-filter">${options(teamKeys, "All teams", (key) => sourceData.teams.find((team) => team.key === key)?.name || key, (key) => key, "team")}</select></label>
    <label>Driver<select id="driver-filter">${options(driverKeys, "All drivers", (key) => sourceData.drivers.find((driver) => driver.key === key)?.name || key, (key) => key, "driver")}</select></label>
  </div><button class="reset-button" id="reset-filters" type="button">Reset filters <span aria-hidden="true">↺</span></button></section>`;
}
function summaryCards(events, selected) {
  const visibleEvents = events.filter((event) => selected.participationEvents.has(event.key));
  const drivers = new Set(selected.participations.map((row) => row.driverKey));
  const teams = new Set(selected.participations.map((row) => row.teamKey));
  const sessions = visibleEvents.reduce((sum, event) => sum + event.sessions.filter((item) => ["ShortQ", "Main Race"].includes(item.session)).length, 0);
  const raceRows = sourceData.sessionEntries.filter((entry) => entry.session === "Main Race"
    && selected.allowedEvents.has(entry.eventKey)
    && (!selected.selected.team || entry.teamKey === selected.selected.team)
    && (!selected.selected.driver || entry.driverKey === selected.selected.driver)
    && (!selected.selected.group || selected.selected.group === "Overall" || entry.group === selected.selected.group));
  const raceEntered = raceRows.filter((entry) => entry.raceEntered === true).length;
  const racesParticipated = raceRows.filter((entry) => entry.raceParticipated === true).length;
  const raceTimeKeys = new Set(sourceData.bestLaps.filter((lap) => lap.session === "Main Race"
    && selected.allowedEvents.has(lap.eventKey)
    && (!selected.selected.team || lap.teamKey === selected.selected.team)
    && (!selected.selected.driver || lap.driverKey === selected.selected.driver)
    && (!selected.selected.group || selected.selected.group === "Overall" || lap.group === selected.selected.group))
    .map((lap) => `${lap.driverKey}|${lap.sessionKey}`));
  const raceTimesRecorded = raceRows.filter((entry) => raceTimeKeys.has(`${entry.driverKey}|${entry.sessionKey}`)).length;
  return `<section class="stats-grid stage-summary-grid"><article class="stat-card"><span class="stat-index">01</span><span class="stat-label">Eligible events</span><strong>${visibleEvents.length}</strong><small>Competition scope only</small></article><article class="stat-card"><span class="stat-index">02</span><span class="stat-label">Drivers</span><strong>${drivers.size}</strong><small>Unique saved identities</small></article><article class="stat-card"><span class="stat-index">03</span><span class="stat-label">Team labels</span><strong>${teams.size}</strong><small>Captured result assignments</small></article><article class="stat-card"><span class="stat-index">04</span><span class="stat-label">Race participation</span><strong>${racesParticipated} / ${raceEntered}</strong><small>Raced / result rows entered · ${raceTimesRecorded} Results lap times</small></article><article class="stat-card"><span class="stat-index">05</span><span class="stat-label">Sessions</span><strong>${sessions}</strong><small>Qualifying and main race Results</small></article></section>`;
}
function comparableCoverageLabel(cohort) {
  const circuitText = cohort.circuitSet.map(([name, count]) => `${name}${count > 1 ? ` × ${count}` : ""}`).join(" · ");
  const names = cohort.eventKeys.map((key) => scopeData.events.find((event) => event.key === key)?.name || key);
  return `${cohort.sessionCount} contributing session${cohort.sessionCount === 1 ? "" : "s"} per driver · ${circuitText} · assigned events vary across: ${names.join(", ")}`;
}
function circuitCoverageMarkup(cohort, session) {
  const circuits = (cohort?.circuitSet || []).map(([name, count]) => `${name}${count > 1 ? ` × ${count}` : ""}`);
  if (!circuits.length) return "Circuit details unavailable";
  const title = session === "ShortQ" ? "Qualifying" : "Race Fastest Laps";
  const count = Number(cohort.sessionCount) || 0;
  return `Cumulative ${title} — ${count} ${count === 1 ? "Race" : "Races"} · ${circuits.join(" + ")}`;
}
function statisticsScopeContext(selected) {
  const events = (scopeData.events || []).filter((event) => selected.allowedEvents.has(event.key));
  const circuits = [...new Set(events.map((event) => event.circuit).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const title = scope === "overall" ? "Overall Championship Statistics"
    : scope === "preliminary" ? "Preliminary Round Statistics"
      : `${scope === "group-a" ? "Group A" : "Group B"} Championship Statistics`;
  const filterCircuit = selected.selected.circuit;
  const circuitLabel = filterCircuit
    ? `Circuit filter · ${filterCircuit}`
    : circuits.length > 1 ? `All Circuits · ${circuits.join(" · ")}`
      : circuits.length === 1 ? `Circuit · ${circuits[0]}` : "Circuit details unavailable";
  return `<p class="statistics-scope-context"><strong>${esc(title)}</strong><span>${esc(circuitLabel)}</span></p>`;
}
function cumulativeMainCard(session, title, index, selected) {
  const cohort = window.PenroseCore.comparableCumulative(scopeData, selected, session);
  const detail = `<a class="detail-link" href="${detailUrl(scope)}">View Details →</a>`;
  if (!cohort) {
    return `<article class="leaderboard-card cumulative-card"><div class="card-heading"><div><span class="card-overline">${index} / ${session === "ShortQ" ? "QUALIFYING" : "MAIN RACE"}</span><h3>${esc(title)}</h3></div><span class="card-icon">Σ</span></div><p class="empty-state">Awaiting verified lap times.</p><details class="ranking-info"><summary>Ranking method</summary><p>Valid best laps are summed across each driver’s eligible competition path. Only drivers with complete comparable session coverage are ranked.</p></details>${detail}</article>`;
  }
  const rows = cohort.rows.slice(0, 5);
  const htmlRows = rows.map((row, i) => `<tr><td class="rank">${String(i + 1).padStart(2, "0")}</td><td class="driver-cell"><span class="driver-name">${esc(row.driver)}</span></td><td>${teamNameMarkup(row.team, row.teamKey)}</td><td class="lap-time">${time(row.totalMilliseconds)}</td></tr>`).join("");
  const incomplete = cohort.incompleteCount ? `${cohort.incompleteCount} drivers with incomplete paths are excluded. ` : "";
  const otherCoverage = cohort.excludedCoverageCount ? `${cohort.excludedCoverageCount} complete drivers with different coverage are excluded from this comparison. ` : "";
  const info = `Each driver contributes their fastest valid Race Director Results lap from the assigned Preliminary Race and subsequent group races. Race participation comes from Main Race Results rows and recorded status, independently of telemetry or lap-time availability. Drivers are ranked only when they have complete times for the same comparable session set. ${cohort.sessionCount} ${session === "Main Race" ? "participated races" : "qualifying result sessions"} and the same number of valid Results times contribute per driver. Qualifying sessions with no valid Results times for anyone are exempt. ${cohort.rows.length} drivers qualify. ${incomplete}${otherCoverage}Coverage: ${comparableCoverageLabel(cohort)}.`;
  return `<article class="leaderboard-card cumulative-card"><div class="card-heading"><div><span class="card-overline">${index} / ${session === "ShortQ" ? "QUALIFYING" : "MAIN RACE"}</span><h3>${esc(title)}</h3></div><span class="card-icon">Σ</span></div><p class="leaderboard-circuit-context">${esc(circuitCoverageMarkup(cohort, session))}</p><div class="table-scroll"><table class="main-cumulative-table"><thead><tr><th>Rank</th><th>Driver</th><th>Team</th><th>Cumulative total</th></tr></thead><tbody>${htmlRows}</tbody></table></div><details class="ranking-info"><summary>Ranking method and eligibility</summary><p>${esc(info)}</p></details>${detail}</article>`;
}
function awaitingCard(title, symbol, description) {
  return `<article class="unavailable-card future-stat-card"><span class="unavailable-symbol">${symbol}</span><div><span class="card-overline">PENROSE CUP STATISTICS</span><h3>${esc(title)}</h3><p><strong>Awaiting verified data</strong><br>${esc(description)}</p></div><span class="unavailable-badge">AWAITING DATA</span></article>`;
}
function penaltyTime(seconds) {
  return `${Number(seconds).toLocaleString("en-GB", { maximumFractionDigits: 3 })}s`;
}
function nextRaceSetupMarkup(next, configured = {}) {
  if (Array.isArray(configured.weekendSections)) {
    const sections = configured.weekendSections.map((section) => `<section class="next-race-detail-group"><h3>${esc(section.title)}</h3><dl>${section.items.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl></section>`).join("");
    const prizes = Array.isArray(configured.championshipPrizes)
      ? `<section class="next-race-prizes"><h3>CHAMPIONSHIP PRIZE</h3><ul>${configured.championshipPrizes.map(([label, value]) => `<li><span>${esc(label)}</span><strong>${esc(value)}</strong></li>`).join("")}</ul></section>`
      : "";
    return `<div class="next-race-grand-final-details">${sections}${prizes}</div>`;
  }
  const sprintSettings = next.sprint === "Yes"
    ? `Yes${next.sprintType ? ` · ${next.sprintType}` : ""}` : next.sprint;
  const setup = [
    ["Race distance", configured.raceDistance || next.raceDistance], ["Qualifying", configured.qualifyingFormat || next.qualifyingFormat],
    ["Weather", next.weather], ["Session format", next.sessionType || (next.sessionRoles || []).join(" · ")],
    ["Sprint settings", sprintSettings], ["Game", "F1 26 DLC"], ["Scoring mode", next.classScoringMode],
    ["Wildcard announcement", configured.wildcardAnnouncement],
  ].filter(([, value]) => value !== null && value !== undefined && value !== "");
  return setup.length ? `<dl class="next-race-setup">${setup.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl>` : "";
}
function fullRaceDate(value) {
  if (!value) return "Date to be announced";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London", weekday: "long", day: "numeric", month: "long", year: "numeric",
  }).format(parsed);
}
function raceStartMarkup(value) {
  if (typeof value === "string" && /\b(?:AM|PM)\s+UK\b/i.test(value.trim())) {
    return `<strong>${esc(value.trim())}</strong>`;
  }
  const visitorZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const display = window.PenroseCore.raceTimeDisplay(value, visitorZone);
  if (!display) return "<strong>TBA UK</strong>";
  const localTime = display.sameAsUK ? "" : `<span class="local-start-time"> · ${esc(display.localTime)} Your Time</span>`;
  const localDate = display.dateDiffers ? `<small class="local-start-date">Local date: ${esc(display.localDate)}</small>` : "";
  return `<strong>${esc(display.ukTime)} UK${localTime}</strong>${localDate}`;
}
function nextRacePrimaryMarkup(next, configured = {}) {
  const countryCode = next.countryCode || configured.countryCode;
  const country = countryName(countryCode);
  const circuitName = next.circuit || configured.circuit;
  const circuit = circuitName
    ? `<span class="next-race-circuit">${esc(circuitName)}${configured.location ? `<small class="next-race-country">${esc(configured.location)}</small>` : country ? `<small class="next-race-country">${esc(country)}</small>` : ""}</span>`
    : `<span class="next-race-circuit">Circuit to be announced</span>`;
  const groupTimes = { ...(next.groupStartTimes || {}), ...(configured.groupStartTimeLabels || {}) };
  return `<div class="next-race-primary">${circuit}<span class="next-race-date">${esc(configured.dateLabel || fullRaceDate(next.date || configured.date))}</span></div><div class="next-race-start-times"><div><span>GROUP A</span><div class="start-time-stack">${raceStartMarkup(groupTimes["Group A"])}</div></div><div><span>GROUP B</span><div class="start-time-stack">${raceStartMarkup(groupTimes["Group B"])}</div></div></div>`;
}
function nextRaceCard() {
  const next = sourceData.nextRace || { available: false, title: "TBA" };
  const configured = window.PENROSE_SITE_CONFIG?.nextRaceDetails || {};
  const scheduled = { ...next, ...configured };
  const setupMarkup = nextRaceSetupMarkup(scheduled, configured);
  const countryCode = configured.countryCode || next.countryCode;
  const countryKey = /^[A-Z]{2}$/.test(countryCode || "") ? countryCode.toLowerCase() : "";
  const countryClass = countryKey ? ` has-country-flag flag-${countryKey}` : "";
  const flagArt = countryClass ? `<span class="next-race-flag-art" aria-hidden="true">${countryFlag(countryCode)}</span>` : "";
  const grandPrix = configured.title || next.grandPrixName || next.round || next.title || "Next Race";
  const weekendNotice = configured.wildcardPlayNotice
    ? `<div class="next-race-weekend-notice"><span aria-hidden="true">✦</span> ${esc(configured.wildcardPlayNotice.toUpperCase())}</div>`
    : next.available && next.weekendNotice
    ? `<div class="next-race-weekend-notice"><span aria-hidden="true">✦</span> NO WILDCARDS THIS WEEKEND</div>`
    : "";
  const wildcardAnnouncement = configured.wildcardAnnouncement
    ? `<div class="next-race-weekend-notice"><span aria-hidden="true">✦</span> WILDCARD ANNOUNCEMENT · ${esc(configured.wildcardAnnouncement.toUpperCase())}</div>`
    : "";
  const roundLabel = configured.stage || next.round || "Competition round";
  const mainTitle = String(configured.title || (next.available ? grandPrix : "Next Race")).toUpperCase();
  const primaryMarkup = nextRacePrimaryMarkup(scheduled, configured);
  const bodyMarkup = configured.date || next.available
    ? `${primaryMarkup}${setupMarkup}`
    : `${primaryMarkup}<p class="next-race-tba">${configured.circuit ? "Race date has not been announced." : "Circuit and race date will appear when recorded in Race Director."}</p>${setupMarkup}`;
  const remaining = configured.remainingSundaysNotice ? `<p class="next-race-remaining">${esc(configured.remainingSundaysNotice.toUpperCase())}</p>` : "";
  return `<section class="next-race-card next-race-hero${countryClass}">${flagArt}<div class="next-race-copy"><span class="race-panel-overline">${esc(configured.panelOverline || "PENROSE CUP — NEXT RACE")}</span>${wildcardAnnouncement}${weekendNotice}<p class="next-race-round">${esc(roundLabel)}</p><h2>${esc(mainTitle)}</h2>${bodyMarkup}${remaining}</div></section>`;
}
function championshipWinnersShowcase(group = null) {
  const final = sourceData.stageStandings?.Final;
  const groups = group ? [group] : ["Group A", "Group B"];
  const panels = groups.map((groupName) => {
    const standings = final?.[groupName];
    const teams = standings?.teams || [];
    const winner = [...teams].sort((a, b) => Number(a.position ?? 999) - Number(b.position ?? 999) || Number(b.totalPoints || 0) - Number(a.totalPoints || 0))[0];
    if (!winner) return `<article class="champion-panel champion-panel-empty"><p class="champion-eyebrow">PENROSE CUP 2026 / GRAND FINAL</p><h2>${esc(groupName.toUpperCase())} CHAMPIONS</h2><p class="champion-provisional">PROVISIONAL · SUBJECT TO STEWARDING AND APPROVAL</p><p class="empty-state">Grand Final results are not available.</p></article>`;
    const assets = sourceData.grandFinalTeamAssets?.groups?.[winner.name] || {};
    const teamLogo = assets.logoPath
      ? `<img class="champion-team-logo" src="${esc(assets.logoPath)}" alt="${esc(winner.name)} official team logo" loading="eager" decoding="async">`
      : `<span class="champion-team-logo-fallback" role="img" aria-label="${esc(winner.name)} team initials">${esc(winner.name.split(/\s+/).map((word) => word[0]).join("").slice(0, 3))}</span>`;
    const members = Array.isArray(assets.members) ? assets.members : [];
    const roster = members.length
      ? `<div class="champion-roster"><h3 class="champion-roster-label">COMPLETE REGISTERED TEAM ROSTER</h3><ul>${members.map((name) => `<li>${esc(name)}</li>`).join("")}</ul></div>`
      : `<div class="champion-roster"><h3 class="champion-roster-label">COMPLETE REGISTERED TEAM ROSTER</h3><p>Registered roster unavailable in this snapshot.</p></div>`;
    const prizeLabel = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(155);
    const status = standings.officiallyApproved === true && standings.stageStatus === "FINAL" && standings.advancementConfirmed === true
      ? "OFFICIAL RESULTS APPROVED"
      : "PROVISIONAL · AWAITING APPROVAL";
    return `<article class="champion-panel${group ? " champion-panel-group-page" : ""}"><span class="champion-fireworks champion-fireworks-left" aria-hidden="true"></span><span class="champion-fireworks champion-fireworks-right" aria-hidden="true"></span><div class="champion-content"><header class="champion-heading"><p class="champion-eyebrow">PENROSE CUP 2026 <i>/</i> GRAND FINAL</p><h2>${esc(groupName.toUpperCase())} <em>CHAMPIONS</em></h2><p class="champion-provisional">${esc(status)}</p></header><div class="champion-spotlight"><div class="champion-prize"><span>WINNING PRIZE</span><strong>${esc(prizeLabel)}</strong></div><div class="champion-team">${teamLogo}<h3>${esc(winner.name)}</h3></div><div class="champion-trophy-wrap"><img class="champion-trophy-art" src="assets/championship-trophy.png?v=20261208-1" alt="Gold championship trophy" loading="eager" decoding="async"></div></div><div class="champion-divider" aria-hidden="true"></div>${roster}</div></article>`;
  }).join("");
  return `<section class="championship-winners${group ? " championship-winners-single" : ""}" aria-label="${group ? `${esc(group)} championship winner` : "Championship winners"}"><div class="championship-winner-grid">${panels}</div></section>`;
}
function prizePoolTotal() {
  const amount = Number(window.PENROSE_SITE_CONFIG?.prizePoolTotalGBP);
  return Number.isFinite(amount) && amount >= 0
    ? new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(amount)
    : "TBA";
}
function openingCheckerMarkup() {
  const squares = Array.from({ length: 40 }, (_, index) => {
    const row = Math.floor(index / 20);
    const column = index % 20;
    const tone = (row + column) % 2 === 0 ? "gold" : "dark";
    return `<span class="checker-square checker-${tone}"></span>`;
  }).join("");
  return `<div class="opening-checker" aria-hidden="true">${squares}</div>`;
}
function openingHero() {
  return `<section class="home-opening" aria-labelledby="home-opening-title"><div class="home-opening-art" aria-hidden="true"></div><div class="home-opening-content"><div class="home-opening-copy"><span class="opening-kicker"><span class="opening-kicker-mark" aria-hidden="true"></span>THE ROAD TO THE CROWN</span><h1 id="home-opening-title">PENROSE<br><span>CUP</span></h1><p>Every round. Every team. One championship.</p>${openingCheckerMarkup()}</div><aside class="prize-pool-feature" aria-label="Penrose Cup prize pool"><span class="prize-feature-label">TOTAL PRIZE POOL</span><strong>${esc(prizePoolTotal())}</strong><a href="#prize-breakdown">View prize breakdown <span aria-hidden="true">↘</span></a></aside></div><div class="opening-bottomline"><span>OFFICIAL COMPETITION HUB</span><span>GROUP STAGE · SEASON 2026</span></div></section>`;
}
function prizeBreakdownSection() {
  const config = window.PENROSE_SITE_CONFIG || {};
  const imagePath = typeof config.prizeBreakdownImage === "string" ? config.prizeBreakdownImage.trim() : "";
  const graphic = imagePath
    ? `<figure class="prize-breakdown-figure"><img class="prize-breakdown-image" src="${esc(imagePath)}" alt="${esc(config.prizeBreakdownAlt || "Penrose Cup prize pool breakdown")}" loading="lazy" decoding="async"></figure>`
    : `<div class="prize-breakdown-pending"><span class="prize-pending-icon" aria-hidden="true">£</span><div><strong>Prize breakdown image</strong><p>The prize fund artwork has not been added to the project.</p></div></div>`;
  return `<section class="prize-breakdown-section" id="prize-breakdown" aria-labelledby="prize-breakdown-title"><div class="prize-breakdown-heading"><div><span class="opening-kicker">PENROSE CUP · PRIZE POOL</span><h2 id="prize-breakdown-title">Prize <em>breakdown</em></h2></div><strong class="prize-breakdown-total">${esc(prizePoolTotal())} total</strong></div>${graphic}</section>`;
}
function standingsHeading(label, explanation, tooltipTitle = "", infoIcon = false, tooltipKind = "") {
  const accessibleText = tooltipTitle ? `${tooltipTitle}. ${explanation}` : `${label}: ${explanation}`;
  const titleAttribute = tooltipTitle ? ` data-tooltip-title="${esc(tooltipTitle)}"` : "";
  const kindAttribute = tooltipKind ? ` data-tooltip-kind="${esc(tooltipKind)}"` : "";
  const icon = infoIcon ? '<span class="standings-tooltip-icon" aria-hidden="true">ⓘ</span>' : "";
  return `<th><button class="standings-tooltip-trigger${infoIcon ? " has-info-icon" : ""}" type="button" aria-expanded="false" aria-label="${esc(accessibleText)}" data-tooltip="${esc(explanation)}"${titleAttribute}${kindAttribute}>${esc(label)}${icon}</button></th>`;
}
const PP_TOOLTIP_TITLE = "PP — Converted Time Penalties";
const PP_TOOLTIP_INTRO = "When a driver receives a time penalty from the stewards but has DNF'd, the time penalty is converted into a deduction from their team's championship points.";
const PP_CONVERSION_ROWS = [
  ["5 seconds", "−2 points"],
  ["10 seconds", "−4 to −5 points"],
  ["15 seconds", "−7 to −10 points"],
  ["20 seconds", "−13 points or more"],
  ["More severe penalties", "−15 points or more"],
];
const PP_TOOLTIP_DETAILS = [
  "These deductions affect the team's championship total.",
  "They do not change the driver's finishing position.",
  "The actual deduction is determined by the stewards and recorded in Race Director.",
  "The PP column displays the total deductions recorded against that team.",
  "Where deductions exceed the team's available points, the championship total cannot fall below zero.",
];
const PP_TOOLTIP = `${PP_TOOLTIP_INTRO}\n\nPenalty conversion table: ${PP_CONVERSION_ROWS.map((row) => `${row[0]}: ${row[1]}`).join("; ")}\n\n${PP_TOOLTIP_DETAILS.join(" ")}`;
const MINIMUM_POINTS_TITLE = "Minimum Points Rule";
const MINIMUM_POINTS_EXPLANATION = "This team has received point deductions exceeding its available championship points. Championship totals cannot fall below zero, so the displayed total is capped at 0. The full deduction remains recorded.";
function uncappedPointsTotal(team, group) {
  const points = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
  const dc = group === "Group B" ? points(team.driverComplianceDeductions) : 0;
  return points(team.race1Points) + points(team.race2Points) - points(team.ppDeductions) - dc;
}
function minimumPointsTooltip(team, group) {
  const points = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
  const pp = points(team.ppDeductions);
  const dc = group === "Group B" ? points(team.driverComplianceDeductions) : 0;
  const uncapped = uncappedPointsTotal(team, group);
  const format = (value) => Math.abs(value).toLocaleString("en-GB");
  const signed = uncapped < 0 ? `−${format(uncapped)}` : format(uncapped);
  const details = group === "Group B"
    ? `Recorded deductions: PP ${format(pp)} points; DC ${format(dc)} points.`
    : `Recorded deductions: PP ${format(pp)} points.`;
  return `${MINIMUM_POINTS_EXPLANATION}\n\n${details}\nUncapped calculated total: ${signed} points.`;
}
function minimumPointsIcon(team, group) {
  const total = Number(team.totalPoints);
  if (team.totalPoints == null || !Number.isFinite(total) || total > 0) return "";
  const explanation = minimumPointsTooltip(team, group);
  const accessibleText = `${MINIMUM_POINTS_TITLE}. ${explanation}`;
  return `<button class="standings-tooltip-trigger total-minimum-rule-trigger" type="button" aria-expanded="false" aria-label="${esc(accessibleText)}" data-tooltip="${esc(explanation)}" data-tooltip-title="${esc(MINIMUM_POINTS_TITLE)}"><span class="standings-tooltip-icon" aria-hidden="true">ⓘ</span></button>`;
}
const DC_TOOLTIP_TITLE = "DC — Driver Compliance Deduction";
const DC_TOOLTIP = `The four drivers who raced for a team in the Week 1 Placement Round become that team's Original Placement Drivers for the remainder of the Penrose Cup.

From Week 2 onwards, teams are expected to field at least two of those original four drivers in each race.

4 originals or 3 originals: No deduction.

2 originals + 2 replacements: No deduction.

1 original + 3 replacements: The highest-scoring replacement loses 50% of their points.

0 originals + 4 replacements: The two highest-scoring replacements each lose 50% of their points.

Deductions affect the team's championship total only, not the drivers' finishing positions. Points are calculated after finishing-position and bonus points have been added. Any 50% deduction is rounded down to the nearest whole point.

Each race is assessed independently.`;
let activeStandingsTooltip = null;
function hideStandingsTooltip() {
  if (!activeStandingsTooltip) return;
  if (activeStandingsTooltip.button) activeStandingsTooltip.button.setAttribute("aria-expanded", "false");
  if (activeStandingsTooltip.button) activeStandingsTooltip.button.removeAttribute("aria-describedby");
  activeStandingsTooltip.button = null;
  activeStandingsTooltip.node.hidden = true;
}
function showStandingsTooltip(button) {
  if (!activeStandingsTooltip) {
    const node = document.createElement("div");
    node.className = "standings-tooltip-popover";
    node.id = "standings-tooltip-popover";
    node.setAttribute("role", "tooltip");
    node.hidden = true;
    document.body.append(node);
    activeStandingsTooltip = { node, button: null };
  }
  if (activeStandingsTooltip.button && activeStandingsTooltip.button !== button) {
    activeStandingsTooltip.button.setAttribute("aria-expanded", "false");
    activeStandingsTooltip.button.removeAttribute("aria-describedby");
  }
  activeStandingsTooltip.button = button;
  const title = button.dataset.tooltipTitle || "";
  const tooltipKind = button.dataset.tooltipKind || "";
  const explanation = button.dataset.tooltip || button.getAttribute("aria-label") || "";
  activeStandingsTooltip.node.replaceChildren();
  activeStandingsTooltip.node.classList.toggle("has-penalty-conversion", tooltipKind === "pp-conversion");
  if (title) {
    const heading = document.createElement("strong");
    heading.className = "standings-tooltip-title";
    heading.textContent = title;
    activeStandingsTooltip.node.append(heading);
    if (tooltipKind === "pp-conversion") {
      const intro = document.createElement("p");
      intro.className = "standings-tooltip-copy penalty-conversion-intro";
      intro.textContent = PP_TOOLTIP_INTRO;
      const table = document.createElement("table");
      table.className = "penalty-conversion-table";
      const thead = document.createElement("thead");
      const headerRow = document.createElement("tr");
      for (const label of ["Original Time Penalty", "Team Points Deduction"]) {
        const cell = document.createElement("th");
        cell.scope = "col";
        cell.textContent = label;
        headerRow.append(cell);
      }
      thead.append(headerRow);
      const tbody = document.createElement("tbody");
      for (const [penalty, deduction] of PP_CONVERSION_ROWS) {
        const row = document.createElement("tr");
        const penaltyCell = document.createElement("th");
        penaltyCell.scope = "row";
        penaltyCell.textContent = penalty;
        const deductionCell = document.createElement("td");
        deductionCell.textContent = deduction;
        row.append(penaltyCell, deductionCell);
        tbody.append(row);
      }
      table.append(thead, tbody);
      const details = document.createElement("ul");
      details.className = "penalty-conversion-details";
      for (const detail of PP_TOOLTIP_DETAILS) {
        const item = document.createElement("li");
        item.textContent = detail;
        details.append(item);
      }
      activeStandingsTooltip.node.append(intro, table, details);
    } else {
      const body = document.createElement("span");
      body.className = "standings-tooltip-copy";
      body.textContent = explanation;
      activeStandingsTooltip.node.append(body);
    }
  } else {
    activeStandingsTooltip.node.textContent = explanation;
  }
  activeStandingsTooltip.node.hidden = false;
  button.setAttribute("aria-expanded", "true");
  button.setAttribute("aria-describedby", activeStandingsTooltip.node.id);
  const rect = button.getBoundingClientRect();
  const tooltip = activeStandingsTooltip.node;
  const left = Math.max(8, Math.min(window.innerWidth - tooltip.offsetWidth - 8, rect.left + rect.width / 2 - tooltip.offsetWidth / 2));
  const belowTop = rect.bottom;
  const aboveTop = rect.top - tooltip.offsetHeight;
  const top = belowTop + tooltip.offsetHeight <= window.innerHeight - 8
    ? belowTop
    : Math.max(8, aboveTop);
  tooltip.style.left = `${left}px`;
  tooltip.style.top = `${top}px`;
}
function wireStandingsTooltips() {
  if (!document.addEventListener || !document.body?.dataset) return;
  if (document.body.dataset.standingsTooltipsWired) return;
  document.body.dataset.standingsTooltipsWired = "true";
  document.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse") return;
    const button = event.target.closest?.(".standings-tooltip-trigger");
    if (button) showStandingsTooltip(button);
  });
  document.addEventListener("pointerout", (event) => {
    if (event.pointerType !== "mouse") return;
    const fromTrigger = event.target.closest?.(".standings-tooltip-trigger");
    const fromTooltip = event.target.closest?.(".standings-tooltip-popover");
    const toTrigger = event.relatedTarget?.closest?.(".standings-tooltip-trigger");
    const toTooltip = event.relatedTarget?.closest?.(".standings-tooltip-popover");
    if ((fromTrigger || fromTooltip) && !toTrigger && !toTooltip) hideStandingsTooltip();
  });
  document.addEventListener("focusin", (event) => {
    const button = event.target.closest?.(".standings-tooltip-trigger");
    if (button) showStandingsTooltip(button);
  });
  document.addEventListener("focusout", (event) => {
    if (event.target.closest?.(".standings-tooltip-trigger")) setTimeout(() => {
      if (!document.activeElement?.closest?.(".standings-tooltip-trigger")) hideStandingsTooltip();
    }, 0);
  });
  document.addEventListener("click", (event) => {
    const button = event.target.closest?.(".standings-tooltip-trigger");
    if (button) {
      if (event.pointerType === "mouse" || event.detail === 0) return;
      if (button.getAttribute("aria-expanded") === "true") hideStandingsTooltip();
      else showStandingsTooltip(button);
      return;
    }
    if (!event.target.closest?.(".standings-tooltip-popover")) hideStandingsTooltip();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") hideStandingsTooltip();
  });
  window.addEventListener("scroll", hideStandingsTooltip, true);
}
function roundStatusPresentation(group, roundNumber, ticketStatus) {
  const groupLabel = String(group).toUpperCase();
  const round = Number(roundNumber);
  if (!Number.isInteger(round) || round < 1) return null;
  if (ticketStatus === "complete") {
    return {
      badge: `GREEN — ROUND ${round} FINAL`,
      bannerClass: "round-ticket-status-complete",
      banner: `${groupLabel} ROUND ${round} — GREEN — FINAL · ALL STEWARDING TICKETS AND APPEALS RESOLVED`,
      raceStatus: "FINAL — TICKETS AND APPEALS RESOLVED",
      complete: true,
    };
  }
  if (ticketStatus === "awaiting") {
    return {
      badge: `ROUND ${round} — RED — AWAITING STEWARDING TICKETS & APPEALS`,
      bannerClass: "round-ticket-status-awaiting",
      banner: `${groupLabel} ROUND ${round} — RED — AWAITING STEWARDING TICKETS & APPEALS · RESULTS PROVISIONAL`,
      raceStatus: "RED — AWAITING STEWARDING TICKETS & APPEALS",
      complete: false,
    };
  }
  return null;
}
function groupStageStandings(group, stageLabel = "Group Stage") {
  const standings = sourceData.groupStage?.groups?.[group];
  if (!standings) return "";
  const boundary = window.PenroseCore.qualificationBoundary(standings);
  const stage = standings.eliminationNoticeStage || standings.competitionStage || standings.stage || "Group Stage";
  const eliminationNotice = window.PenroseCore.eliminationNotice(group, stage, standings.eliminationConfirmed === true);
  const groupB = group === "Group B";
  const columnCount = groupB ? 7 : 6;
  const eliminationStatus = standings.eliminationConfirmed === true
    ? "Eliminations confirmed"
    : "Provisional points · no teams eliminated";
  const rows = standings.teams.map((team, index) => {
    const pos = team.position ?? "—";
    const movement = team.positionMovement;
    const movementDirection = movement?.direction;
    const movementGlyph = movementDirection === "up" ? "↑" : movementDirection === "down" ? "↓" : movementDirection === "unchanged" ? "—" : "";
    const movementLabel = movementDirection === "up"
      ? `Gained ${movement.places} position${movement.places === 1 ? "" : "s"}`
      : movementDirection === "down"
        ? `Lost ${movement.places} position${movement.places === 1 ? "" : "s"}`
        : movementDirection === "unchanged" ? "Position unchanged" : "";
    const topTenLabel = movement?.top10Change === "into" ? "INTO TOP 10" : movement?.top10Change === "out" ? "OUT OF TOP 10" : "";
    const confirmedOutcome = boundary.isGroupStage && boundary.confirmed && Number.isFinite(Number(team.position))
      ? `<small class="team-outcome-label ${Number(team.position) <= boundary.cutoff ? "team-qualified-label" : "team-eliminated-label"}">${Number(team.position) <= boundary.cutoff ? "QUALIFIED" : "ELIMINATED"}</small>`
      : "";
    const provisionalRisk = boundary.isGroupStage && !boundary.confirmed && boundary.lineAfter !== null
      && Number.isFinite(Number(team.position)) && Number(team.position) > boundary.cutoff;
    const classes = [
      team.eliminated ? "eliminated-team" : "",
      provisionalRisk ? "provisional-drop-zone" : "",
      movement?.top10Change === "into" ? "movement-into-top10" : "",
      movement?.top10Change === "out" ? "movement-out-of-top10" : "",
    ].filter(Boolean).join(" ");
    const movementMarkup = movementGlyph
      ? `<span class="position-movement movement-${esc(movementDirection)}" title="${esc(movementLabel)}" aria-label="${esc(movementLabel)}">${movementGlyph}</span>${topTenLabel ? `<small class="top-ten-movement">${esc(topTenLabel)}</small>` : ""}`
      : "";
    const zoneHeading = index === 0 && boundary.qualifyingZoneLabel
      ? `<tr class="standings-zone-heading qualifying-zone-heading"><td colspan="${columnCount}">${esc(boundary.qualifyingZoneLabel)}</td></tr>`
      : "";
    const dropZoneHeading = boundary.lineAfter === index && boundary.dropZoneLabel
      ? `<tr class="standings-zone-heading drop-zone-heading"><td colspan="${columnCount}"><strong>${esc(boundary.dropZoneLabel)}</strong></td></tr>`
      : "";
    const deductionCell = (value, className) => {
      if (value == null) return `<td class="${className}">N/A</td>`;
      const amount = Number(value);
      return `<td class="${className}">${amount > 0 ? `−${amount.toLocaleString("en-GB")}` : "—"}</td>`;
    };
    const complianceCell = groupB ? deductionCell(team.driverComplianceDeductions, "compliance-deduction-points") : "";
    const numericTotal = team.totalPoints == null ? null : Number(team.totalPoints);
    const displayTotal = numericTotal == null || !Number.isFinite(numericTotal) ? null : Math.max(0, numericTotal);
    const totalText = displayTotal == null ? "—" : displayTotal.toLocaleString("en-GB");
    const cappedIcon = displayTotal === 0 && uncappedPointsTotal(team, group) < 0
      ? minimumPointsIcon({ ...team, totalPoints: 0 }, group)
      : "";
    const row = `${zoneHeading}${dropZoneHeading}<tr class="${classes}"><td class="rank"><span class="rank-value">${esc(pos)}</span>${movementMarkup}</td><td class="group-team-name">${teamNameMarkup(team.name, team.key)}${confirmedOutcome}</td><td>${team.race1Points == null ? "—" : Number(team.race1Points).toLocaleString("en-GB")}</td><td>${team.race2Points == null ? "—" : Number(team.race2Points).toLocaleString("en-GB")}</td>${deductionCell(team.ppDeductions, "pp-deduction-points")}${complianceCell}<td class="lap-time">${totalText}${cappedIcon}</td></tr>${boundary.lineAfter === index + 1 ? `<tr class="elimination-divider${boundary.dropZoneLabel ? " drop-zone-divider" : ""}"><td colspan="${columnCount}"><span class="qualification-rule"></span><strong>${esc(boundary.label)}</strong>${boundary.confirmed ? `<small> · BOTTOM ${standings.teams.length - boundary.cutoff} ELIMINATED</small>` : ""}</td></tr>` : ""}`;
    return row;
  }).join("");
  const tieMessage = boundary.tie ? `<p class="group-stage-alert">Tie at the qualification cutoff; qualification is undecided.</p>` : "";
  const headers = `${standingsHeading("R1", "Group Race 1 Points")}${standingsHeading("R2", "Group Race 2 Points")}${standingsHeading("PP", PP_TOOLTIP, PP_TOOLTIP_TITLE, true, "pp-conversion")}${groupB ? standingsHeading("DC", DC_TOOLTIP, DC_TOOLTIP_TITLE, true) : ""}${standingsHeading("TOTAL", "Total Championship Points After Deductions")}`;
  const ticketStatuses = {
    1: roundStatusPresentation(group, 1, standings.round1TicketStatus),
    2: roundStatusPresentation(group, 2, standings.round2TicketStatus),
  };
  const roundStatusBadges = [1, 2].filter((round) => ticketStatuses[round]).map((round) => {
    const presentation = ticketStatuses[round];
    return `<span class="group-stage-status ${presentation.complete ? "round-status-complete" : "round-status-awaiting"}">${esc(presentation.badge)}</span>`;
  }).join("");
  const roundStatusBadge = roundStatusBadges || `<span class="group-stage-status">${esc(standings.stageStatus || "GROUP STAGE PROVISIONAL")}</span>`;
  const overallStageStatus = standings.stageStatus === "CONFIRMED"
    ? "GROUP STAGE FINAL"
    : "GROUP STAGE PROVISIONAL";
  const statusStack = `<div class="group-standings-status-stack">${roundStatusBadge}<span class="group-stage-overall-status">${overallStageStatus}</span></div>`;
  const ticketBanners = [1, 2].filter((round) => ticketStatuses[round]).map((round) => {
    const presentation = ticketStatuses[round];
    return `<div class="round-ticket-status ${presentation.bannerClass}" role="status"><span aria-hidden="true">●</span> ${esc(presentation.banner)}</div>`;
  }).join("");
  const race1Text = ticketStatuses[1]?.raceStatus || standings.race1Status;
  const race2Text = ticketStatuses[2]?.raceStatus || standings.race2Status;
  const raceStatuses = `<div class="group-race-statuses"><span>R1 <strong>${esc(race1Text)}</strong></span><span>R2 <strong>${esc(race2Text)}</strong></span></div>`;
  return `<section class="group-stage-section"><div class="group-standings-heading"><h2>${esc(group.toUpperCase())} — ${esc(stageLabel.toUpperCase())} STANDINGS</h2>${statusStack}</div>${ticketBanners}<div class="elimination-notice"><span class="elimination-notice-icon" aria-hidden="true">↘</span><strong>${esc(eliminationNotice)}</strong><small>${esc(eliminationStatus)}</small></div>${raceStatuses}${tieMessage}<div class="group-standings-card${groupB ? " group-b-standings-card" : ""}"><table class="group-standings-table${groupB ? " group-b-standings-table" : ""}"><colgroup><col class="position-column"><col class="team-column"><col class="points-column"><col class="points-column"><col class="deduction-column">${groupB ? '<col class="compliance-column">' : ""}<col class="total-column"></colgroup><thead><tr><th>POS</th><th>TEAM</th>${headers}</tr></thead><tbody>${rows}</tbody></table></div></section>`;
}
function competitionStageSelector(group) {
  const options = [
    ["group-stage", "Group Stage", "Group Stage"],
    ["knockout", "Knockout", "Knockout"],
    ["semi-final", "Semi-Final", "Semi-Final"],
    ["final", "Final", "Final"],
  ];
  const href = page === "competition" ? location.pathname.split("/").pop() : `${group === "Group A" ? "group-a" : "group-b"}.html`;
  return `<nav class="competition-stage-selector" aria-label="${esc(group)} competition stage">${options.map(([value, label, stage]) => {
    const current = COMPETITION_STAGE === stage;
    return `<a href="${esc(href)}?stage=${value}"${current ? ' class="active" aria-current="page"' : ""}>${esc(label)}</a>`;
  }).join("")}</nav>`;
}
function laterStageStandings(group, stage, includeSelector = true) {
  const standings = sourceData.stageStandings?.[stage]?.[group];
  const groupB = group === "Group B";
  const selector = includeSelector ? competitionStageSelector(group) : "";
  if (!standings || !standings.teams?.length) {
    return `${selector}<section class="group-stage-section later-stage-section"><div class="group-standings-heading"><h2>${esc(group.toUpperCase())} — ${esc(stage.toUpperCase())} STANDINGS</h2><span class="group-stage-status">${esc(standings?.stageStatus || "Awaiting Race Director results.")}</span></div><p class="empty-state later-stage-awaiting">Awaiting Race Director results.</p></section>`;
  }
  if (stage === "Knockout") return knockoutPotStandings(group, standings, selector);
  if (stage === "Final") return finalStageStandings(group, standings, selector);
  const rounds = standings.rounds || [];
  const boundary = window.PenroseCore.qualificationBoundary({ ...standings, competitionStage: stage });
  const semiFinalConfirmed = stage === "Semi-Final" && standings.advancementConfirmed === true && standings.stageStatus === "GREEN — FINAL";
  const columns = 3 + rounds.length + (groupB ? 2 : 1);
  const qualificationInfo = semiFinalConfirmed
    ? `<details class="qualification-info"><summary aria-label="Show qualification explanation" title="Qualification rule"><span aria-hidden="true">i</span></summary><div class="qualification-info-text"><strong>Semi-Final qualification</strong><p>The top five teams in each group qualify for the Grand Final. The bottom three are eliminated. Group Stage and Knockout points do not carry into this stage.</p></div></details>`
    : "";
  const roundHeaders = rounds.map((round) => `<th title="Round ${round.raceNumber} Points">R${Number(round.raceNumber)}</th>`).join("");
  const rows = standings.teams.map((team, index) => {
    const rank = team.position ?? "—";
    const zoneHeading = index === 0 && boundary.qualifyingZoneLabel
      ? `<tr class="standings-zone-heading qualifying-zone-heading"><td colspan="${columns}">${esc(boundary.qualifyingZoneLabel)}</td></tr>` : "";
    const dropLabel = boundary.dropZoneLabel || "";
    const dropHeading = boundary.lineAfter === index
      ? `<tr class="standings-zone-heading drop-zone-heading"><td colspan="${columns}"><strong>${esc(dropLabel)}</strong></td></tr>` : "";
    const points = rounds.map((round) => {
      const value = team.roundPoints?.[String(round.raceNumber)];
      return `<td>${value == null ? "—" : Number(value).toLocaleString("en-GB")}</td>`;
    }).join("");
    const deduction = (value, cls) => `<td class="${cls}">${value == null || Number(value) === 0 ? "—" : `−${Number(value).toLocaleString("en-GB")}`}</td>`;
    const total = team.totalPoints == null ? "—" : Number(team.totalPoints).toLocaleString("en-GB");
    const minimumIcon = team.totalPoints === 0 && Number(team.uncappedTotal) < 0
      ? minimumPointsIcon({ ...team, race1Points: team.earnedPoints, race2Points: 0 }, group) : "";
    const boundaryInfo = boundary.lineAfter === index + 1 ? qualificationInfo : "";
    const row = `${zoneHeading}${dropHeading}<tr><td class="rank">${esc(rank)}</td><td class="group-team-name">${teamNameMarkup(team.name, team.key)}</td>${points}${deduction(team.ppDeductions, "pp-deduction-points")}${groupB ? deduction(team.driverComplianceDeductions, "compliance-deduction-points") : ""}<td class="lap-time">${total}${minimumIcon}</td></tr>${boundary.lineAfter === index + 1 ? `<tr class="elimination-divider"><td colspan="${columns}"><div class="qualification-line-content"><strong>${esc(boundary.label)}${boundary.tie ? " · CUTOFF TIE UNRESOLVED" : ""}</strong>${boundaryInfo}</div></td></tr>` : ""}`;
    return row;
  }).join("");
  const tie = boundary.tie ? '<p class="group-stage-alert">Tie at the advancement cutoff; progression is undecided.</p>' : "";
  const headers = `${roundHeaders}${standingsHeading("PP", PP_TOOLTIP, PP_TOOLTIP_TITLE, true, "pp-conversion")}${groupB ? standingsHeading("DC", DC_TOOLTIP, DC_TOOLTIP_TITLE, true) : ""}${standingsHeading("TOTAL", "Total Championship Points After Deductions")}`;
  const finalApproved = stage === "Final" && standings.officiallyApproved === true && standings.stageStatus === "FINAL" && standings.advancementConfirmed === true;
  const finalWinner = standings.teams.find((team) => Number(team.position) === 1);
  const stageNote = semiFinalConfirmed
    ? "Semi-Final results are final. The top five teams in each group qualify for the Grand Final; points reset to zero for this stage."
    : stage === "Final"
    ? finalApproved
      ? `${group} Grand Final results are officially approved. ${finalWinner?.name || "The winning team"} are confirmed as ${group} Champions and receive £155.`
      : "Final positions determine the group champion; results remain provisional pending approval."
    : "Points reset to zero for this stage. No points are carried forward.";
  const semiFinalBanner = semiFinalConfirmed
    ? `<div class="round-ticket-status round-ticket-status-complete semi-final-confirmation" role="status"><span aria-hidden="true">🟢</span> ${esc(group.toUpperCase())} SEMI-FINAL — GREEN — FINAL · ALL STEWARDING TICKETS AND APPEALS RESOLVED</div>`
    : "";
  const statusClass = semiFinalConfirmed ? "group-stage-status group-stage-status-final" : "group-stage-status";
  const statusLabel = stage === "Final" && !finalApproved ? "PROVISIONAL · AWAITING APPROVAL" : standings.stageStatus;
  return `${selector}<section class="group-stage-section later-stage-section"><div class="group-standings-heading"><h2>${esc(group.toUpperCase())} — ${esc(stage.toUpperCase())} STANDINGS</h2><span class="${statusClass}">${esc(statusLabel)}</span></div>${semiFinalBanner}<p class="stage-reset-note">${esc(stageNote)}</p>${!standings.resultsCaptured ? '<p class="later-stage-awaiting">Awaiting Race Director results.</p>' : ""}${tie}<div class="group-standings-card${groupB ? " group-b-standings-card" : ""}"><table class="group-standings-table${groupB ? " group-b-standings-table" : ""}"><thead><tr><th>POS</th><th>TEAM</th>${headers}</tr></thead><tbody>${rows}</tbody></table></div>${standings.validationIssues?.length ? `<details class="stage-validation-note"><summary>Race Director data validation</summary><ul>${standings.validationIssues.map((issue) => `<li>${esc(issue)}</li>`).join("")}</ul></details>` : ""}</section>`;
}
function finalStageStandings(group, standings, selector = "") {
  const homepage = page === "home";
  const groupB = group === "Group B";
  const finalApproved = standings.officiallyApproved === true && standings.stageStatus === "FINAL" && standings.advancementConfirmed === true;
  const finalWinner = standings.teams.find((team) => Number(team.position) === 1);
  const hasPp = standings.teams.some((team) => Number(team.ppDeductions || 0) !== 0);
  const hasDc = standings.teams.some((team) => Number(team.driverComplianceDeductions || 0) !== 0);
  const homeColumns = ["POS", "TEAM", "R1", ...(hasPp ? ["PP"] : []), ...(hasDc ? ["DC"] : []), "TOTAL"];
  const rows = standings.teams.map((team) => {
    const value = (number) => number == null || Number(number) === 0 ? "—" : Number(number).toLocaleString("en-GB");
    const deduction = (number) => number == null || Number(number) === 0 ? "—" : `−${Number(number).toLocaleString("en-GB")}`;
    const total = team.totalPoints == null ? "—" : Number(team.totalPoints).toLocaleString("en-GB");
    if (homepage) {
      const combinedRound = Number(team.sprintQualifyingPoints || 0) + Number(team.sprintRacePoints || 0) + Number(team.featureQualifyingPoints || 0) + Number(team.featureRacePoints || 0);
      const deductions = `${homeColumns.includes("PP") ? `<td class="pp-deduction-points">${deduction(team.ppDeductions)}</td>` : ""}${homeColumns.includes("DC") ? `<td class="compliance-deduction-points">${deduction(team.driverComplianceDeductions)}</td>` : ""}`;
      return `<tr><td class="rank">${esc(team.position ?? "—")}</td><td class="group-team-name">${teamNameMarkup(team.name, team.key)}</td><td>${combinedRound.toLocaleString("en-GB")}</td>${deductions}<td class="lap-time">${total}</td></tr>`;
    }
    return `<tr><td class="rank">${esc(team.position ?? "—")}</td><td class="group-team-name">${teamNameMarkup(team.name, team.key)}</td><td>${value(team.sprintQualifyingPoints)}</td><td>${value(team.sprintRacePoints)}</td><td>${value(team.featureQualifyingPoints)}</td><td>${value(team.featureRacePoints)}</td><td class="pp-deduction-points">${deduction(team.ppDeductions)}</td><td class="compliance-deduction-points">${deduction(team.driverComplianceDeductions)}</td><td class="lap-time">${total}</td></tr>`;
  }).join("");
  const sprintDetails = "";
  const stewardDetails = "";
  const validation = !homepage && standings.validationIssues?.length ? `<details class="stage-validation-note"><summary>Result status and validation notes</summary><ul>${standings.validationIssues.map((issue) => `<li>${esc(issue)}</li>`).join("")}</ul></details>` : "";
  const sourceNote = "";
  const headers = homepage ? homeColumns : ["POS", "TEAM", "SQ", "SPRINT", "FEATURE Q", "FEATURE", "PP", "DC", "TOTAL"];
  const tableHeaders = headers.map((header) => `<th>${esc(header)}</th>`).join("");
  const homeColgroup = homepage ? `<colgroup><col style="width:8%"><col style="width:48%"><col style="width:${(44 / (homeColumns.length - 3)).toFixed(2)}%">${hasPp ? `<col style="width:${(44 / (homeColumns.length - 3)).toFixed(2)}%">` : ""}${hasDc ? `<col style="width:${(44 / (homeColumns.length - 3)).toFixed(2)}%">` : ""}<col style="width:22%"></colgroup>` : "";
  const tableClass = `group-standings-table final-standings-table${homepage ? " homepage-final-standings-table" : ""}`;
  const calculationNote = "";
  return `${selector}<section class="group-stage-section later-stage-section"><div class="group-standings-heading"><h2>${esc(group.toUpperCase())} — FINAL STANDINGS</h2><span class="group-stage-status${finalApproved ? " group-stage-status-final" : ""}">${esc(standings.stageStatus || "PROVISIONAL")}</span></div>${calculationNote}${finalApproved ? `<p class="round-ticket-status round-ticket-status-complete" role="status">${esc(group.toUpperCase())} GRAND FINAL — OFFICIAL · ${esc(finalWinner?.name || "Champion")} WIN THE £155 PRIZE</p>` : ""}${sourceNote}<div class="group-standings-card final-standings-card"><div class="table-scroll"><table class="${tableClass}">${homeColgroup}<thead><tr>${tableHeaders}</tr></thead><tbody>${rows}</tbody></table></div></div>${sprintDetails}${stewardDetails}${validation}</section>`;
}
function knockoutPotStandings(group, standings, selector = "") {
  const groupB = group === "Group B";
  const pots = Object.values(standings.pots || {}).sort((a, b) => Number(a.pot) - Number(b.pot));
  const allFinal = pots.length > 0 && pots.every((pot) => pot.advancementStatus === "FINAL" && pot.advancementConfirmed === true);
  const reviewRequired = pots.some((pot) => pot.advancementStatus === "FINALISATION REVIEW REQUIRED") || standings.validationIssues?.some((issue) => String(issue).startsWith("FINALISATION REVIEW REQUIRED"));
  const status = allFinal ? "GREEN — FINAL" : reviewRequired ? "RED — FINALISATION REVIEW REQUIRED" : standings.resultsCaptured
    ? "RED — PROVISIONAL"
    : "AWAITING RACE RESULTS";
  const banner = allFinal
    ? '<div class="round-ticket-status round-ticket-status-final" role="status">GREEN — FINAL · QUALIFICATIONS CONFIRMED</div>'
    : reviewRequired
      ? '<div class="round-ticket-status round-ticket-status-awaiting" role="status">RED — FINALISATION REVIEW REQUIRED</div>'
      : standings.resultsCaptured
        ? '<div class="round-ticket-status round-ticket-status-awaiting" role="status">RED — PROVISIONAL · AWAITING STEWARDING TICKETS &amp; APPEALS</div>'
    : "";
  const tables = pots.map((pot) => {
    const boundary = window.PenroseCore.potQualificationBoundary(pot);
    const columns = groupB ? 7 : 6;
    const rows = pot.teams.map((team, index) => {
      const deduction = (value, cls) => `<td class="${cls}">${value == null || Number(value) === 0 ? "—" : `−${Number(value).toLocaleString("en-GB")}`}</td>`;
      const points = team.earnedPoints == null ? "—" : Number(team.earnedPoints).toLocaleString("en-GB");
      const total = team.totalPoints == null ? "—" : Number(team.totalPoints).toLocaleString("en-GB");
      const label = pot.ranked ? (team.qualificationStatus || "AWAITING RACE RESULTS") : "AWAITING RACE RESULTS";
      const labelClass = label === "AT RISK" || label === "ELIMINATED" ? "team-eliminated-label" : label === "QUALIFIED" || label.startsWith("PROVISIONALLY") ? "team-qualified-label" : "";
      const statusCell = `<small class="team-outcome-label ${labelClass}">${esc(label)}</small>`;
      const row = `<tr><td class="rank">${esc(team.position ?? "—")}</td><td class="group-team-name">${teamNameMarkup(team.name, team.key)}${statusCell}</td><td>${points}</td>${deduction(team.ppDeductions, "pp-deduction-points")}${groupB ? deduction(team.driverComplianceDeductions, "compliance-deduction-points") : ""}<td class="lap-time">${total}</td></tr>`;
      const line = boundary.lineAfter === index + 1 ? `<tr class="elimination-divider"><td colspan="${columns}"><span class="qualification-rule"></span><strong>${esc(boundary.label)}</strong></td></tr>` : "";
      return row + line;
    }).join("");
    const pointsHeader = standingsHeading("POINTS", "Knockout points earned; Group Stage points do not carry forward");
    const potIssue = pot.validationIssues?.length ? `<p class="group-stage-alert">${pot.validationIssues.map(esc).join(" ")}</p>` : "";
    return `<section class="knockout-pot"><h3>Pot ${Number(pot.pot)} <small>${esc(pot.ranked ? (pot.advancementStatus === "FINAL" ? "FINAL RESULTS" : "RESULTS PROVISIONAL") : "INCOMPLETE RESULTS")}</small></h3><div class="group-standings-card"><table class="group-standings-table"><thead><tr><th>POS</th><th>TEAM</th>${pointsHeader}${standingsHeading("PP", PP_TOOLTIP, PP_TOOLTIP_TITLE, true, "pp-conversion")}${groupB ? standingsHeading("DC", DC_TOOLTIP, DC_TOOLTIP_TITLE, true) : ""}${standingsHeading("TOTAL", "Adjusted Knockout points")}</tr></thead><tbody>${rows || `<tr><td colspan="${columns}">AWAITING RACE RESULTS</td></tr>`}</tbody></table></div>${potIssue}${pot.cutoffTieRequiresRule ? '<p class="group-stage-alert">Tie at the elimination cutoff; manual review required.</p>' : ""}</section>`;
  }).join("");
  const issue = standings.validationIssues?.length ? `<details class="stage-validation-note"><summary>Race Director data validation</summary><ul>${standings.validationIssues.map((item) => `<li>${esc(item)}</li>`).join("")}</ul></details>` : "";
  const qualifiedCount = pots.reduce((sum, pot) => sum + pot.teams.filter((team) => team.qualificationStatus === "QUALIFIED").length, 0);
  const eliminatedCount = pots.reduce((sum, pot) => sum + pot.teams.filter((team) => team.qualificationStatus === "ELIMINATED").length, 0);
  const qualificationSummary = allFinal
    ? `<p class="stage-reset-note">Group Stage points do not carry forward. ${qualifiedCount} teams are confirmed for the Semi-Final and ${eliminatedCount} teams are eliminated in ${esc(group)}.</p>`
    : `<p class="stage-reset-note">Group Stage points do not carry forward. ${allFinal ? "The top four teams in each Pot are confirmed for the Semi-Final; the lowest team in each Pot is eliminated." : "The lowest scoring team in each Pot is eliminated; all others progress to the Semi-Final."}</p>`;
  return `${selector}<section class="group-stage-section later-stage-section knockout-section"><div class="group-standings-heading"><h2>${esc(group.toUpperCase())} — KNOCKOUT POT STANDINGS</h2><span class="group-stage-status">${esc(status)}</span></div>${banner}${qualificationSummary}${!pots.length ? '<p class="empty-state later-stage-awaiting">AWAITING RACE RESULTS</p>' : tables}${issue}</section>`;
}
function groupPageStandings(group) {
  return COMPETITION_STAGE === "Group Stage"
    ? `${competitionStageSelector(group)}${groupStageStandings(group, "Group Stage")}`
    : laterStageStandings(group, COMPETITION_STAGE);
}
function currentStageLabel(stage) {
  const configuredLabel = window.PENROSE_SITE_CONFIG?.currentStageDisplayLabel;
  if (configuredLabel) return String(configuredLabel).toUpperCase();
  return stage === "Group Stage" ? "GROUP STAGE (RACES 1 & 2)" : String(stage || "Group Stage").toUpperCase();
}
function homepageStageStandings() {
  const stage = sourceData.currentStage?.stage && ["Group Stage", "Knockout", "Semi-Final", "Final"].includes(sourceData.currentStage.stage)
    ? sourceData.currentStage.stage : "Group Stage";
  const ambiguity = sourceData.currentStage?.activationAmbiguous
    ? '<p class="stage-activation-note">Later-stage results could not be verified. Showing the last confirmed stage.</p>' : "";
  const tables = stage === "Group Stage"
    ? `${groupStageStandings("Group A", "Group Stage")}${groupStageStandings("Group B", "Group Stage")}`
    : `${laterStageStandings("Group A", stage, false)}${laterStageStandings("Group B", stage, false)}`;
  return `<section class="current-competition-stage"><div class="current-stage-title"><p class="eyebrow">Championship progression</p><h2>CURRENT STAGE — ${esc(currentStageLabel(stage))}</h2>${ambiguity}</div><div class="home-group-standings-grid">${tables}</div></section>`;
}
function noStageResultsStats(selected) {
  const emptyLap = (title, index) => `<article class="leaderboard-card"><div class="card-heading"><div><span class="card-overline">${index}</span><h3>${esc(title)}</h3></div><span class="card-icon">—</span></div><p class="empty-state">No results are available in this competition scope.</p></article>`;
  return `<section class="section-block leaderboard-section phase4d-statistics"><div class="section-heading"><div><p class="eyebrow">Driver performance</p><h2>Performance <em>Leaderboards</em></h2><p class="performance-subtitle">Fast laps and standout performances across the Penrose Cup.</p></div></div>${statisticsScopeContext(selected)}<div class="leaderboard-grid">${emptyLap("Fastest Qualifying — Cumulative Lap Times", "01 / QUALIFYING")}${emptyLap("Fastest Race Laps — Cumulative Lap Times", "02 / MAIN RACE")}</div></section>`;
}
function mainStatistics(selected) {
  const groupStageFinal = ["Group A", "Group B"].every((group) => sourceData.groupStage?.groups?.[group]?.stageStatus === "CONFIRMED");
  const status = groupStageFinal ? '<p class="group-stage-final-notice" role="status">GROUP STAGE — FINAL · ALL STEWARDING TICKETS AND APPEALS RESOLVED</p>' : "";
  return `<section class="section-block leaderboard-section phase4d-statistics" id="statistics"><div class="section-heading"><div><p class="eyebrow">Driver performance</p><h2>Performance <em>Leaderboards</em></h2><p class="performance-subtitle">Fast laps and standout performances across the Penrose Cup.</p>${status}</div></div>${statisticsScopeContext(selected)}<div class="leaderboard-grid">${cumulativeMainCard("ShortQ", "Fastest Qualifying — Cumulative Lap Times", "01", selected)}${cumulativeMainCard("Main Race", "Fastest Race Laps — Cumulative Lap Times", "02", selected)}</div></section>`;
}
function missingCoverage(events) {
  if (scope !== "preliminary") return "";
  const sessions = events.flatMap((event) => event.sessions.filter((item) => ["ShortQ", "Main Race"].includes(item.session)).map((item) => ({ ...item, eventName: event.name, circuit: event.circuit })));
  const missing = sessions.filter((item) => item.lapHistoryState === "missing");
  const coverage = sourceData.coverage;
  return `<section class="section-block coverage-section page-coverage"><details class="coverage-disclosure"><summary><span>Data coverage and exceptions</span><small>${missing.length} sessions without lap-history records</small></summary><div class="coverage-disclosure-content"><div class="section-heading"><div><p class="eyebrow">Preliminary round coverage</p><h2>Results and <em>telemetry coverage.</em></h2></div></div><div class="coverage-grid"><article class="coverage-card coverage-primary"><span class="card-overline">RESULTS TIMES WITHOUT TELEMETRY</span><h3>${coverage.qualifyingResultLapsWithoutTelemetry} qualifying · ${coverage.raceResultLapsWithoutTelemetry} race</h3><p>Race Director Results times remain eligible even when lap-history telemetry is unavailable.</p></article><article class="coverage-card"><span class="card-overline">NO LAP HISTORY</span><h3>${missing.length} sessions</h3><p>Placement Race 3 qualifying, Placement Race 3 main race and Placement Race 6 qualifying have no telemetry lap history.</p></article><article class="coverage-card"><span class="card-overline">NO VALID RESULTS TIME</span><h3>${coverage.qualifyingRowsWithoutBestTime} qualifying · ${coverage.raceRowsWithoutBestTime} race</h3><p>These result rows contain no usable saved best-lap time and display N/A. No substitute values are inferred.</p></article></div><div class="table-scroll"><table class="coverage-table"><thead><tr><th>Event</th><th>Session</th><th>Valid captured laps</th><th>Coverage</th></tr></thead><tbody>${sessions.map((item) => `<tr><td>${esc(item.eventName)}<small>${esc(item.circuit)} · ${esc(date(item.date))}</small></td><td>${item.session === "ShortQ" ? "Qualifying" : "Main Race"}</td><td>${Number(item.validLaps || 0).toLocaleString()}</td><td><span class="state-pill ${item.lapHistoryState === "missing" ? "missing" : "complete"}">${item.lapHistoryState === "missing" ? "No lap history" : "History captured"}</span></td></tr>`).join("")}</tbody></table></div></div></details></section>`;
}
function emptyCompetition(events) {
  if (events.length) return "";
  const label = scope === "overall" ? "Group A/B" : scope === "group-a" ? "Group A" : "Group B";
  const message = scope === "overall"
    ? "Group competition events are not captured yet. Placement results remain part of each driver’s overall cumulative path when group rounds are added."
    : `${label} competition events have not been captured yet. This page already includes placement results for drivers assigned to this group; group-round totals will be added as results arrive.`;
  return `<section class="empty-state competition-empty"><span class="card-overline">NO GROUP-STAGE RESULTS</span><h2>${esc(label)} competition results are not available yet.</h2><p>${esc(message)}</p>${scope !== "preliminary" ? `<a class="hero-link" href="preliminary.html">View preliminary rounds <span aria-hidden="true">↗</span></a>` : ""}${page === "details" ? "" : `<a class="detail-link" href="${detailUrl(scope)}">View Details →</a>`}</section>${page === "details" ? "" : noStageResultsStats(selection())}`;
}
function mainPageContent() {
  const events = scopeEvents();
  scopeData = { ...sourceData, events };
  const info = SCOPE_INFO[scope] || SCOPE_INFO.preliminary;
  const lead = hero(titleMarkup(info.title), info.eyebrow, info.intro);
  const next = scope === "group-a" ? championshipWinnersShowcase("Group A") : scope === "group-b" ? championshipWinnersShowcase("Group B") : "";
  const groupStandings = scope === "group-a" ? groupPageStandings("Group A") : scope === "group-b" ? groupPageStandings("Group B") : "";
  if (!events.length) return `${lead}${next}${groupStandings}${emptyCompetition(events)}`;
  const selected = selection();
  return `${lead}${next}${groupStandings}<section class="section-block stage-overview"><div class="section-heading"><div><p class="eyebrow">Competition scope</p><h2>${esc(info.title)} <em>only.</em></h2></div><p class="section-note">${events.length} eligible event${events.length === 1 ? "" : "s"} · preliminary and group stages stay separate.</p></div>${filterPanel(events)}<div id="stage-summary">${summaryCards(events, selected)}</div><p class="table-footnote" id="active-filter-note">Filters apply to cumulative statistics within this competition stage.</p></section><div id="main-statistics">${mainStatistics(selected)}</div>${missingCoverage(events)}`;
}
function homePageContent() {
  return `${openingHero()}${championshipWinnersShowcase()}${homepageStageStandings()}${prizeBreakdownSection()}`;
}
function mvpGroupStats(group) {
  const groupByDriver = new Map((sourceData.drivers || []).map((driver) => [driver.key, driver.group]));
  const stats = new Map();
  const getStats = (entry) => {
    if (groupByDriver.get(entry.driverKey) !== group) return null;
    if (!stats.has(entry.driverKey)) stats.set(entry.driverKey, {
      key: entry.driverKey, driver: entry.driver, teams: new Set(), starts: 0,
      points: 0, wins: 0, seconds: 0, thirds: 0, podiums: 0, fastestLaps: 0,
    });
    return stats.get(entry.driverKey);
  };
  for (const entry of sourceData.sessionEntries || []) {
    if (!["Main Race", "Sprint Race"].includes(entry.session) || entry.raceParticipated !== true) continue;
    const row = getStats(entry);
    if (!row) continue;
    row.teams.add(entry.team);
    row.points += Number(entry.racePoints) || 0;
    if (entry.session === "Sprint Race") continue;
    row.starts += 1;
    const position = Number(entry.finishPosition);
    if (entry.raceStatus === "Finished" && [1, 2, 3].includes(position)) {
      row.podiums += 1;
      if (position === 1) row.wins += 1;
      else if (position === 2) row.seconds += 1;
      else row.thirds += 1;
    }
  }
  const bestLapsBySession = new Map();
  for (const lap of sourceData.bestLaps || []) {
    if (lap.session !== "Main Race" || !Number.isFinite(Number(lap.milliseconds))) continue;
    if (!bestLapsBySession.has(lap.sessionKey)) bestLapsBySession.set(lap.sessionKey, []);
    bestLapsBySession.get(lap.sessionKey).push(lap);
  }
  for (const laps of bestLapsBySession.values()) {
    const fastest = Math.min(...laps.map((lap) => Number(lap.milliseconds)));
    for (const lap of laps) {
      if (Number(lap.milliseconds) !== fastest) continue;
      const row = stats.get(lap.driverKey);
      if (row) row.fastestLaps += 1;
    }
  }
  return [...stats.values()].sort((a, b) => b.points - a.points || b.podiums - a.podiums || b.wins - a.wins || b.fastestLaps - a.fastestLaps || a.driver.localeCompare(b.driver, "en", { sensitivity: "base" }));
}
function mvpGroupTable(group) {
  const rows = mvpGroupStats(group);
  const total = (key) => rows.reduce((sum, row) => sum + row[key], 0);
  const tableRows = rows.map((row, index) => `<tr><td class="rank">${String(index + 1).padStart(2, "0")}</td><td class="mvp-driver-name">${esc(row.driver)}</td><td class="mvp-team-list">${esc([...row.teams].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" })).join(" · "))}</td><td>${row.starts}</td><td class="lap-time">${row.points.toLocaleString("en-GB")}</td><td>${row.wins}</td><td>${row.seconds}</td><td>${row.thirds}</td><td>${row.podiums}</td><td>${row.fastestLaps}</td></tr>`).join("");
  return `<section class="section-block mvp-group-section"><div class="section-heading"><div><p class="eyebrow">${esc(group)} · DRIVER AWARDS</p><h2>${esc(group)} <em>MVP standings</em></h2></div><p class="section-note">${rows.length} drivers · ${total("points").toLocaleString("en-GB")} race points · ${total("podiums")} podiums · ${total("fastestLaps")} fastest laps</p></div><div class="mvp-table-card"><div class="table-scroll"><table class="mvp-table"><thead><tr><th>Rank</th><th>Driver</th><th>Team(s)</th><th>Starts</th><th>Points</th><th>Wins</th><th>2nd</th><th>3rd</th><th>Podiums</th><th>Fastest laps</th></tr></thead><tbody>${tableRows}</tbody></table></div></div></section>`;
}
function mvpsPageContent() {
  return `${hero(titleMarkup("MVP's"), "CUP-WIDE DRIVER LEADERBOARD", "Driver points, podiums and fastest laps across the Penrose Cup.")}<section id="statistics" class="mvp-page-note"><p>Rankings cover the tournament from the preliminary rounds through the Grand Final. Total race points include Feature/Main Race and Grand Final Sprint points; starts, wins, podiums and fastest laps retain the established Main Race basis. Qualifying points and team-level PP/DC deductions are not assigned to drivers.</p></section>${mvpGroupTable("Group A")}${mvpGroupTable("Group B")}`;
}
function formatLapCell(lap) {
  if (!lap) return "—";
  return `<span class="lap-time">${time(lap.milliseconds)}</span>`;
}
const DRIVER_DATA_COLUMNS = [
  { key: "driver", label: "Driver", sortable: true, type: "text" },
  { key: "team", label: "Team", sortable: true, type: "text" },
  { key: "group", label: "Group" },
  { key: "event", label: "Race / Round" },
  { key: "circuit", label: "Circuit" },
  { key: "raceStatus", label: "Race Status" },
  { key: "racePoints", label: "Race Points", sortable: true, type: "number" },
  { key: "racesEntered", label: "Races Entered", sortable: true, type: "number" },
  { key: "racesParticipated", label: "Races Raced", sortable: true, type: "number" },
  { key: "startingGridPosition", label: "Starting Grid", sortable: true, type: "number" },
  { key: "finishingPosition", label: "Finishing Position", sortable: true, type: "number" },
  { key: "positionsGained", label: "Positions Gained", sortable: true, type: "number" },
  { key: "qualifyingLap", label: "Fastest Qualifying Lap", sortable: true, type: "lap" },
  { key: "raceLap", label: "Fastest Race Lap", sortable: true, type: "lap" },
  { key: "gamePenaltySeconds", label: "Game Penalties", sortable: true, type: "number" },
  { key: "stewardPenaltySeconds", label: "Steward Penalties", sortable: true, type: "number" },
  { key: "combinedPenaltySeconds", label: "Total Penalties", sortable: true, type: "number" },
];
function normalizeSearch(value) {
  return String(value ?? "").normalize("NFKC").toLocaleLowerCase();
}
function allDriverDataRows() {
  return window.PenroseCore.raceBreakdown(sourceData, sourceData.events || []);
}
function driverDataFilterMarkup(rows, events) {
  const options = (values, selected, emptyLabel, valueOf, labelOf) => `<option value="">${emptyLabel}</option>${values.map((item) => {
    const value = valueOf(item);
    return `<option value="${esc(value)}"${selected === value ? " selected" : ""}>${esc(labelOf(item))}</option>`;
  }).join("")}`;
  const eventList = [...events].sort((a, b) => (a.date || "").localeCompare(b.date || "") || a.name.localeCompare(b.name));
  const teams = [...new Map(rows.map((row) => [row.teamKey, { key: row.teamKey, name: row.team }])).values()]
    .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
  const circuits = [...new Set(rows.map((row) => row.circuit).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const groups = ["Preliminary", "Group A", "Group B"];
  return `<section class="filters-panel page-filters driver-data-filters" aria-label="Driver Data filters">
    <div class="driver-search-block"><label for="driver-search">Search Driver</label><div class="driver-search-row"><input id="driver-search" type="search" autocomplete="off" placeholder="Enter a full or partial driver name" value="${esc(driverDataSearch)}"><button id="clear-driver-search" type="button" aria-label="Clear driver search">Clear</button></div></div>
    <div class="driver-filter-grid">
      <label>Group<select id="driver-group-filter">${options(groups, driverDataFilters.group === "All" ? "" : driverDataFilters.group, "All groups", (item) => item, (item) => item)}</select></label>
      <label>Race / Round<select id="driver-event-filter">${options(eventList, driverDataFilters.event, "All races / rounds", (item) => item.key, (item) => item.name)}</select></label>
      <label>Team<select id="driver-team-filter">${options(teams, driverDataFilters.team, "All teams", (item) => item.key, (item) => item.name)}</select></label>
      <label>Circuit<select id="driver-circuit-filter">${options(circuits, driverDataFilters.circuit, "All Circuits", (item) => item, (item) => item)}</select></label>
    </div>
    <button class="reset-button driver-reset-button" id="reset-driver-data" type="button">Reset filters <span aria-hidden="true">↺</span></button>
  </section>`;
}
function driverDataSortValue(row, key) {
  if (key === "qualifyingLap") return row.qualifyingLap?.milliseconds ?? null;
  if (key === "raceLap") return row.raceLap?.milliseconds ?? null;
  if (key === "gamePenaltySeconds") return row.penaltyAvailable ? row.gamePenaltySeconds : null;
  if (key === "stewardPenaltySeconds") return row.penaltyAvailable ? row.stewardPenaltySeconds : null;
  if (key === "combinedPenaltySeconds") return row.penaltyAvailable ? row.combinedPenaltySeconds : null;
  return row[key] ?? null;
}
function sortDirectionFor(key) {
  return ["positionsGained", "gamePenaltySeconds", "stewardPenaltySeconds", "combinedPenaltySeconds"].includes(key) ? "desc" : "asc";
}
function filteredDriverDataRows() {
  const query = normalizeSearch(driverDataSearch).trim();
  const rows = allDriverDataRows().filter((row) => {
    if (driverDataFilters.group === "Preliminary" && row.stage !== "Placement Race") return false;
    if (["Group A", "Group B"].includes(driverDataFilters.group) && row.group !== driverDataFilters.group) return false;
    if (driverDataFilters.event && row.eventKey !== driverDataFilters.event) return false;
    if (driverDataFilters.team && row.teamKey !== driverDataFilters.team) return false;
    if (driverDataFilters.circuit && row.circuit !== driverDataFilters.circuit) return false;
    return !query || normalizeSearch(row.driver).includes(query);
  });
  const column = DRIVER_DATA_COLUMNS.find((item) => item.key === driverDataSort.key) || DRIVER_DATA_COLUMNS[0];
  const multiplier = driverDataSort.direction === "desc" ? -1 : 1;
  return rows.sort((a, b) => {
    const aValue = driverDataSortValue(a, column.key);
    const bValue = driverDataSortValue(b, column.key);
    const aMissing = aValue === null || aValue === undefined || (column.type !== "text" && !Number.isFinite(Number(aValue)));
    const bMissing = bValue === null || bValue === undefined || (column.type !== "text" && !Number.isFinite(Number(bValue)));
    if (aMissing !== bMissing) return aMissing ? 1 : -1;
    if (!aMissing) {
      let comparison;
      if (column.type === "text") comparison = String(aValue).localeCompare(String(bValue), "en", { sensitivity: "base" });
      else comparison = Number(aValue) - Number(bValue);
      if (comparison) return comparison * multiplier;
    }
    return (a.date || "").localeCompare(b.date || "") || a.event.localeCompare(b.event) || a.driverKey.localeCompare(b.driverKey);
  });
}
function positionLabel(value) {
  return Number.isInteger(Number(value)) && Number(value) > 0 ? `P${Number(value)}` : "—";
}
function gainMarkup(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  const number = Number(value);
  const label = number > 0 ? `+${number}` : String(number);
  const kind = number > 0 ? "positive" : number < 0 ? "negative" : "neutral";
  return `<span class="positions-gained ${kind}">${esc(label)}</span>`;
}
function driverDataTableHeader() {
  return DRIVER_DATA_COLUMNS.map((column) => {
    if (!column.sortable) return `<th scope="col">${esc(column.label)}</th>`;
    const active = driverDataSort.key === column.key;
    const direction = active ? driverDataSort.direction : "none";
    const arrow = active ? (driverDataSort.direction === "asc" ? "↑" : "↓") : "↕";
    return `<th scope="col" aria-sort="${direction === "none" ? "none" : direction === "asc" ? "ascending" : "descending"}"><button type="button" class="driver-sort${active ? " active" : ""}" data-driver-sort="${esc(column.key)}">${esc(column.label)} <span aria-hidden="true">${arrow}</span></button></th>`;
  }).join("");
}
function driverDataTableRow(row) {
  const gainClass = row.positionsGained > 0 ? "positive" : row.positionsGained < 0 ? "negative" : "neutral";
  const raceStatus = row.raceEntered
    ? (row.raceStatus || (row.raceParticipationState === "unverified" ? "Unverified" : row.raceParticipated ? "Result entered" : "Not started"))
    : "—";
  const racePoints = row.racePoints === null || row.racePoints === undefined ? "—" : String(row.racePoints);
  return `<tr data-driver-key="${esc(row.driverKey)}" data-event-key="${esc(row.eventKey)}"><td class="driver-cell"><span class="driver-name">${esc(row.driver)}</span></td><td>${teamNameMarkup(row.team, row.teamKey)}</td><td>${esc(row.group || "Unassigned")}</td><td class="driver-race-cell">${esc(row.event)}<small>${esc(date(row.date))}</small></td><td>${esc(row.circuit || "—")}</td><td class="race-status-value">${esc(raceStatus)}</td><td class="numeric-position">${esc(racePoints)}</td><td class="numeric-position">${Number(row.racesEntered || 0)}</td><td class="numeric-position">${Number(row.racesParticipated || 0)}</td><td class="numeric-position">${positionLabel(row.startingGridPosition)}</td><td class="numeric-position">${positionLabel(row.finishingPosition)}</td><td>${gainMarkup(row.positionsGained)}</td><td>${formatLapCell(row.qualifyingLap)}</td><td>${formatLapCell(row.raceLap)}</td><td class="penalty-value">${row.penaltyAvailable ? penaltyTime(row.gamePenaltySeconds) : "—"}</td><td class="penalty-value steward-penalty">${row.penaltyAvailable ? penaltyTime(row.stewardPenaltySeconds) : "—"}</td><td class="penalty-value total-penalty">${row.penaltyAvailable ? penaltyTime(row.combinedPenaltySeconds) : "—"}</td></tr>`;
}
function driverDataBody(rows) {
  if (!rows.length) {
    const message = driverDataSearch.trim()
      ? `No driver or race records match “${esc(driverDataSearch.trim())}”. Try a shorter name or clear a filter.`
      : "No race records match these filters.";
    return `<tr><td class="empty-row" colspan="17">${message}</td></tr>`;
  }
  return rows.map(driverDataTableRow).join("");
}
function detailsContent() {
  const events = sourceData.events || [];
  const allRows = allDriverDataRows();
  const rows = filteredDriverDataRows();
  const lead = hero(titleMarkup("Driver Data"), "Corrected result identities · Penrose Cup race records", "Search a driver to see every matching race record, from their assigned Preliminary Placement Race through later competition rounds as results become available.");
  return `${lead}${driverDataFilterMarkup(allRows, events)}<section class="section-block leaderboard-section driver-data-section" id="statistics"><div class="section-heading"><div><p class="eyebrow" id="driver-data-count">${rows.length} race records</p><h2>Driver <em>data.</em></h2></div></div><details class="ranking-info detail-method-disclosure"><summary>Position, lap-time and penalty methods</summary><p class="detail-method">Every Main Race Results row is shown as a race entry. Finished, DNF, Retired and DSQ statuses count as raced; DNS is entered but not raced. A missing live telemetry record does not change participation. Race Points and status come from Race Director Results. Lap times use valid saved Results bests and show N/A when absent. Penalty values use the mapped result row: net game seconds plus steward seconds; appeal relief is applied once.</p></details><div class="leaderboard-card detail-table-card driver-data-card"><div class="table-scroll driver-data-scroll"><table class="race-breakdown-table driver-data-table" id="driver-data-table"><thead><tr>${driverDataTableHeader()}</tr></thead><tbody>${driverDataBody(rows)}</tbody></table></div></div></section>`;
}
function renderMainStats() {
  const target = $("#main-statistics");
  if (target) target.innerHTML = mainStatistics(selection());
  const summary = $("#stage-summary");
  if (summary) summary.innerHTML = summaryCards(scopeData.events, selection());
  const note = $("#active-filter-note");
  if (note) {
    const active = Object.entries(selectedFilters()).filter(([, value]) => value).map(([key]) => key);
    note.textContent = active.length ? `Active filters: ${active.join(", ")}.` : "Filters apply to cumulative statistics within this competition stage.";
  }
}
function renderDriverData() {
  const table = $("#driver-data-table");
  if (!table) return;
  const rows = filteredDriverDataRows();
  table.querySelector("tbody").innerHTML = driverDataBody(rows);
  const count = $("#driver-data-count");
  if (count) count.textContent = `${rows.length} matching race record${rows.length === 1 ? "" : "s"}`;
}
function updateDriverSortIndicators() {
  $$(".driver-sort").forEach((button) => {
    const key = button.dataset.driverSort;
    const column = DRIVER_DATA_COLUMNS.find((item) => item.key === key);
    const active = driverDataSort.key === key;
    const direction = active ? driverDataSort.direction : "none";
    const arrow = active ? (direction === "asc" ? "↑" : "↓") : "↕";
    button.classList.toggle("active", active);
    button.innerHTML = `${esc(column.label)} <span aria-hidden="true">${arrow}</span>`;
    button.closest("th")?.setAttribute("aria-sort", direction === "none" ? "none" : direction === "asc" ? "ascending" : "descending");
  });
}
function wireMainFilters() {
  filters = { event: $("#event-filter"), circuit: $("#circuit-filter"), team: $("#team-filter"), driver: $("#driver-filter") };
  Object.values(filters).forEach((control) => control?.addEventListener("change", renderMainStats));
  $("#reset-filters")?.addEventListener("click", () => { Object.values(filters).forEach((control) => { if (control) control.value = ""; }); renderMainStats(); });
}
function wireDriverDataControls() {
  const search = $("#driver-search");
  search?.addEventListener("input", () => { driverDataSearch = search.value; renderDriverData(); });
  $("#clear-driver-search")?.addEventListener("click", () => {
    driverDataSearch = "";
    if (search) search.value = "";
    search?.focus();
    renderDriverData();
  });
  const controls = {
    group: $("#driver-group-filter"), event: $("#driver-event-filter"),
    team: $("#driver-team-filter"), circuit: $("#driver-circuit-filter"),
  };
  Object.entries(controls).forEach(([key, control]) => control?.addEventListener("change", () => {
    driverDataFilters[key] = control.value || (key === "group" ? "All" : "");
    renderDriverData();
  }));
  $("#reset-driver-data")?.addEventListener("click", () => {
    driverDataSearch = "";
    driverDataFilters = { group: "All", event: "", team: "", circuit: "" };
    driverDataSort = { key: "driver", direction: "asc" };
    if (search) search.value = "";
    Object.values(controls).forEach((control) => { if (control) control.value = ""; });
    updateDriverSortIndicators();
    renderDriverData();
  });
  $$(".driver-sort").forEach((button) => button.addEventListener("click", () => {
    const key = button.dataset.driverSort;
    if (driverDataSort.key === key) {
      driverDataSort.direction = driverDataSort.direction === "asc" ? "desc" : "asc";
    } else {
      driverDataSort = { key, direction: sortDirectionFor(key) };
    }
    updateDriverSortIndicators();
    renderDriverData();
  }));
}
function loadStatistics() {
  const dataUrl = new URL(DATA_URL, document.baseURI).href;
  const assetsUrl = new URL(FINAL_ASSETS_URL, document.baseURI).href;
  return Promise.all([fetch(dataUrl, { cache: "no-store", headers: { "Cache-Control": "no-cache", Pragma: "no-cache" } }), fetch(assetsUrl, { cache: "no-store" }).catch(() => null)]).then(async ([response, assetResponse]) => {
    if (!response.ok) throw new Error(`Statistics request failed: GET ${dataUrl} returned HTTP ${response.status} ${response.statusText || ""}`.trim());
    const contentType = response.headers?.get("content-type") || "";
    const body = await response.text();
    if (contentType && !/\bjson\b/i.test(contentType)) {
      throw new Error(`Statistics request returned ${contentType} instead of JSON from ${dataUrl}. Response starts: ${body.slice(0, 100).replace(/\s+/g, " ")}`);
    }
    try {
      const json = JSON.parse(body);
      if (assetResponse?.ok) {
        try { json.grandFinalTeamAssets = await assetResponse.json(); } catch (_error) { json.grandFinalTeamAssets = null; }
      }
      return json;
    } catch (error) {
      throw new Error(`Statistics response from ${dataUrl} is not valid JSON: ${error.message}`);
    }
  }).then((json) => {
    if (!json || !Array.isArray(json.events) || !Array.isArray(json.drivers) || !json.groupStage?.groups) {
      throw new Error(`Statistics JSON from ${dataUrl} is missing required dashboard data (events, drivers or group standings).`);
    }
    if (!window.PenroseCore || typeof window.PenroseCore.qualificationBoundary !== "function") {
      throw new Error("Dashboard core script is missing or outdated: qualificationBoundary() is unavailable. Reload the page to fetch the current scripts.");
    }
    return json;
  });
}
function renderFromStatistics(json) {
  sourceData = json;
  baseShell();
  lastUpdatedLabel(json.meta?.snapshotCapturedAt);
  if (page === "home") {
    document.title = "Penrose Cup · Home";
    $("#page-content").innerHTML = homePageContent();
  } else if (page === "mvps") {
    document.title = "MVP's · Penrose Cup Statistics";
    $("#page-content").innerHTML = mvpsPageContent();
  } else if (page === "details") {
    document.title = "Driver Data · Penrose Cup Statistics";
    $("#page-content").innerHTML = detailsContent();
    wireDriverDataControls();
    updateDriverSortIndicators();
  } else {
    const savedFilters = selectedFilters();
    filters = {};
    const pageTitle = SCOPE_INFO[scope]?.title || "Penrose Cup";
    document.title = `${pageTitle} · Penrose Cup Statistics`;
    $("#page-content").innerHTML = mainPageContent();
    wireMainFilters();
    for (const [key, value] of Object.entries(savedFilters)) {
      const control = filters[key];
      if (control && [...control.options].some((option) => option.value === value)) control.value = value;
    }
    renderMainStats();
  }
}
async function refreshStatistics() {
  try {
    const json = await loadStatistics();
    renderFromStatistics(json);
  } catch (error) {
    console.error("Penrose Cup statistics refresh failed; keeping the last rendered data.", error);
    if (!sourceData) {
      const message = error instanceof Error ? error.message : String(error);
      const target = $("#page-content");
      if (target) target.innerHTML = `<p class="empty-state load-error" role="alert"><strong>Penrose Cup page could not load.</strong><br>${esc(message)}</p>`;
    }
  }
}
function start() {
  // Statistics refresh only when the page is loaded after an organiser-requested update.
  wireStandingsTooltips();
  if ("BroadcastChannel" in window) {
    const approvalUpdates = new BroadcastChannel("penrose-local-standings");
    approvalUpdates.addEventListener("message", (event) => {
      if (event.data?.type === "compliance-standings-updated") void refreshStatistics();
    });
  }
  void refreshStatistics();
}
start();
