// An answer too long for the card is shown in parts (src/parts/mixed-practice.element.js).
import { expect } from './test.mjs'

/**
 * Turn an answer's parts to the last, where its own row stands. Each part shows whole lines only.
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<string[]>} the lines, as they were shown
 */
export async function lastPart(page) {
  const box = page.locator('.q-parts')
  await expect(box).toBeVisible()
  /** @type {string[]} */
  const seen = []
  for (;;) {
    // The parts are cut in the frame after the answer is drawn.
    await page.waitForTimeout(100)
    const { over, lines } = await box.evaluate(b => ({
      over: b.scrollHeight - b.clientHeight,
      lines: [...b.querySelectorAll('.lrn-ss-line')].flatMap(l => (l instanceof HTMLElement && !l.hidden ? [l.innerText] : []))
    }))
    // One line taller than the card alone may scroll.
    if (lines.length > 1) expect(over).toBeLessThanOrEqual(1)
    seen.push(...lines)
    const [at, of] = ((await box.getAttribute('data-part')) ?? '1/1').split('/').map(Number)
    if (at === of) return seen
    await page.locator('.lrn-ss-primary').click()
    await expect(box).toHaveAttribute('data-part', `${Number(at) + 1}/${of}`)
  }
}
