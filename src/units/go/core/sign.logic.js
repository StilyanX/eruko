// Hides: the unit's sign, five stones on a board, as outlines on a square of 240: the pieces the shell fills
// in reading order (each with the angle of its longer side, along which it fills), and the small
// drawing of the course's card and rows (parts/sign.dom.js).

/** @type {import('../../../kernel/pages.logic.js').Sign} */
export const SIGN = {
  box: [12, 10, 216, 220],
  pieces: [
    { d: 'M16 120a32 32 0 1 0 64 0a32 32 0 1 0 -64 0Z' },
    { d: 'M88 192a32 32 0 1 0 64 0a32 32 0 1 0 -64 0Z' },
    { d: 'M88 120a32 32 0 1 0 64 0a32 32 0 1 0 -64 0Z' },
    { d: 'M88 48a32 32 0 1 0 64 0a32 32 0 1 0 -64 0Z' },
    { d: 'M160 48a32 32 0 1 0 64 0a32 32 0 1 0 -64 0Z' }
  ],
  grid: 'M48 12V228M120 12V228M192 12V228M12 48H228M12 120H228M12 192H228',
  over: true,
  small: {
    box: [8, 10, 224, 220],
    paths: [
      { d: 'M48 12V228M120 12V228M192 12V228M12 48H228M12 120H228M12 192H228', as: 'grid' },
      { d: 'M86 120a34 34 0 1 0 68 0a34 34 0 1 0 -68 0Z', as: 'black' },
      { d: 'M158 48a34 34 0 1 0 68 0a34 34 0 1 0 -68 0Z', as: 'black' },
      { d: 'M89 48a31 31 0 1 0 62 0a31 31 0 1 0 -62 0Z', as: 'white' },
      { d: 'M17 120a31 31 0 1 0 62 0a31 31 0 1 0 -62 0Z', as: 'white' },
      { d: 'M89 192a31 31 0 1 0 62 0a31 31 0 1 0 -62 0Z', as: 'white' }
    ]
  }
}
