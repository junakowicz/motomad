// ---------------------------------------------------------------------------
// One in every town who patches you up: all of it, at once, while you wait.
// The price follows what is missing, and you see it before you say yes. Where
// your flag is up they want nothing; where somebody else's banner hangs it costs
// more, like the fuel. Who they are and what they say: healTalk.js. What life
// is and how it lasts: life.js, and every bit they give back goes through there.
// And they teach: a level of a skill at a time, for skill points (skills.js), the
// same for the same price in every town. Each thing they do is a service of its own
// further down, so another one is a few lines and changes none of these.
// ---------------------------------------------------------------------------
import { HEALERS } from './healTalk.js';
import { crewHurt, give, lifeOf, patchCrew } from './life.js';
import { askFor, bagCount, bagSize, shelf, strike } from './barter.js';
import { POWERS, heldBy } from './powers.js'; // these two only used inside functions
import { SETTLEMENTS } from './rpg.js';
import { loadCareer } from './career.js';
import { operating, waitingFor } from './surgery.js';
import { IDS, SKILLS, allLearned, canLearn, freePoints, inPoints, levelFromXp, nextPrice } from './skills.js';

const WHOLE = 60;                // scrap for all of it, from nothing to full
export const FRIEND = 0.75, HELD = 1.4; // of that: for a friend of the town, and under somebody else's banner

export const healerOf = (town) => HEALERS[town] || null;
export const freeHere = (s, town = s.location) => !!s.flags?.[town];
export const freeTowns = (s) => Object.keys(SETTLEMENTS).filter((t) => freeHere(s, t));
export function healPrice(s, town = s.location) {
  const gone = 1 - lifeOf(s).at; if (gone <= 0 || freeHere(s, town)) return 0;
  return Math.max(1, Math.round(gone * WHOLE * (s.vouch?.[town] ? FRIEND : 1) * (heldBy(s, town) ? HELD : 1)));
}
// Whoever rides with you is patched up in the same go, and costs nothing extra
export const ails = (s) => lifeOf(s).at < 1 || crewHurt(s);
export function heal(s, town = s.location) { // -> new state, or null
  const cost = healPrice(s, town); return !ails(s) || !(s.scrap >= cost) ? null : { ...patchCrew(give(s, 1)), scrap: s.scrap - cost };
}

// one of their three things, over the counter: the same shelf and the same price as under BARTER, in one press.
// ctx: what you own besides (barter.js) -> { n, cost, why } and the new state, or null
export const onShelf = (s, id, town = s.location) => { const n = shelf(s, town, healerOf(town).id).goods[id] || 0, cost = askFor(id, town, s); return { n, cost, why: !n ? 'Sold out until your next ride.' : !(s.scrap >= cost) ? `You have ${s.scrap} scrap.` : bagCount(s) >= bagSize(s) ? 'Your bag is full.' : null }; };
export function buyOne(s, id, ctx, town = s.location) { const q = onShelf(s, id, town), r = q.why ? null : strike(s, town, healerOf(town).id, { scrap: q.cost }, { [`good:${id}`]: 1 }, ctx); return r?.ok ? r.rpg : null; }

// ---- what they do for you ------------------------------------------------------------
// asks: what you can ask for on the first page, as answers like everywhere else (scene()
// in HubScreen.jsx). pages: what comes when an answer goes { to: 'page' }. heals puts the
// bar and the price under the text, skills how many points you have.
const patching = {
  asks({ s, town }) {
    if (!ails(s)) return []; const cost = healPrice(s, town), short = s.scrap < cost;
    return [{ label: lifeOf(s).at >= 1 ? 'Patch up my crew.' : !cost ? 'Patch me up.' : short ? `Patch me up. ${cost} scrap, and you have ${s.scrap}.` : `Patch me up. ${cost} scrap.`, heal: true, locked: short }];
  },
  pages: { healed: ({ c }) => ({ text: c.done, heals: true, options: [{ label: 'Thank you.', end: true }] }) },
};
const DONE = { armour: 'That’s it. The next hit won’t hold you up for as long.', gun: 'Good. Now your hands do it without you.', focus: 'There. When it matters, you’ll have a bit more time.' };
const teaching = {
  asks({ s, career }) { const n = freePoints(career, s.xp); return [{ label: canLearn(career, s.xp) ? `Teach me something. I have ${inPoints(n)}.` : 'What can you teach me?', to: 'teach' }]; },
  pages: {
    teach({ s, career, c, talk, back, leave }) { // talk.learned: what it was just now
      const n = freePoints(career, s.xp), all = allLearned(career), said = talk.learned ? DONE[talk.learned] : c.teach;
      return { text: all ? `${talk.learned ? said : 'You know everything I know.'} There’s nothing left that I could teach you.` : said, skills: { n, level: levelFromXp(s.xp), all },
        options: [...IDS.map((id) => { const cost = nextPrice(career, id), lvl = career.skills[id]; return { label: SKILLS[id].name, learn: id, skill: { id, lvl, cost, dear: cost > n }, locked: cost === null || cost > n }; }), back, leave] };
    },
  },
};
const SERVICES = () => [patching, operating, teaching]; // a function, because surgery.js and this one import each other

// what they say next. talk: { at, asked, line, learned }. more: what you can ask them that has nothing to do with healing (HubScreen.jsx)
const said = (id) => POWERS[id].name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
export function healScene(town, c, talk, s, { leave, back, more: wants = [], career = loadCareer() }) {
  const { at, asked, line } = talk, q = { town, c, talk, s, leave, back, career }, page = SERVICES().map((v) => v.pages[String(at).split(':')[0]]).find(Boolean)?.(q); if (page) return page; // 'op:pip' is the page op, about Pip
  const by = heldBy(s, town), more = asked.length ? '' : !ails(s) ? (waitingFor(s).length ? '' : c.fine) : freeHere(s, town) ? c.ours : by ? `${said(by)} take a part of what I earn, so I have to ask for more.` : '';
  const questions = c.ask.filter((_, i) => !asked.includes(i)).map(([label, say]) => ({ label, say, spend: c.ask.findIndex((z) => z[0] === label) }));
  return { text: more ? `${line} ${more}` : line, heals: lifeOf(s).at < 1, options: [...SERVICES().flatMap((v) => v.asks(q)), ...wants, ...questions, leave] };
}
