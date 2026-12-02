// Runs a tool of GNU gettext or Translate Toolkit: from PATH when it is there, else through nix.
import { execFileSync } from 'node:child_process'

const NIX = ['shell', 'nixpkgs#gettext', 'nixpkgs#python3Packages.translate-toolkit', '-c']
const onPath = (/** @type {string} */ name) => {
  try {
    execFileSync('sh', ['-c', `command -v ${name}`], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

/**
 * Runs `name args` and returns what it prints; throws with its message when it fails.
 * @param {string} name
 * @param {string[]} args
 */
export const tool = (name, args) =>
  onPath(name)
    ? execFileSync(name, args, { encoding: 'utf8', maxBuffer: 1 << 30 })
    : execFileSync('nix', [...NIX, name, ...args], { encoding: 'utf8', maxBuffer: 1 << 30 })
