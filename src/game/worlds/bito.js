// the roads of the works below Mothercap, in one place for tracks.js and looks.js.
// Each has files of its own; their scenery is hooked in in wonders.js.
import { DRIP_TRACKS, DRIP_LOOKS, DRIP_MOODS } from './drip.js';
import { SPINE_TRACKS, SPINE_LOOKS, SPINE_MOODS } from './spine.js';
import { PULSE_TRACKS, PULSE_LOOKS, PULSE_MOODS } from './pulse.js';
import { SKIN_TRACKS, SKIN_LOOKS, SKIN_MOODS } from './skin.js';
import { DRAFT_TRACKS, DRAFT_LOOKS, DRAFT_MOODS } from './draft.js';
import { PIPE_TRACKS, PIPE_LOOKS, PIPE_MOODS } from './pipe.js';

export const BITO_TRACKS = [...DRIP_TRACKS, ...SPINE_TRACKS, ...PULSE_TRACKS, ...SKIN_TRACKS, ...DRAFT_TRACKS, ...PIPE_TRACKS];
export const BITO_LOOKS = { ...DRIP_LOOKS, ...SPINE_LOOKS, ...PULSE_LOOKS, ...SKIN_LOOKS, ...DRAFT_LOOKS, ...PIPE_LOOKS };
export const BITO_MOODS = { ...DRIP_MOODS, ...SPINE_MOODS, ...PULSE_MOODS, ...SKIN_MOODS, ...DRAFT_MOODS, ...PIPE_MOODS };
