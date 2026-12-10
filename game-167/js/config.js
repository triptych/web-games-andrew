// WORLDBREAK: Champions of the Garden — constants shared by the sim, the view and the tests.
// World units are pixels at camera zoom 1; y is up from the floor. The sim counts frames at 60 Hz.

export const VERSION = '1.1.0';
export const SAVE_KEY = 'worldbreak-garden.v1';

export const STEP = 1 / 60;              // one sim frame (s): all frame data counts these
export const MAX_FRAME = 0.1;            // a long frame never runs more than this much game time

export const STAGE_HALF = 760;           // walls at ±STAGE_HALF
export const MAX_GAP = 600;              // the two point fighters stay within one screen of each other
export const VIEW_W = 820;               // world width the camera shows at zoom 1
export const BODY_H = 200;               // standing hurtbox height; the sprite is drawn about 1.18× this
export const ROUND_TIME = 99;            // seconds
export const METER_MAX = 300;            // three bars
export const TAG_CD = 120;               // frames between tags
export const ASSIST_CD = 240;            // frames between assists
export const BUFFER = 10;
export const DMG = 1.3;                  // every hit's damage is multiplied by this (the pace dial for 3-on-3)                 // a button press waits this many frames for the fighter to be free
