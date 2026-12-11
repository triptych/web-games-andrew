// The Trapped Apprentice: tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.0.0';
export const SAVE_KEY = 'trapped-apprentice.v1';

export const NIGHT_EVERY = 2;          // night falls after this many contraptions solved (and after each guardian freed)
export const SCENE_AFF = [0, 3, 6];    // affection a guardian needs before her 1st, 2nd and 3rd night scene
export const GIFT_LOVED = 3;           // affection for a gift she loves
export const GIFT_LIKED = 1;           // and for any other gift
export const TYPE_CPS = 55;            // dialogue typing speed, characters a second
export const MAX_DPR = 3;              // the puzzle board is drawn at up to 3× device pixels: crisp on any phone
