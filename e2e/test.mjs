// The tests' `test`: Playwright's, with one change for WebKit. Playwright's WebKit on Linux gives a
// throwaway context no lasting storage, so the app there would run as in a private window, which
// Safari is not; each WebKit test gets a fresh profile on disk instead, with the same options.
import { test as base, expect } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export { expect }
export const test = base.extend({
  context: async (
    { browserName, context, playwright, launchOptions, contextOptions, baseURL, serviceWorkers, viewport, colorScheme, locale, timezoneId, hasTouch, isMobile, deviceScaleFactor, javaScriptEnabled, permissions, acceptDownloads },
    use
  ) => {
    if (browserName !== 'webkit') return use(context)
    const dir = mkdtempSync(join(tmpdir(), 'eruko-webkit-'))
    // cast: an option left unset is passed as undefined, which exactOptionalPropertyTypes refuses
    const options = /** @type {any} */ ({
      ...launchOptions,
      ...contextOptions,
      baseURL, serviceWorkers, viewport, colorScheme, locale, timezoneId, hasTouch, isMobile, deviceScaleFactor, javaScriptEnabled, permissions, acceptDownloads
    })
    const disk = await playwright.webkit.launchPersistentContext(dir, options)
    await use(disk)
    await disk.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
