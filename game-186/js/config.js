// A WITCH ON THE LINE: constants shared by the sim, the view and the tests.
export const VERSION = '1.0.0';
export const SAVE_KEY = 'witch-on-the-line.v1';
export const MAX_SCORE = 555;           // the only prefix a phone in a story may have
export const MAX_ENERGY = 10;

// A Hercules card draws 720 x 348 one-bit pixels on a 4:3 tube, so each pixel is about 1.55 times taller than wide.
export const PIC = { w: 720, h: 176 };  // the picture window: the top half of the 348 lines
export const VIEW = { w: 720, h: 272 }; // the same window in square units, which is what the scenes are drawn in
