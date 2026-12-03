// Public, non-sensitive presentation settings for the Penrose Cup site.
window.PENROSE_SITE_CONFIG = Object.freeze({
  prizePoolTotalGBP: 745,
  prizeBreakdownImage: "assets/prize745.png?v=20261126-prize745-2",
  prizeBreakdownAlt: "Penrose Cup official prize pool breakdown showing the advertised £745 total and supplied category prizes.",
  currentStageDisplayLabel: "GRAND FINAL",
  nextRaceDetails: Object.freeze({
    panelOverline: "PENROSE CUP — GRAND FINAL",
    stage: "THE GRAND FINAL",
    title: "ABU DHABI GRAND PRIX",
    circuit: "YAS MARINA CIRCUIT",
    countryCode: "AE",
    location: "United Arab Emirates",
    date: "2026-12-06",
    dateLabel: "SUNDAY 6 DECEMBER 2026",
    groupStartTimeLabels: Object.freeze({ "Group A": "7:00 PM UK", "Group B": "8:00 PM UK" }),
    weekendSections: Object.freeze([
      Object.freeze({ title: "SPRINT WEEKEND", items: Object.freeze([["Sprint Qualifying", "Wet"], ["Sprint Race", "Wet"]]) }),
      Object.freeze({ title: "FEATURE RACE WEEKEND", items: Object.freeze([["Qualifying", "Dry"], ["Feature Race", "Dry"]]) }),
    ]),
    championshipPrizes: Object.freeze([["Group A Champions", "£155"], ["Group B Champions", "£155"]]),
  }),
});
