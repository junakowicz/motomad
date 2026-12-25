import { ROAD } from './launchRoad.js';
import { MODEL } from './launchModel.js';

// scenery laid out by hand for these two roads; same shape as wonders.js
const kinds = ['cdDishes', 'cdBones', 'cdHall', 'cdCrawl', 'cdPad', 'cdTrench', 'cdMarsh', 'cdAnchor', 'mcCanal', 'mcHomes', 'mcDome', 'mcBoulevard', 'mcHotel', 'mcBacks', 'mcPlaza'];
export const LAUNCH_ZONES = {
  kinds, whole: kinds,
  fence: {
    cdDishes: ['fence', 'none', 'fence', 'sleepers'], cdBones: ['none', 'rubble', 'tyres', 'none', 'sleepers'], cdHall: ['jersey', 'fence', 'none', 'jersey'], cdCrawl: ['none', 'sleepers', 'none'], cdPad: ['jersey', 'jersey', 'fence'], cdTrench: ['none'], cdMarsh: ['parapet', 'sleepers', 'parapet', 'none'], cdAnchor: ['jersey', 'jersey', 'fence', 'tyres'],
    mcCanal: ['tyres', 'none', 'sheet', 'sleepers'], mcHomes: ['none'], mcDome: ['none'], mcBoulevard: ['none'], mcHotel: ['none'], mcBacks: ['fence', 'none', 'jersey'], mcPlaza: ['none'],
  },
  draw: { ...ROAD, ...MODEL },
};
