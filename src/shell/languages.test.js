// First visit: the device's languages, each completed with its likely script and region, pick the
// listed language; none matching gives none.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deviceLanguage } from './languages.logic.js'

test('a device language finds its listed language by language and script', () => {
  assert.equal(deviceLanguage(['de-CH', 'en'], ['de', 'en']), 'de')
  assert.equal(deviceLanguage(['fr-FR', 'en-GB'], ['de', 'en']), 'en')
  assert.equal(deviceLanguage(['zh-TW'], ['en', 'zh-Hans', 'zh-Hant']), 'zh-Hant')
  assert.equal(deviceLanguage(['zh-CN'], ['en', 'zh-Hans', 'zh-Hant']), 'zh-Hans')
  assert.equal(deviceLanguage(['pt-PT'], ['en', 'pt-BR']), 'pt-BR')
  assert.equal(deviceLanguage(['ja', 'x-bad-!!'], ['de', 'en']), null)
})
