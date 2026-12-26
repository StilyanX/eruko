// Hides: how a file reaches the learner's downloads folder, and the backup file made from every
// part of the record the units read.
import { allRecords } from '../record/backup.js'
import { backupName, backupText } from '../kernel/backup.logic.js'
import { KEYS } from '../kernel/storage.logic.js'
import { persistedStore } from '../record/store.js'
import { PARTS } from './registry.js'

/**
 * Save a blob to the downloads folder under `name`. Its address is kept until the page closes: a
 * browser that asks where to save reads it only after the learner answers.
 * @param {Blob} blob
 * @param {string} name
 */
export function download(blob, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
}

/** Every record as one file. */
export const backupFile = () =>
  new File([backupText(allRecords(PARTS), new Date().toISOString())], backupName(new Date()), {
    type: 'application/json'
  })

/** Save every record as one file, note when, and give the file's name. */
export function downloadBackup() {
  const file = backupFile()
  download(file, file.name)
  persistedStore(KEYS.backup).set({ saved: new Date().toISOString() })
  return file.name
}
