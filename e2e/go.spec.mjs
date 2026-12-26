// Every move a learner makes on Go's pages, and axe on each page state. A record some way into the
// course is put in the browser's key store before the page opens (go-records.mjs). OGS and the
// KataGo relay are faked (go-net.mjs): no test reaches the network, and each also runs with them
// absent.
import { GO_PART } from '../src/units/go/core/entry.logic.js'
import { test, expect } from './test.mjs'
import AxeBuilder from '@axe-core/playwright'
import { ENGINE } from '../src/units/go/core/record.logic.js'
import { NETWORK, stubNet } from './go-net.mjs'
import { RECORDS, ownGames } from './go-records.mjs'

const G = 'explore/go/go'

/** @typedef {import('@playwright/test').Page} Page */
/** @typedef {import('./go-net.mjs').Net} Net */

/**
 * Open the app on a Go record (none for a first visit), with OGS and the relay faked.
 * @param {Page} page
 * @param {unknown} [record]
 * @param {Net} [net]
 */
async function setUp(page, record, net = {}) {
  if (record !== undefined)
    await page.addInitScript(([key, text]) => localStorage.setItem(key, text), /** @type {[string, string]} */ ([
      GO_PART.key,
      JSON.stringify(record) ?? ''
    ]))
  await stubNet(page, net)
}

/**
 * The Go record as the page holds it: read from the app's own store, the module the page loaded.
 * Only once the page shows: a store first read before the record opens would hold nothing.
 * @param {Page} page
 * @returns {Promise<Record<string, any>>}
 */
function stored(page) {
  return page.evaluate(
    async ([key, store]) => (await import(store)).persistedStore(key).get(),
    /** @type {[string, string]} */ ([GO_PART.key, '/eruko/record/store.js'])
  )
}

/**
 * Reload once the record has been written.
 * @param {Page} page
 */
async function reloadKept(page) {
  await page.waitForTimeout(1200)
  await page.reload()
}

/**
 * The visible button of `name`.
 * @param {Page | import('@playwright/test').Locator} scope
 * @param {string | RegExp} name
 */
const button = (scope, name) => scope.getByRole('button', { name }).locator('visible=true').first()

/**
 * Click a point of the board drawn in `scope`, as a pointer does: the drawing keeps one point
 * and a half on the left and half a point above the top row (board.dom.js).
 * @param {Page | import('@playwright/test').Locator} scope
 * @param {number[]} view the diagram's cut: x and y of its bottom left point, its width and height
 * @param {string} at
 */
async function clickPoint(scope, view, at) {
  const [ox = 0, oy = 0, w = 0, h = 0] = view
  const x = 'ABCDEFGHJKLMNOPQRST'.indexOf(at[0] ?? '')
  const y = Number(at.slice(1)) - 1
  const svg = scope.locator('figure.go-board svg').first()
  const box = await svg.boundingBox()
  if (!box) throw new Error('The board is drawn')
  await svg.click({
    position: {
      x: ((x - ox + 1.5) / (w + 2)) * box.width,
      y: ((h - (y - oy) - 0.5) / (h + 1.5)) * box.height
    }
  })
}

/** @param {Page} page */
async function noViolation(page) {
  // A wide board says it scrolls once its width is known, a moment after it is drawn.
  await expect
    .poll(() => page.locator('.lrn-figure-scroll:not([tabindex])').evaluateAll(all => all.filter(b => b.scrollWidth > b.clientWidth + 1).length))
    .toBe(0)
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(v => `${v.id}: ${v.nodes.length}`)).toEqual([])
}

test('Start lists what the learner needs, and leads to the unit', async ({ page }) => {
  await setUp(page)
  await page.goto(`${G}/start`)
  await expect(page.locator('h1')).toHaveText('Start')
  await expect(page.getByRole('heading', { name: 'What you need' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Set-up' })).toBeVisible()
  await expect(page.locator('#go-needs')).toContainText(ENGINE.network)
  await expect(page.locator('#go-needs ol > li')).toHaveCount(5)
  await expect(page.locator('#go-needs')).not.toContainText('visits')
  await noViolation(page)
  await page.locator('.bar-back').click()
  await expect(page.locator('h1')).toHaveText('Go course')
})

test('set-up: the user name is refused, checked with the server, then stored and kept', async ({ page }) => {
  await setUp(page)
  await page.goto(`${G}/start`)
  await button(page, 'Store').click()
  await expect(page.locator('#go-server-why')).toHaveText('Type your user name on OGS.')
  await expect(page.locator('#go-user')).toHaveAttribute('aria-describedby', 'go-server-why')
  await noViolation(page)
  await page.locator('#go-user').fill('nobody')
  await page.locator('#go-user').press('Enter')
  await expect(page.locator('#go-server-why')).toContainText('The server knows no player of that name.')
  // the name is found in any capitals, and kept as the server writes it
  await page.locator('#go-user').fill('LEARNER')
  await page.locator('#go-user').press('Enter')
  await expect(page.locator('#go-setup')).toContainText('Server: OGS, user name learner.')
  await reloadKept(page)
  await expect(page.locator('#go-setup')).toContainText('Server: OGS, user name learner.')
  const r = await stored(page)
  expect(r.server.id).toBe(1234)
  expect(r.position.read.rating).toBe(900)
})

test('set-up with the server absent says so, and stores nothing', async ({ page }) => {
  await setUp(page, undefined, { server: 'down' })
  await page.goto(`${G}/start`)
  await page.locator('#go-user').fill('learner')
  await page.locator('#go-user').press('Enter')
  await expect(page.locator('#go-server-why')).toHaveText(
    'The server did not answer. Check your connection, then press again.'
  )
  expect((await stored(page)).server ?? null).toBe(null)
})

test('set-up: the network file is chosen, refused when wrong, then checked through the relay', async ({ page }) => {
  await setUp(page, undefined, { relay: 'ok' })
  await page.goto(`${G}/start`)
  // With no file chosen, the one press is choosing it: the check comes once there is a file.
  await expect(page.getByRole('button', { name: 'Check the engine' })).toHaveCount(0)
  const choose = async (/** @type {string} */ name) => {
    const chooser = page.waitForEvent('filechooser')
    await button(page, /Choose (the network|another) file/).click()
    await (await chooser).setFiles({ name, mimeType: 'application/gzip', buffer: NETWORK.bytes })
  }
  await choose('another.bin.gz')
  await expect(page.locator('#go-setup')).toContainText('The network file: another.bin.gz')
  await expect(button(page, 'Choose another file')).toBeVisible()
  await button(page, 'Check the engine').click()
  await expect(page.locator('#go-engine-why')).toContainText(`Go runs on the network ${ENGINE.network}`)
  await choose(NETWORK.name)
  await button(page, 'Check the engine').click()
  await expect(page.locator('#go-setup')).toContainText('The engine answers.')
  await expect(page.locator('#go-setup')).not.toContainText('Visits')
  await expect(page.locator('#go-setup')).toContainText('Engine: KataGo, AGA rules, komi 7.5')
  expect((await stored(page)).engine.network).toBe(ENGINE.network)
})

test('set-up with the relay absent says how to start it', async ({ page }) => {
  await setUp(page, undefined, { relay: 'down' })
  await page.goto(`${G}/start`)
  const chooser = page.waitForEvent('filechooser')
  await button(page, 'Choose the network file').click()
  await (await chooser).setFiles({ name: NETWORK.name, mimeType: 'application/gzip', buffer: NETWORK.bytes })
  await button(page, 'Check the engine').click()
  await expect(page.locator('#go-engine-why')).toContainText('The engine did not answer. Start it as step 4')
  await noViolation(page)
})

test('set up again, for a changed computer or account: kept, then cleared', async ({ page }) => {
  const first = { date: '2026-09-01', rating: 900, deviation: 60, games: 45 }
  await setUp(page, { ...RECORDS.reviewing(), first })
  await page.goto(`${G}/start`)
  await expect(page.locator('#go-setup')).toContainText('Server: OGS, user name learner.')
  await expect(page.locator('#go-setup')).toContainText('Changed computer or OGS account? Set up again.')
  await expect(page.locator('#go-setup')).not.toContainText('forced change')
  await button(page, 'Set up again').click()
  await expect(page.locator('#go-setup')).toContainText('This clears the engine and your OGS user name.')
  await expect(page.locator('#go-setup')).not.toContainText('first line')
  await noViolation(page)
  await button(page, 'Keep the set-up').click()
  await expect(button(page, 'Set up again')).toBeVisible()
  await button(page, 'Set up again').click()
  await button(page, 'Clear and set up again').click()
  await expect(page.locator('#go-user')).toBeVisible()
  await expect(button(page, 'Choose the network file')).toBeVisible()
  const r = await stored(page)
  expect(r.engine).toBe(null)
  expect(r.server).toBe(null)
  expect(r.games.length).toBe(2)
  expect(r.position.was).toBe(1234)
  expect(r.first).toEqual(first)
})

test('the work list says where the engine pass stands, and when the relay is absent', async ({ page }) => {
  await setUp(page, RECORDS.reviewing(), { relay: 'down' })
  await page.goto(`${G}/work`)
  await expect(page.locator('main')).toContainText(
    'Game review is waiting for the engine. Start it from the Start page.'
  )
  await noViolation(page)
  await page.getByRole('link', { name: 'Start page' }).first().click()
  await expect(page.locator('h1')).toHaveText('Start')
})

test('the engine pass reads each position through the relay, and the game is done', async ({ page }) => {
  await setUp(page, RECORDS.reviewing(), { relay: 'ok' })
  await page.goto(`${G}/work`)
  // Polled: the reading line can be absent before the pass starts, so its absence alone is no end.
  const game = async () =>
    (await stored(page))?.games?.find((/** @type {{ id: number }} */ g) => g.id === 502)
  await expect.poll(async () => (await game())?.reviewed, { timeout: 15000 }).toBe(true)
  expect((await game())?.pass.length).toBe(11)
  await expect(page.locator('main')).not.toContainText('The engine is reading your game')
})

test('a new learner starts the rules at once; the course page says games are not here, and names no set-up', async ({ page }) => {
  await setUp(page)
  await page.goto(G)
  await expect(page.locator('.st-note')).toHaveText(['Not yet checked by anyone outside Eruko.', 'Playing games is not here yet.'])
  await expect(page.locator('.st-act .btn')).toHaveAttribute('href', /\/work$/)
  await page.goto(`${G}?view=all`)
  await expect(page.locator('.lessons a[href$="/start"]')).toHaveCount(0)
})

test('half set up, the first game asks for the rest and can be skipped', async ({ page }) => {
  await setUp(page, { engine: RECORDS.reviewing().engine })
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await expect(work).toContainText(
    'Set up Go on the Start page first: choose the network file, check the engine, and type your OGS user name.'
  )
  await expect(work.getByRole('link', { name: 'Start page' })).toHaveAttribute('href', /\/start$/)
  await button(work, 'Skip the game today').click()
  await expect(work).toContainText('How many points lie next to A1?')
  await page.goto(G)
  await expect(page.locator('.st-note')).toHaveCount(0)
})

test('a rules item first met: typed with the keyboard, refused in the wrong form, then right, then Next', async ({
  page
}) => {
  await setUp(page)
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  // nothing set up: no game and no set-up is asked for
  await expect(work).toContainText('How many points lie next to A1?')
  await expect(work).not.toContainText('R1.1')
  await expect(work).toContainText('Try it first. A wrong answer is expected.')
  await noViolation(page)
  await page.locator('#go-rule').fill('many')
  await page.keyboard.press('Enter')
  await expect(page.locator('#go-why')).toHaveText('Type a number, in digits.')
  await page.locator('#go-rule').fill('2')
  await page.keyboard.press('Enter')
  await expect(work.locator('.q-got')).toHaveText('2')
  await expect(work).toContainText('Right.')
  await expect(page.locator('p[role=status].sr-only')).toHaveText('Right.')
  await noViolation(page)
  // Enter presses the step's Next
  await page.keyboard.press('Enter')
  await expect(work).toContainText('No stone is on the board. Can Black now play at C3?')
  await expect(work).not.toContainText('Try it first.')
  // Check waits for the answer, so focus goes to the field, not to Check
  await expect(page.locator('#go-rule')).toBeFocused()
  await expect(button(work, 'Check')).toHaveAttribute('aria-disabled', 'true')
  await expect(work).toContainText('Fill in every field.')
  // what is typed is kept in the record over a reload, until it is answered
  await page.locator('#go-rule').fill('yes')
  await reloadKept(page)
  await expect(page.locator('#go-rule')).toHaveValue('yes')
  await page.locator('#go-rule').press('Enter')
  await expect(work).toContainText('Right.')
  expect((await stored(page)).position.draft).toBeUndefined()
})

test('a rules item answered by points: each click adds a point or takes it out, and typing still works', async ({
  page
}) => {
  await setUp(page, RECORDS.pointsItem())
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await expect(work).toContainText('If Black now plays at C3, which stones does that move remove?')
  await clickPoint(work, [0, 0, 5, 5], 'B3')
  await clickPoint(work, [0, 0, 5, 5], 'D3')
  await expect(page.locator('#go-rule')).toHaveValue('B3 D3')
  await expect(work.locator('.go-chosen')).toHaveCount(2)
  await clickPoint(work, [0, 0, 5, 5], 'B3')
  await expect(page.locator('#go-rule')).toHaveValue('D3')
  await page.locator('#go-rule').fill('d3 b3')
  await page.locator('#go-rule').press('Enter')
  await expect(work).toContainText('Right.')
})

test('a rules item due: I do not know shows the answer and when it comes back, and a reload keeps it open', async ({ page }) => {
  await setUp(page, RECORDS.firstRules())
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  // the item comes back on another case its rule decides
  await expect(work).toContainText('How many points lie next to C1?')
  await button(work, 'I do not know').click()
  await expect(work.locator('.q-answer')).toHaveText('3')
  await expect(work).toContainText('Again today until right, then tomorrow.')
  await reloadKept(page)
  await expect(work.locator('.q-answer')).toHaveText('3')
  await expect(work).toContainText('Again today until right, then tomorrow.')
  await button(work, /^Next$/).click()
  await expect(work).toContainText('No stone is on the board. Can Black now play at C3?')
})

test('a worked example is read, then its kind asks a problem', async ({ page }) => {
  await setUp(page, RECORDS.firstExample())
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  // Nothing of the new kind shows before "I already know this" or the worked example is chosen.
  await expect(work).toContainText('A new kind: capture a stone in atari.')
  await expect(work).not.toContainText('Read the first problem of each kind')
  await expect(button(work, 'I already know this')).toBeVisible()
  await noViolation(page)
  await button(work, 'Show the worked example').click()
  await expect(work).toContainText('Read the first problem of each kind with its solution.')
  await expect(work).toContainText('Kind: capture a stone in atari.')
  await expect(work).toContainText("Seki: neither side can capture the other side's group")
  await noViolation(page)
  await button(work, /^Next$/).click()
  await expect(page.locator('#go-move')).toBeVisible()
  await expect(work).toContainText('Black plays first.')
})

test('a later kind\'s worked example names its term', async ({ page }) => {
  await setUp(page, RECORDS.laterExample())
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await button(work, 'Show the worked example').click()
  await expect(work).toContainText('Cut: a move on the point where two groups')
  await expect(work).not.toContainText('Read the first problem of each kind')
})

test('a problem: each refusal, then a right answer and its solution', async ({ page }) => {
  await setUp(page, RECORDS.firstProblem())
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await expect(work).toContainText('Black plays first. What happens to the white group that includes R1?')
  await expect(work).not.toContainText('1.2 ·')
  // a click on an empty point fills the move; a click on a stone does nothing
  await clickPoint(work, [14, 0, 5, 3], 'Q1')
  await expect(page.locator('#go-move')).toHaveValue('Q1')
  await expect(work.locator('.go-chosen')).toHaveCount(1)
  await clickPoint(work, [14, 0, 5, 3], 'R1')
  await expect(page.locator('#go-move')).toHaveValue('Q1')
  // Check waits for both fields, and says so
  await expect(work).toContainText('Fill in every field.')
  await page.locator('#go-result').fill('dies')
  await page.locator('#go-move').fill('I4')
  await page.locator('#go-move').press('Enter')
  await expect(page.locator('#go-why')).toContainText('There is no column I.')
  await expect(page.locator('#go-move')).toHaveAttribute('aria-describedby', 'go-q go-why')
  await page.locator('#go-move').fill('A1')
  await page.locator('#go-move').press('Enter')
  await expect(page.locator('#go-why')).toHaveText('That point is not on this diagram.')
  await page.locator('#go-move').fill('R1')
  await page.locator('#go-move').press('Enter')
  await expect(page.locator('#go-why')).toHaveText('A stone stands on that point.')
  await page.locator('#go-move').fill('q1')
  await page.locator('#go-result').fill('alive')
  await page.locator('#go-result').press('Enter')
  await expect(page.locator('#go-why')).toHaveText('Type the result as one word: lives, dies, ko, or seki.')
  await noViolation(page)
  await page.locator('#go-result').fill('Dies')
  await page.locator('#go-result').press('Enter')
  await expect(work.locator('.q-got')).toHaveText('Q1, dies')
  await expect(work).toContainText('Right.')
  await expect(work).toContainText('1. Black Q1. Captures.')
  await noViolation(page)
  // a right answer retires the kind: the next kind's worked example follows
  await button(work, /^Next$/).click()
  await button(work, 'Show the worked example').click()
  await expect(work).toContainText('White plays first.')
  await expect(work).toContainText('Kind: save a stone in atari.')
})

test('a problem answered wrong says what was written and the answer over its board, and shows the solution on the next part', async ({ page }) => {
  await setUp(page, RECORDS.firstProblem())
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await page.locator('#go-move').fill('Q2')
  await page.locator('#go-result').fill('lives')
  await button(work, 'Check').click()
  await expect(work.locator('.q-own')).toHaveText('Q2, lives')
  await expect(work).toContainText('Wrong.')
  await expect(work.locator('.q-answer')).toHaveText('Q1, dies')
  await expect(work).toContainText('Back tomorrow.')
  await expect(work.locator('.go-board')).toHaveCount(1)
  await expect(work).not.toContainText('1. Black Q1.')
  await noViolation(page)
  await button(work, /^Next$/).click()
  await expect(work).toContainText('1. Black Q1. Captures.')
  await expect(work).not.toContainText('Wrong.')
  await expect(status(page)).toHaveText('1. Black Q1. Captures.')
  await noViolation(page)
  await button(work, 'Back').click()
  await expect(work).toContainText('Wrong.')
  await button(work, /^Next$/).click()
  await button(work, /^Next$/).click()
  await expect(work).not.toContainText('1. Black Q1. Captures.')
})

test('a section done a week ago ends on its test row, which opens it; a miss links where its kind is taught', async ({ page }) => {
  await setUp(page, RECORDS.sectionTest())
  await page.goto(`${G}?view=all`)
  // All lessons keeps each part closed but the one in hand: the row's own part is opened first
  await expect(page.locator('.lessons details').first()).toBeAttached()
  await page.locator('.lessons details').filter({ has: page.locator('a', { hasText: 'Section test' }) }).evaluate(d => d.setAttribute('open', ''))
  const row = page.locator('.lessons a', { hasText: 'Section test' })
  await expect(row).toBeVisible()
  await row.click()
  const work = page.locator('#go-work')
  await expect(work).toContainText('Section test.')
  await button(work, 'I do not know').click()
  await button(work, 'Next').click()
  await expect(work).toContainText('Where it is taught:')
  await expect(work.locator('p', { hasText: 'Where it is taught:' }).getByRole('link')).toHaveAttribute('href', /work\?kind=\d+/)
  await noViolation(page)
})

test('a review position: refused moves, the engine\'s best, and the line with the points lost', async ({ page }) => {
  await setUp(page, RECORDS.reviewing(), { relay: 'hang' })
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await expect(work).toContainText('move 5 · Black plays. Click or type your move.')
  // the board for a screen reader: what is in view and the counts first, always shown; behind it,
  // closed, the last move and then the stones row by row
  const caption = work.locator('figcaption').first()
  await expect(caption.locator('summary')).toHaveText('Whole board. Black 2 stones, White 2 stones. Black plays.')
  await expect(caption.locator('details')).not.toHaveAttribute('open', '')
  await expect(caption.locator('li')).toHaveText([
    'Last move: White D16.',
    'Row 16: Black Q16. White D16.',
    'Row 4: Black Q4. White D4.'
  ])
  await expect(work.locator('.go-last')).toHaveCount(1)
  await expect(work.locator('.go-star')).toHaveCount(9)
  await noViolation(page)
  await clickPoint(work, [0, 0, 19, 19], 'Q16')
  await expect(page.locator('#go-review')).toHaveValue('')
  await clickPoint(work, [0, 0, 19, 19], 'R14')
  await expect(page.locator('#go-review')).toHaveValue('R14')
  await page.locator('#go-review').fill('Q16')
  await page.locator('#go-review').press('Enter')
  await expect(page.locator('#go-why')).toHaveText('A stone stands on that point.')
  await page.locator('#go-review').fill('r14')
  await page.locator('#go-review').press('Enter')
  await expect(work).toContainText('Your move R14: 0.0 points lost.')
  await expect(work).toContainText('Game move R10: 4.3 points lost.')
  await expect(work).toContainText('2. White passes.')
  await noViolation(page)
  await button(work, /^Next$/).click()
  await expect(work).toContainText('move 9 · Black plays.')
  // a review position is skipped, never counted wrong: the problems' "I do not know" is not here
  await expect(work.getByRole('button', { name: 'I do not know' })).toHaveCount(0)
  await button(work, 'Skip this position').click()
  await expect(work).toContainText('You skipped this position.')
})

test("a review position's engine line is paged by the buttons and by the arrow keys", async ({
  page
}) => {
  await setUp(page, RECORDS.reviewing(), { relay: 'hang' })
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await page.locator('#go-review').fill('r14')
  await page.locator('#go-review').press('Enter')
  // the engine's line is five pages: the position, then a board after each move
  const line = work.locator('go-line-pages')
  const now = line.locator('[aria-live=polite]')
  await expect(now).toHaveText('Before the line. Black plays first.')
  await expect(line.locator('.go-num')).toHaveCount(0)
  await expect(button(line, 'Back')).toHaveCount(0)
  await button(line, 'Next move').click()
  await expect(now).toHaveText('1 of 4: Black R14.')
  await expect(line.locator('.go-num')).toHaveText(['1'])
  await expect(line.locator('.go-last')).toHaveCount(1)
  await expect(line.locator('li[aria-current=step]')).toHaveText('1. Black R14.')
  // the arrow keys turn the page while the board box has focus
  await line.getByRole('region', { name: /Left and right arrow keys/ }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(now).toHaveText('2 of 4: White passes.')
  await expect(line.locator('.go-num')).toHaveText(['1'])
  await page.keyboard.press('ArrowRight')
  await expect(now).toHaveText('3 of 4: Black C14.')
  await page.keyboard.press('ArrowLeft')
  await expect(now).toHaveText('2 of 4: White passes.')
  await button(line, 'Last move').click()
  await expect(now).toHaveText('4 of 4: White C15.')
  await expect(line.locator('.go-num')).toHaveText(['1', '3', '4'])
  await expect(button(line, 'Next move')).toHaveCount(0)
  await button(line, 'Back').click()
  await expect(now).toHaveText('3 of 4: Black C14.')
})

test('a review move the engine reads: the line at once, then its loss from the relay\'s answer', async ({ page }) => {
  await setUp(page, RECORDS.reviewing(), { relay: 'ok' })
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await page.locator('#go-review').fill('K10')
  await page.locator('#go-review').press('Enter')
  await expect(work).toContainText('Game move R10: 4.3 points lost.')
  await expect(work).toContainText('Your move K10: 0.0 points lost.')
})

test('a review move with the engine slow: the line shows at once, and the loss is said to follow', async ({ page }) => {
  await setUp(page, RECORDS.reviewing(), { relay: 'hang' })
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await page.locator('#go-review').fill('K10')
  await page.locator('#go-review').press('Enter')
  await expect(work).toContainText('Game move R10: 4.3 points lost.')
  await expect(work).toContainText('2. White passes.')
  await expect(work).toContainText('Your move K10: the engine is reading it.')
  await noViolation(page)
  await button(work, /^Next$/).click()
  await expect(work).toContainText('move 9 · Black plays.')
})

test('a review move with the relay absent: the line shows, and the loss is said to be unknown', async ({ page }) => {
  await setUp(page, RECORDS.reviewing(), { relay: 'down' })
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await page.locator('#go-review').fill('K10')
  await page.locator('#go-review').press('Enter')
  await expect(work).toContainText('Game move R10: 4.3 points lost.')
  await expect(work).toContainText("Your move K10: the engine did not answer, so the move's loss is not known.")
  await noViolation(page)
})

test('the rated game: its settings with the rank range, a challenge posted, and the list going on', async ({
  page
}) => {
  await setUp(page, RECORDS.ratedGame())
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await expect(work).toContainText('Play one rated game on OGS when you have an hour free.')
  // after the first rated game the settings fold behind the rank range
  await expect(work).toContainText('Same settings as last time, with the rank range: 27 kyu to 10 kyu.')
  await expect(work.getByText('automatic komi')).toBeHidden()
  await work.getByText('All the settings').click()
  await expect(work.getByText('automatic komi')).toBeVisible()
  await noViolation(page)
  await button(work, 'Challenge posted').click()
  await expect(work).toContainText('You posted a challenge on OGS.')
  await expect(work).not.toContainText('Play one rated game')
  await noViolation(page)
  await button(work, 'Game ended').click()
  await expect(work).not.toContainText('You posted a challenge')
  const r = await stored(page)
  expect(r.games.map((/** @type {{ id: number }} */ g) => g.id)).toContain(777)
})

test('the rated game: Game ended with no new game says so; Skip the game today skips it', async ({ page }) => {
  await setUp(page, RECORDS.ratedGame(), { games: 'none' })
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await button(work, 'Game ended').click()
  await expect(page.locator('#go-why')).toContainText('Eruko has read every game of yours that has ended since set-up')
  await expect(work).not.toContainText('end time')
  await button(work, 'Skip the game today').click()
  await expect(work).not.toContainText('Play one rated game')
})

test('the first rated game with the server absent: the terms explained, and the server read again', async ({
  page
}) => {
  await setUp(page, RECORDS.firstRated(), { server: 'down' })
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await expect(work).toContainText('with these settings:')
  await expect(work).toContainText('(the game counts for the rating)')
  await expect(work).toContainText('rank range: Eruko could not read your rating, because the server did not answer')
  await noViolation(page)
  await page.unrouteAll()
  await stubNet(page, {})
  await button(work, 'Read the server again').click()
  await expect(work).toContainText('rank range: 27 kyu to 10 kyu')
})

test('the practice game: its number refused, read, then its count', async ({ page }) => {
  await setUp(page, RECORDS.practice())
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await expect(work).toContainText('Challenge the bot 15k-kgs-humanlike-kata by name')
  await button(work, 'Game ended').click()
  await expect(page.locator('#go-why')).toContainText('Type the game number')
  await noViolation(page)
  await page.locator('#go-number').fill('https://online-go.com/game/778')
  // the number typed is kept over a reload, and Enter in its field presses Game ended
  await reloadKept(page)
  await expect(page.locator('#go-number')).toHaveValue('https://online-go.com/game/778')
  await page.locator('#go-number').press('Enter')
  await expect(work).toContainText('Game 778 · you played Black.')
  await page.locator('#go-count').fill('ten')
  await page.locator('#go-count').press('Enter')
  await expect(page.locator('#go-why')).toHaveText('Type your count as a whole number.')
  await noViolation(page)
  // the final board is drawn on the count screen
  await expect(work.locator('figure.go-board')).toBeVisible()
  await expect(work).toContainText('Your first count opens rated games, right or wrong.')
  await page.locator('#go-count').fill('9')
  await page.locator('#go-count').press('Enter')
  await expect(work).toContainText('Wrong.')
  await expect(work).toContainText('You wrote9')
  await expect(work.locator('.q-answer')).toHaveCount(0)
  // the first count, right or wrong, is the one the start gate needs
  expect((await stored(page)).start).toMatchObject({ equal: '' })
  expect((await stored(page)).start.counted).not.toBe('')
  await noViolation(page)
  // a wrong count is counted again on the same game, with no new game played
  await button(work, 'Count again').click()
  await expect(page.locator('#go-count')).toBeVisible()
  await expect(work).not.toContainText('Your first count opens rated games')
  await page.locator('#go-count').fill('3')
  await page.locator('#go-count').press('Enter')
  await expect(work).toContainText('Right.')
  await expect(work.locator('.q-got')).toHaveText('3')
  expect((await stored(page)).start.equal).not.toBe('')
  await button(work, /^Next$/).click()
  await expect(work).not.toContainText('Your count')
})

test("a wrong count may show Eruko's count instead of counting again", async ({ page }) => {
  await setUp(page, RECORDS.count())
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await page.locator('#go-count').fill('1')
  await page.locator('#go-count').press('Enter')
  await button(work, "Show Eruko's count").click()
  await expect(work.locator('.q-answer')).toHaveText('5')
  await expect(work).toContainText(/That is \d+ of your stones on the board and \d+ empty points/)
  expect((await stored(page)).start.counted).not.toBe('')
  expect((await stored(page)).start.equal).toBe('')
})

test('a reading says one plain line, its numbers behind Details, and closes with Next', async ({ page }) => {
  await setUp(page, RECORDS.reading())
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await expect(work).toContainText('Eruko keeps this reading and compares the next one with it.')
  await expect(work.getByText('Rating 912.')).toBeHidden()
  await noViolation(page)
  await work.getByText('Details').click()
  await expect(work.getByText('Rating 912.')).toBeVisible()
  await button(work, /^Next$/).click()
  await expect(work).not.toContainText('Rating 912.')
})

test('once the first line is set, the end level lines follow the reading line, outside Details', async ({ page }) => {
  await setUp(page, RECORDS.endLevel())
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await expect(work.getByText(/^End level: passed on \d+ [A-Z][a-z]+\.$/)).toBeVisible()
  await expect(work.getByText('Mean of the last 24 readings 2510.')).toBeVisible()
  await expect(work.getByText('Mean of the 24 before 2496.')).toBeVisible()
  await expect(work.getByText('Server rank of the lower mean 36 (7 dan).')).toBeVisible()
  await expect(work).not.toContainText('readings are not settled')
  await noViolation(page)
})

test('a note on a game that is no rated game closes with Next', async ({ page }) => {
  await setUp(page, RECORDS.note())
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await expect(work).toContainText('That game is not ranked.')
  await button(work, /^Next$/).click()
  await expect(work).not.toContainText('That game is not ranked.')
})

test('a posted challenge stays under the next item, and is withdrawn', async ({ page }) => {
  await setUp(page, RECORDS.posted())
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await expect(work).toContainText('You posted a challenge on OGS.')
  await expect(work.locator('.lrn-ss')).toHaveCount(2)
  await noViolation(page)
  await button(work, 'Challenge withdrawn').click()
  await expect(work).not.toContainText('You posted a challenge')
})

test('a reading that marks a drop holds no new kind: the next kind opens', async ({ page }) => {
  await setUp(page, RECORDS.dropped())
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await expect(work).not.toContainText('Nothing left.')
  await button(work, 'Show the worked example').click()
  await expect(work).toContainText('Read the first problem of each kind with its solution.')
})

test('nothing left says why, and leads to the unit', async ({ page }) => {
  await setUp(page, RECORDS.nothing())
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await expect(work).toContainText('Nothing left.')
  await expect(work).toContainText('The next item comes back on')
  await expect(work).toContainText('Playing games is not here yet.')
  await noViolation(page)
  // the way to the unit page stands once, at the page's foot
  await expect(page.getByRole('link', { name: 'Go to Go course' })).toHaveCount(1)
})

test('the breadcrumb and the links back never read "Go › Go" or "Go to Go"', async ({ page }) => {
  await setUp(page, RECORDS.midCourse())
  await page.goto(`${G}/start`)
  await expect(page.getByRole('link', { name: 'Go to Go', exact: true })).toHaveCount(0)
  await expect(page.locator('body')).not.toContainText(/Go\s*›\s*Go(?! course)/)
})

test('a part read again turns through its answered items', async ({ page }) => {
  await setUp(page, RECORDS.midCourse())
  await page.goto(`${G}/work?part=1`)
  await expect(page.locator('h1')).toHaveText('Read again: The board and turns')
  const again = page.locator('#go-again')
  await expect(again).toContainText('Item 1 of 5')
  await expect(again).toContainText('How many points lie next to A1?')
  await noViolation(page)
  await button(again, /^Next$/).click()
  await expect(again).toContainText('Item 2 of 5')
  // the new item is read from its count
  await expect(again.getByText('Item 2 of 5')).toBeFocused()
  await button(again, 'Back').click()
  await expect(again).toContainText('Item 1 of 5')
  await page.getByRole('link', { name: 'Go to Go course' }).click()
  await expect(page.locator('h1')).toHaveText('Go course')
})

test('a kind read again shows its solved problem, then those tried; one not begun shows its worked example and a way to begin it', async ({
  page
}) => {
  await setUp(page, RECORDS.midCourse())
  await page.goto(`${G}/work?kind=1`)
  const again = page.locator('#go-again')
  await expect(again).toContainText('Problem 1 of')
  await expect(again).toContainText('First move: K9.')
  await noViolation(page)
  // fight 12 builds on fight 4, not yet begun, and opens all the same
  await page.goto(`${G}/work?kind=22`)
  await expect(page.locator('h1')).toHaveText('Fight 12')
  await expect(page.locator('#go-again')).toContainText('First move')
  await expect(page.locator('#go-again').getByRole('link', { name: 'Begin this kind' })).toBeVisible()
  await noViolation(page)
})

test('a rules part opens from its row before the parts ahead of it, and keeps their place', async ({ page }) => {
  await setUp(page, RECORDS.firstRules())
  await page.goto(`${G}/work?part=5`)
  const work = page.locator('#go-work')
  await expect(page.locator('h1')).toHaveText('Counting by area, step 1 of 5')
  const kept = Object.keys((await stored(page)).recall)
  await button(work, 'I do not know').click()
  await expect.poll(async () => Object.keys((await stored(page)).recall).filter(id => !kept.includes(id))).toEqual(['R5.1'])
  await page.goto(`${G}/work`)
  await expect(page.locator('h1')).toHaveText('Counting by area, step 1 of 5')
})

test('a kind is begun from its row, ahead of the course order', async ({ page }) => {
  await setUp(page, RECORDS.firstExample())
  await page.goto(`${G}?view=all`)
  // All lessons keeps each part closed but the one in hand: the row's own part is opened first
  await expect(page.locator('.lessons details').first()).toBeAttached()
  await page.locator('.lessons details', { hasText: 'Save a stone in atari' }).first().evaluate(d => d.setAttribute('open', ''))
  await page.locator('.lessons a', { hasText: 'Save a stone in atari' }).click()
  await expect(page.locator('h1')).toHaveText('Save a stone in atari')
  const again = page.locator('#go-again')
  await expect(again).toContainText('First move')
  // no kind begun yet: the four results are explained under this first worked example
  await expect(again).toContainText("Seki: neither side can capture the other side's group")
  await noViolation(page)
  // a plain link to the work list, which begins the kind as it is followed
  await again.getByRole('link', { name: 'Begin this kind' }).click()
  await expect(page.locator('h1')).toHaveText('Save a stone in atari')
  await expect(page.locator('#go-move')).toBeVisible()
  const r = await stored(page)
  expect(r.course.find((/** @type {{ kind?: number }} */ c) => c.kind === 2).opened).not.toBe('')
  expect(r.course.find((/** @type {{ kind?: number }} */ c) => c.kind === 1).opened).toBe('')
})

test('a position from the learner\'s own game is posed on its own thread, and becomes a problem', async ({
  page
}) => {
  await setUp(page, ownGames())
  await page.goto(`${G}/work`)
  // the store is read once the page has opened the record, so the read takes no empty copy first
  await expect(page.locator('#go-work')).toBeVisible()
  await expect
    .poll(async () => (await stored(page)).own?.problems?.length ?? 0, { timeout: 20000 })
    .toBe(1)
  const r = await stored(page)
  expect(r.own.seen).toEqual(['900@0'])
  expect(r.own.problems[0].answers).toEqual(['K9'])
})

/** Each page on a first visit and some way into the course, with axe on each. */
const PAGES = /** @type {[string, keyof typeof RECORDS | null][]} */ ([
  ['start', null],
  ['work', null],
  ['work?part=1', null],
  ['start', 'reviewing'],
  ['work', 'midCourse'],
  ['work', 'reviewShown'],
  ['work', 'count'],
  ['work', 'nothing']
])

for (const [slug, name] of PAGES)
  test(`${slug}${name ? ` (${name})` : ''} has no accessibility violation axe finds`, async ({ page }) => {
    await setUp(page, name ? RECORDS[name]() : undefined)
    await page.goto(`${G}/${slug}`)
    await expect(page.locator('main.study')).toBeVisible()
    await noViolation(page)
  })

test("the course's one main button opens the work list first", async ({ page }) => {
  await page.goto(G)
  await expect(page.locator('.st-act .btn')).toHaveAttribute('href', /\/work$/)
})

test('a solution line is paged, and under forced colours a black stone and a white stone stay apart', async ({
  page
}) => {
  await setUp(page, RECORDS.firstProblem())
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await page.locator('#go-move').fill('q1')
  await page.locator('#go-result').fill('Dies')
  await page.locator('#go-result').press('Enter')
  const line = work.locator('go-line-pages')
  const now = line.locator('[aria-live=polite]')
  await expect(now).toHaveText('Before the line. Black plays first.')
  await expect(line.locator('.go-white')).toHaveCount(2)
  await expect(line.locator('ol li')).toHaveText(['1. Black Q1. Captures.'])
  await button(line, 'Next move').click()
  await expect(now).toHaveText('1 of 1: Black Q1. White R1, S1 are captured.')
  await expect(line.locator('.go-white')).toHaveCount(0)
  await expect(line.locator('.go-num')).toHaveText(['1'])
  await expect(line.locator('figcaption li').first()).toHaveText('Last move: Black Q1.')
  await noViolation(page)
  await page.emulateMedia({ forcedColors: 'active' })
  await button(line, 'Back').click()
  await expect(now).toHaveText('Before the line. Black plays first.')
  const fill = (/** @type {string} */ shape) =>
    line
      .locator(shape)
      .first()
      .evaluate(el => getComputedStyle(el).fill)
  // the board keeps its own colours under forced colours: a solid dark disc and an open light one
  expect(await fill('.go-black')).toBe('rgb(20, 19, 15)')
  expect(await fill('.go-white')).toBe('rgb(244, 241, 232)')
  expect(await fill('.go-ground')).toBe('rgb(244, 241, 232)')
  expect(
    await line
      .locator('.go-coord')
      .first()
      .evaluate(el => getComputedStyle(el).fill)
  ).not.toBe('rgb(20, 19, 15)')
  await test
    .info()
    .attach('forced-colours', {
      body: await line.locator('figure').screenshot(),
      contentType: 'image/png'
    })
})

test('on a phone a whole board keeps its size and scrolls in its own box, with its labels at text size', async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await setUp(page, RECORDS.reviewing(), { relay: 'hang' })
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  const box = work.getByRole('region', { name: 'Go board, whole board, scrolls sideways' })
  await expect(box).toHaveAttribute('tabindex', '0')
  expect(await box.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true)
  const svg = box.locator('svg')
  // drawn one to one: no scale, so the coordinates stand at the body text size of 18 pixels
  expect(await svg.evaluate(el => el instanceof SVGSVGElement && el.getScreenCTM()?.a)).toBe(1)
  expect(
    await svg
      .locator('.go-coord')
      .first()
      .evaluate(el => Math.round(parseFloat(getComputedStyle(el).fontSize)))
  ).toBe(18)
  // clickable points are at least 24 pixels apart
  const rows = svg.locator('.go-line').first().locator('xpath=following-sibling::*[1]')
  const a = await svg.locator('.go-line').first().boundingBox()
  const b = await rows.boundingBox()
  expect(Math.abs((b?.y ?? 0) - (a?.y ?? 0))).toBeGreaterThanOrEqual(24)
})

test('on a phone a paged board scrolls the new stone into view, and Shift and the arrows scroll its box', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await setUp(page, RECORDS.reviewing(), { relay: 'hang' })
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await page.locator('#go-review').fill('r14')
  await page.locator('#go-review').press('Enter')
  const line = work.locator('go-line-pages')
  // The whole board stands in the column first; its button brings the size that scrolls, and takes it back.
  const svg = line.locator('svg')
  const col = (await line.locator('figure.go-board').boundingBox())?.width ?? 0
  expect((await svg.boundingBox())?.width ?? 999).toBeLessThanOrEqual(col)
  await expect(line.getByRole('region', { name: /scrolls sideways/ })).toHaveCount(0)
  await button(line, 'Larger board').click()
  await expect(button(line, 'Whole board')).toBeVisible()
  expect((await svg.boundingBox())?.width ?? 0).toBeGreaterThan(col)
  const box = line.getByRole('region', { name: /scrolls sideways with Shift and the arrow keys/ })
  const inside = () =>
    box.evaluate(el => {
      const ring = el.querySelector('.go-last')?.getBoundingClientRect()
      const b = el.getBoundingClientRect()
      return !!ring && ring.left >= b.left && ring.right <= b.right
    })
  const left = () => box.evaluate(el => el.scrollLeft)
  expect(await left()).toBe(0)
  // move 1 is R14, off the right of the visible part: the box scrolls to it, at once
  await button(line, 'Next move').click()
  await expect.poll(inside).toBe(true)
  const shown = await left()
  expect(shown).toBeGreaterThan(0)
  // move 3 is C14, off the left of it: the box scrolls back, only as far as it needs
  await button(line, 'Next move').click()
  await button(line, 'Next move').click()
  await expect.poll(inside).toBe(true)
  expect(await left()).toBeLessThan(shown)
  // Shift and an arrow scroll the box by about its width and leave the page where it is
  await box.focus()
  await page.keyboard.press('Shift+ArrowRight')
  expect(await left()).toBeGreaterThan(200)
  await expect(line.locator('[aria-live=polite]')).toHaveText('3 of 4: Black C14.')
  await page.keyboard.press('Shift+ArrowLeft')
  expect(await left()).toBe(0)
  await expect(line.locator('[aria-live=polite]')).toHaveText('3 of 4: Black C14.')
})

test("a board's coordinates and move numbers stand at 15 px or more in the text typeface, its caption at body size", async ({
  page
}) => {
  await setUp(page, RECORDS.reviewing(), { relay: 'hang' })
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await page.locator('#go-review').fill('r14')
  await page.locator('#go-review').press('Enter')
  const line = work.locator('go-line-pages')
  await button(line, 'Next move').click()
  await expect(line.locator('.go-num')).toHaveText(['1'])
  const body = await page.evaluate(() => {
    const s = getComputedStyle(document.body)
    return { size: s.fontSize, family: s.fontFamily }
  })
  for (const at of ['.go-num', '.go-coord', 'figcaption']) {
    const got = await line.locator(at).first().evaluate(el => {
      const s = getComputedStyle(el)
      // The size as shown: a board fitted to its column is drawn at a scale.
      const scale = el instanceof SVGElement ? (el.ownerSVGElement?.getScreenCTM()?.a ?? 1) : 1
      return { size: Math.round(parseFloat(s.fontSize) * scale), family: s.fontFamily }
    })
    if (at === 'figcaption') expect(`${got.size}px`, at).toBe(body.size)
    else {
      expect(got.size, at).toBeGreaterThanOrEqual(15)
      expect(got.family, at).toBe(body.family)
    }
  }
  // the points are spaced from "88" in that face, so a two-digit number still sits inside its stone
  const fits = await line.locator('svg').evaluate(svg => {
    const stone = svg.querySelector('.go-black, .go-white')
    const two = document.createElementNS('http://www.w3.org/2000/svg', 'text')
    two.setAttribute('class', 'go-num')
    two.textContent = '88'
    svg.append(two)
    const width = two.getBBox().width
    two.remove()
    return { width, diameter: 2 * Number(stone?.getAttribute('r')) }
  })
  expect(fits.width).toBeLessThanOrEqual(fits.diameter)
})

test('a 9 by 9 board wider than a phone\'s step card takes the region role, its name and a Tab stop', async ({
  page
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await setUp(page)
  await page.goto(`${G}/start`)
  await page.evaluate(async () => {
    const { board } = await import(new URL('units/go/core/board.dom.js', document.baseURI).href)
    const { morph } = await import(new URL('parts/view.dom.js', document.baseURI).href)
    const card = document.createElement('div')
    card.id = 'test-card'
    card.style.width = '294px'
    document.body.append(card)
    const diagram = { size: 19, view: [0, 0, 9, 9], black: ['D4'], white: ['E5'] }
    morph(card, [board({ diagram })])
  })
  const scroll = page.locator('#test-card .lrn-figure-scroll')
  await expect(scroll).toHaveAttribute('role', 'region')
  await expect(scroll).toHaveAttribute('tabindex', '0')
  await expect(scroll).toHaveAttribute('aria-label', /^Go board, .*, scrolls sideways$/)
  await page.evaluate(() => {
    const card = document.getElementById('test-card')
    if (card) card.style.width = '600px'
  })
  await expect(scroll).not.toHaveAttribute('role', /./)
  await expect(scroll).not.toHaveAttribute('tabindex', /./)
})

/** @param {Page} page */
const status = page => page.locator('p[role=status].sr-only')

test('a wrong rules item says the right answer, and Next says the new question', async ({ page }) => {
  await setUp(page, RECORDS.firstRules())
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await button(work, 'I do not know').click()
  await expect(status(page)).toHaveText('The answer is 3.')
  await button(work, /^Next$/).click()
  await expect(status(page)).toContainText('Can Black now play at C3?')
})

test('a wrong problem says the first move and the result', async ({ page }) => {
  await setUp(page, RECORDS.firstProblem())
  await page.goto(`${G}/work`)
  await page.locator('#go-move').fill('Q2')
  await page.locator('#go-result').fill('lives')
  await page.locator('#go-result').press('Enter')
  await expect(status(page)).toHaveText('Wrong. First move: Q1. Result: dies.')
})

for (const [name, record, id, question] of /** @type {const} */ ([
  ['a rules item', 'firstRules', '#go-rule', 'How many points lie next to C1?'],
  ['a problem', 'firstProblem', '#go-move', 'What happens to the white group that includes R1?'],
  ['a problem', 'firstProblem', '#go-result', 'What happens to the white group that includes R1?']
]))
  test(`on a phone with its keyboard open, ${name}'s question stays in view with ${id}, and describes it`, async ({
    page
  }) => {
    await page.setViewportSize({ width: 390, height: 420 })
    await setUp(page, record && RECORDS[record]())
    await page.goto(`${G}/work`)
    const field = page.locator(id)
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await field.focus()
    await expect(field).toHaveAccessibleDescription(new RegExp(question.replace('?', '\\?')))
    // the question's first and last lines show, under the top bar and above the screen's foot
    const seen = await page.locator('#go-work p', { hasText: question }).evaluate(el => {
      const r = el.getBoundingClientRect()
      const top = document.elementFromPoint(r.left + 4, r.top + 4)
      const foot = document.elementFromPoint(r.left + 4, r.bottom - 4)
      return [el.contains(top), el.contains(foot)]
    })
    expect(seen).toEqual([true, true])
  })

test('the OGS user name field names its purpose', async ({ page }) => {
  await setUp(page)
  await page.goto(`${G}/start`)
  await expect(page.locator('#go-user')).toHaveAttribute('autocomplete', 'username')
  await expect(page.locator('#go-user')).toHaveAttribute('spellcheck', 'false')
})

test("a review move says the engine is reading it, then says the engine's answer when it comes", async ({
  page
}) => {
  await setUp(page, RECORDS.reviewing(), { relay: 'hang' })
  await page.goto(`${G}/work`)
  await page.locator('#go-review').fill('K10')
  await page.locator('#go-review').press('Enter')
  await expect(status(page)).toHaveText('The engine is reading your move K10.')
})

test("a review move's loss is said when the engine answers, and so is an engine that does not", async ({ page }) => {
  await setUp(page, RECORDS.reviewing(), { relay: 'ok' })
  await page.goto(`${G}/work`)
  await page.locator('#go-review').fill('K10')
  await page.locator('#go-review').press('Enter')
  await expect(status(page)).toHaveText('Your move K10: 0.0 points lost.')
})

test('a review move the engine cannot read says so', async ({ page }) => {
  await setUp(page, RECORDS.reviewing(), { relay: 'down' })
  await page.goto(`${G}/work`)
  await page.locator('#go-review').fill('K10')
  await page.locator('#go-review').press('Enter')
  await expect(status(page)).toHaveText("Your move K10: the engine did not answer, so the move's loss is not known.")
})

test('Read the server again says the read, then what it found', async ({ page }) => {
  await setUp(page, RECORDS.firstRated(), { server: 'down' })
  await page.goto(`${G}/work`)
  const work = page.locator('#go-work')
  await expect(work).toContainText('because the server did not answer')
  await button(work, 'Read the server again').click()
  await expect(status(page)).toHaveText('The server did not answer.')
  await page.unrouteAll()
  await stubNet(page, {})
  await button(work, 'Read the server again').click()
  await expect(status(page)).toHaveText('Rank range: 27 kyu to 10 kyu.')
})

test("under forced colours in the dark theme a board's coordinates take the caption's text colour", async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', "Safari's engine has no forced colours")
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' })
  await setUp(page, RECORDS.reviewing(), { relay: 'hang' })
  await page.goto(`${G}/work`)
  const fig = page.locator('#go-work figure.go-board').first()
  const coord = await fig.locator('.go-coord').first().evaluate(el => getComputedStyle(el).fill)
  const text = await fig.locator('figcaption').evaluate(el => getComputedStyle(el).color)
  expect(coord).toBe(text)
})

test("after an answer the line's board, which begins at the problem's position, is the one board shown", async ({ page }) => {
  await setUp(page, RECORDS.firstProblem())
  await page.goto(`${G}/work`)
  await page.locator('#go-move').fill('q1')
  await page.locator('#go-result').fill('Dies')
  await page.locator('#go-result').press('Enter')
  const names = await page.locator('#go-work figure.go-board [role=img]').evaluateAll(els => els.map(el => el.getAttribute('aria-label')))
  expect(names).toEqual([expect.stringMatching(/^Line of play/)])
})

test('at 320 px a whole board scrolls in a named, focusable box at least 24 px high, its coordinates at 12 px or more', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await setUp(page, RECORDS.reviewing(), { relay: 'hang' })
  await page.goto(`${G}/work`)
  const { violations } = await new AxeBuilder({ page }).withRules(['scrollable-region-focusable']).analyze()
  expect(violations).toEqual([])
  const box = page.locator('#go-work .lrn-figure-scroll').first()
  expect((await box.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(24)
  expect(await page.locator('#go-work .go-coord').first().evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(12)
})

test('the Start page at 320 px with wider text spacing does not scroll sideways', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await setUp(page)
  await page.goto(`${G}/start`)
  await expect(page.locator('h1')).toBeVisible()
  await page.addStyleTag({
    content:
      '* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important } p { margin-bottom: 2em !important }'
  })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test("a whole board's overview line is a target at least 44 px high", async ({ page }) => {
  await setUp(page, RECORDS.reviewing(), { relay: 'hang' })
  await page.goto(`${G}/work`)
  const summary = page.locator('#go-work figure.go-board summary').first()
  expect((await summary.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44)
})
