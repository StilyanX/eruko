// Hides: the unit's sign, plus, minus, times and divided by, as outlines on a square of 240: the pieces the shell fills
// in reading order (each with the angle of its longer side, along which it fills), and the small
// drawing of the course's card and rows (parts/sign.dom.js).

/** @type {import('../../../kernel/pages.logic.js').Sign} */
export const SIGN = {
  box: [20, 20, 200, 200],
  pieces: [
    { d: 'M56 24h24v32h32v24H80v32H56V80H24V56h32z' },
    { d: 'M128 56h88v24h-88z' },
    { d: 'M33 145l17-17 25 25 25-25 17 17-25 25 25 25-17 17-25-25-25 25-17-17 25-25z' },
    {
      d: 'M128 158h88v24h-88zM159 138a13 13 0 1 0 26 0a13 13 0 1 0 -26 0ZM159 202a13 13 0 1 0 26 0a13 13 0 1 0 -26 0Z'
    }
  ],
  small: {
    box: [20, 20, 200, 200],
    paths: [
      { d: 'M56 24h24v32h32v24H80v32H56V80H24V56h32z', as: 'body' },
      { d: 'M128 56h88v24h-88z', as: 'body' },
      {
        d: 'M33 145l17-17 25 25 25-25 17 17-25 25 25 25-17 17-25-25-25 25-17-17 25-25z',
        as: 'body'
      },
      {
        d: 'M128 158h88v24h-88zM159 138a13 13 0 1 0 26 0a13 13 0 1 0 -26 0ZM159 202a13 13 0 1 0 26 0a13 13 0 1 0 -26 0Z',
        as: 'body'
      }
    ]
  }
}
