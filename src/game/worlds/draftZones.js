import { Site } from './draftLay.js';
import { terrace } from './draftTerrace.js';
import { noTwigs } from './launchLay.js';
import { machine, spoolOf } from './draftPrinter.js';
import { lawn, layers, works, supports } from './draftWorks.js';
import { mistake, blank, scrap, ribs } from './draftFaults.js';

// ---------------------------------------------------------------------------
// FIRST DRAFT, zone by zone. The first one to be drawn cuts the land into its
// layers; each zone then stands its own things on it.
// ---------------------------------------------------------------------------
const site = (dr) => { if (dr.site) return dr.site; dr.site = new Site(dr); dr.site.spool = spoolOf; noTwigs(dr); terrace(dr); dr.g.printed = true; return dr.site; };
const zone = (lay) => function (D) { const W = site(this); lay(W, W.rev ? W.L - D.b : D.a, W.rev ? W.L - D.a : D.b); };

const DRAW = { fdLawn: lawn, fdLayers: layers, fdPrinter: (W, a, b) => { machine(W); works(W, a, b); }, fdSupports: supports, fdMistake: mistake, fdBlank: blank, fdScrap: scrap, fdRibs: ribs };
const kinds = Object.keys(DRAW);
export const DRAFT_ZONES = {
  kinds, whole: kinds,
  fence: Object.fromEntries(kinds.map((k) => [k, ['none']])),
  draw: Object.fromEntries(kinds.map((k) => [k, zone(DRAW[k])])),
};
