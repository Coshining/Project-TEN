$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\tools.ps1" 'daily-check'

$sdk = @'
import assert from 'node:assert/strict'
import type { Binding, Ranking } from '../cloud/core/store.ts'
import type { DailyConfig } from '../src/online/protocol.ts'
type Row = { value: Binding | Ranking | DailyConfig }
type Filter = {
  _id?: string
  'value.board'?: string
  'value.kind'?: string
  'value.config.date'?: string
  'value.config.version'?: string
}
export const docs = new Map<string, Row>()
export let writes = 0
export let scans = 0
export const hook: { afterScan?: () => void } = {}
const database = {
  command: { gt: (cursor: string) => cursor },
  runTransaction: async <Result>(run: (db: typeof database) => Promise<Result>): Promise<Result> => run(database),
  collection: () => ({
    where: (filter: Filter) => ({
      orderBy() { return this },
      limit: (limit: number) => ({ get: async () => {
        const rows = [...docs].map(([_id, row]) => ({ _id, ...row }))
        if (filter['value.board']) {
          const scores = rows.filter(row => 'board' in row.value && row.value.board === filter['value.board'])
          return { data: structuredClone(scores.slice(0, limit)) }
        }
        scans++
        assert(limit > 0 && limit <= 100)
        assert.equal(filter['value.kind'], 'daily')
        assert.equal(filter['value.config.date'], '2026-12-20')
        assert(filter['value.config.version'])
        const runs = rows.filter(({ _id, value }) => _id > (filter._id ?? '') && 'kind' in value && value.kind === 'daily' &&
          value.config.date === filter['value.config.date'] && value.config.version === filter['value.config.version'])
          .sort((left, right) => left._id.localeCompare(right._id))
        hook.afterScan?.()
        return { data: structuredClone(runs.slice(0, limit)) }
      }}),
    }),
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
import sdk, { docs, hook, scans, writes } from './daily-sdk.ts'
import { daily, enroll, ranking, submitDaily } from '../cloud/daily.ts'
import { digest, Store } from '../cloud/core/store.ts'
import { allocate, begin, settle } from '../src/game/rules.ts'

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
await store.write('score', bestKey, legacy)
const lower = await play('lower', [0, 0, 0, 0, 0, 0, 0, 0, 1, 0])
const kept = await submitDaily(store, lower)
assert.equal(kept.score.seconds, 17)
assert.equal(kept.progress, 'kept')
assert.deepEqual(await store.read('score', bestKey), legacy)
const lost = await play('lost', [0, 1, 1, 0, 1, 0, 6, 4, 4, 6])
assert.equal((await submitDaily(store, lost)).progress, undefined)
assert.deepEqual(await store.read('score', bestKey), legacy)
docs.delete(digest(`score:${bestKey}`))
await submitDaily(store, await play('slower', [0, 0, 0, 0, 0, 0, 0, 0, 1, 0]))
assert.equal((await submitDaily(store, await play('higher', targets))).progress, 'improved')
assert.deepEqual(await store.read('score', bestKey), restored)
console.log('PASS improved / tied / kept (17s vs 15s) / loss')

const open = (owner = store.owner) => ranking(owner, config.date)
await open()
assert.equal(scans, 0)
await store.write('score', bestKey, legacy)
for (const id of ['tie', 'higher']) docs.delete(digest(`run:local:${id}`))
const original = await store.read('run', store.personal(game.id))
assert(original?.kind === 'daily' && original.game)
await store.write('run', store.personal(game.id), { ...original, game: { ...original.game, team: [] } })
const publicBoard = await open('viewer')
assert.equal(publicBoard.best, null)
assert.equal(publicBoard.leaders[0].rank, 1)
assert(!JSON.stringify(publicBoard).includes('local'))
assert.equal(scans, 1, 'expected one bounded lookup for missing snapshot')
assert.deepEqual(publicBoard.leaders[0].team, team)
assert.deepEqual(await store.read('score', bestKey), restored)
const mine = await open()
assert.deepEqual(mine.best, mine.leaders[0])
assert.equal(scans, 1)
console.log('PASS legacy run -> public #1 + personal best, one lookup')

await store.write('score', bestKey, legacy)
const better = { ...legacy, seconds: 14, order: legacy.order - 4e9 }
hook.afterScan = () => docs.set(digest(`score:${bestKey}`), { value: { ...better, team } })
const raced = await open()
delete hook.afterScan
assert.equal(raced.best?.seconds, 14)
assert.deepEqual(raced.leaders[0], raced.best)
assert.deepEqual(await store.read('score', bestKey), { ...better, team })
console.log('PASS concurrent improvement wins')

await store.write('score', bestKey, { ...legacy, hp: 634, maxHp: 1470 })
assert.equal((await open()).best?.team, undefined)
await store.write('score', bestKey, legacy)
docs.delete(digest(`run:local:${game.id}`))
await store.write('run', `other:${game.id}`, original)
assert.equal((await open()).best?.team, undefined)
assert.deepEqual(await store.read('score', bestKey), legacy)
console.log('PASS mismatched raw HP, wrong owner and slower runs rejected')
for (let index = 0; index < 64; index++) docs.set(index.toString().padStart(32, '0'), { value: original })
await store.write('run', store.personal(game.id), original)
const previous = scans
assert.equal((await open()).best?.team, undefined)
assert.equal(scans, previous + 1)
assert.deepEqual((await open()).best?.team, team)
assert.equal(scans, previous + 2)
console.log('PASS one bounded page per opening, later run recovered')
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
