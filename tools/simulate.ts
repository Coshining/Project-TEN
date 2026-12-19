import { duel, simulate, type Battle } from '../src/combat/index.js'
import type { Member } from '../src/game/model.js'
import { reports, restoreGame } from '../src/game/replay.js'
import { allocate, begin, settle, version, type Game } from '../src/game/rules.js'

declare const process: { argv: string[] }

const routes = ['单核', '小队', '军团'] as const
type Route = typeof routes[number]
const elite = [0, 1, 1, 0, 1, 0, 6, 4, 4, 6]

function build(seed: number, route: Route): Game {
  let game = begin({ id: `sim-${seed}-${routes.indexOf(route)}`, seed, start: seed === 1 ? '开局' : '换十只', startedAt: 0 })
  for (let index = 0; index < 10; index++) {
    const target = route === '小队' ? elite[index]! : route === '单核' && index > 0 ? 1 : 0
    game = allocate(game, index, target)
    if (game.phase !== 'battle') continue
    const stage = game.count
    if (stage !== 3 && stage !== 6 && stage !== 10) throw new Error(`无效战斗节点：${stage}`)
    if (seed !== 1 && stage === 10) break
    const battle = simulate(game.team, stage, seed)
    game = settle(game, `${battle.result} · ${battle.fact}`)
  }
  return game
}

function seconds(battle: Battle): number {
  return battle.frames[battle.frames.length - 1]!.time
}

function tutorial(route: Route): void {
  const game = build(1, route)
  const replay = restoreGame(game)
  if (!replay) throw new Error(`T01 ${route} 无法恢复`)
  const history = reports(replay)
  const final = history[2]?.battle
  if (!final) throw new Error(`T01 ${route} 缺少决战`)
  const team = replay.team.map(member => `${member.form ?? member.kind}#${member.id}×${member.level}`).join(' ')
  const stages = history.map(({ stage, battle }) => `${stage}:${battle.result}/${seconds(battle)}秒`)
  console.log(`T01 ${route} ${team} | 重演 ${stages.join(' ')} | ${final.fact}`)
}

function totals() {
  return { games: 0, wins: 0, draws: 0, time: 0, damage: 0, clones: 0, chicks: 0, blocked: 0 }
}

type Totals = ReturnType<typeof totals>

function record(stats: Totals, battle: Battle): void {
  stats.games++
  stats.wins += Number(battle.result === '胜利')
  stats.draws += Number(battle.result === '平局')
  stats.time += seconds(battle)
  const units = battle.frames[battle.frames.length - 1]!.units
  const allies = new Map(units.filter(unit => unit.side === 'ally').map(unit => [unit.id, unit]))
  for (const frame of battle.frames) {
    for (const effect of frame.effects) {
      if (effect.blocked && allies.has(effect.target)) stats.blocked += effect.blocked
      const source = allies.get(effect.source)
      if (!source || !effect.damage) continue
      stats.damage += effect.damage
      if (source.summon === '分身') stats.clones += effect.damage
      if (source.summon === '幼崽') stats.chicks += effect.damage
    }
  }
}

function percent(value: number, total: number): string {
  return `${(100 * value / (total || 1)).toFixed(2)}%`
}

function summary(route: Route, stats: Totals): void {
  const { games, wins, draws, time, damage, clones, chicks, blocked } = stats
  console.log(`${route} ${games}场 胜${percent(wins, games)} 平${percent(draws, games)} 均时${(time / games).toFixed(2)}秒` +
    ` | 实伤占比 分身${percent(clones, damage)} 幼崽${percent(chicks, damage)} 场均吸收${(blocked / games).toFixed(2)}`)
}

function batch(count: number): void {
  const stats: Record<Route, Totals> = { 单核: totals(), 小队: totals(), 军团: totals() }
  const pairs: [Route, Route][] = [['单核', '小队'], ['小队', '军团'], ['军团', '单核']]
  let seed = 1
  let mismatches = 0
  for (let index = 0; index < count; index++) {
    seed = Math.imul(seed, 16807) >>> 0
    const teams: Record<Route, Member[]> = {
      单核: build(seed, '单核').team, 小队: build(seed, '小队').team, 军团: build(seed, '军团').team,
    }
    for (const [left, right] of pairs) {
      const first = duel(teams[left], teams[right])
      const second = duel(teams[right], teams[left])
      record(stats[left], first)
      record(stats[right], second)
      const expected = first.result === '平局' ? '平局' : first.result === '胜利' ? '失败' : '胜利'
      if (second.result !== expected || seconds(first) !== seconds(second)) mismatches++
    }
  }
  console.log(`${count}题，${count * 6}场对战；换位战果或用时不一致 ${mismatches}/${count * 3} 组；按挑战方统计`)
  for (const route of routes) summary(route, stats[route])
}

const count = Number(process.argv[2] ?? 0)
console.log(`规则 ${version}，阵容格式：形态或物种#入队序号×等级`)
for (const route of routes) tutorial(route)
if (count > 0) batch(count)
