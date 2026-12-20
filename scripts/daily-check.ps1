$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\tools.ps1" 'daily-check'

$sdk = @'
type Row = { value: object }
export const docs = new Map<string, Row>()
export let writes = 0
const database = {
  collection: () => ({
    doc: (id: string) => ({
      get: async () => ({ data: structuredClone(docs.get(id)) }),
      set: async ({ data }: { data: Row }) => { writes++; docs.set(id, structuredClone(data)) },
    }),
  }),
}
export default { init() {}, database: () => database }
'@
$test = @'
import assert from 'node:assert/strict'
import { writes } from './daily-sdk.ts'
import { daily, enroll, submitDaily } from '../cloud/daily.ts'
import { Store } from '../cloud/core/store.ts'
import { allocate, begin, settle } from '../src/game/rules.ts'
import sdk from './daily-sdk.ts'

const store = new Store(sdk.database(), 'local', Date.parse('2026-12-20T04:00Z'))
const config = await daily(store)
const bestKey = store.personal(`${config.version}:${config.date}`)
async function play(id: string, targets: number[]) {
  await enroll(store, { action: 'enroll', runId: id, date: config.date })
  let game = begin({ id, seed: config.seed, start: '换十只', startedAt: store.now })
  for (const target of targets) {
    game = allocate(game, game.count, target)
    if (game.phase === 'battle') game = settle(game, '')
  }
  return game
}
const targets = Array<number>(10).fill(0)
const game = await play('first', targets)
const first = await submitDaily(store, game)
console.log(config.date, first.cleared, first.score)
assert(first.cleared)
assert.deepEqual(first.score, { seconds: 15, hp: 317, maxHp: 735 })
const { team, ...legacy } = (await store.read('score', bestKey))!
assert.deepEqual(team, game.team)
await store.write('score', bestKey, legacy)
const retry = await submitDaily(store, game)
const restored = await store.read('score', bestKey)
console.log('retry team:', restored?.team?.length ?? 0)
assert(restored?.team?.length, 'missing team after tied retry')
assert.deepEqual(restored, { ...legacy, team })
assert.equal(first.progress, 'improved')
assert.equal(retry.progress, 'tied')
const before = writes
await submitDaily(store, game)
assert.equal(writes, before)
console.log('PASS tied retry + idempotence')
await store.write('score', bestKey, legacy)
assert.equal((await submitDaily(store, await play('tie', targets))).progress, 'tied')
assert.deepEqual(await store.read('score', bestKey), restored)
const better = { ...legacy, seconds: 14, order: legacy.order - 4e9 }
await store.write('score', bestKey, better)
assert.equal((await submitDaily(store, await play('lower', targets))).progress, 'kept')
assert.deepEqual(await store.read('score', bestKey), better)
const lost = await play('lost', [0, 1, 1, 0, 1, 0, 6, 4, 4, 6])
assert.equal((await submitDaily(store, lost)).progress, undefined)
assert.deepEqual(await store.read('score', bestKey), better)
await store.write('score', bestKey, { ...legacy, seconds: 16, order: legacy.order + 4e9 })
assert.equal((await submitDaily(store, await play('higher', targets))).progress, 'improved')
assert.deepEqual(await store.read('score', bestKey), restored)
console.log('PASS improved / tied / kept / loss')
'@

Push-Location -LiteralPath $root
try {
    Set-Content -LiteralPath 'logs/daily-sdk.ts' -Value $sdk -Encoding UTF8
    Set-Content -LiteralPath 'logs/daily-check.ts' -Value $test -Encoding UTF8
    Invoke-Tool '.\node_modules\.bin\esbuild.cmd' @(
        'logs/daily-check.ts', '--bundle', '--platform=node', '--format=esm', '--target=node18',
        '--alias:wx-server-sdk=./logs/daily-sdk.ts', '--outfile=logs/daily-check.mjs'
    )
    Invoke-Tool 'node.exe' @('logs/daily-check.mjs')
} finally { Pop-Location }
