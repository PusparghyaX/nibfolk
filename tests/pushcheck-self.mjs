import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {resolve} from 'node:path'

const run=spawnSync(process.execPath,[resolve('pushcheck.mjs'),'.'],{encoding:'utf8'})
assert.equal(run.status,0,run.stdout||run.stderr)
assert(!run.stdout.includes('**BLOCK PUSH**'),run.stdout)
assert(run.stdout.includes('excluded by .pushcheckignore'),run.stdout)
console.log('PASS: nibfolk self-scan has no blockers and reports intentional exclusions')
