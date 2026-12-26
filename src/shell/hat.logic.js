// Hides: when Eruko's icon in the browser's tab wears its Christmas hat: from 18 December to
// 1 January, both days in, by the device's own date.

/** @param {Date} date */
export const wearsHat = date => (date.getMonth() === 11 && date.getDate() >= 18) || (date.getMonth() === 0 && date.getDate() === 1)
