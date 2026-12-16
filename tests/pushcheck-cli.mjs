import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {spawnSync} from 'node:child_process'

const repo=mkdtempSync(join(tmpdir(),'nibfolk-pushcheck-'))
const git=(...args)=>spawnSync('git',args,{cwd:repo,encoding:'utf8'})
assert.equal(git('init','-q').status,0)
git('config','user.email','dev@corp-example.test');git('config','user.name','Example Dev')
writeFileSync(join(repo,'.gitignore'),'.env\nnode_modules/\ndist/\n.DS_Store\n__pycache__/\n')
writeFileSync(join(repo,'.pushcheckignore'),'fixtures/\n')
writeFileSync(join(repo,'README.md'),'# Fixture\n')
writeFileSync(join(repo,'LICENSE'),'Apache-2.0\n')
writeFileSync(join(repo,'.env'),'API_KEY=real-looking-secret-123456\n')
mkdirSync(join(repo,'src'));writeFileSync(join(repo,'src','app.js'),'export const ok = true\n')
mkdirSync(join(repo,'fixtures'));writeFileSync(join(repo,'fixtures','detectors.js'),'test.only("fixture",()=>{}); const token="sk-example-abcdefghijklmnopqrstuvwxyz123456"\n')
assert.equal(git('add','.gitignore','.pushcheckignore','README.md','LICENSE','src/app.js','fixtures/detectors.js').status,0)
assert.equal(git('add','-f','.env').status,0)
git('commit','-qm','fixture')
const cli=spawnSync(process.execPath,[resolve('pushcheck.mjs'),repo],{encoding:'utf8'})
assert.equal(cli.status,2)
assert(cli.stdout.includes('Environment file is tracked by Git'))
assert(cli.stdout.includes('Possible api_key'))
assert(cli.stdout.includes('Exact Git scope:'))
assert(cli.stdout.includes('1 excluded'))
assert(!cli.stdout.includes('fixtures/detectors.js'))
assert(!cli.stdout.includes('Environment file is not ignored'))
console.log('PASS: CLI reads the Git index and catches a tracked .env even when .gitignore covers it')
