import { reports, restoreGame } from '../game/replay.js'
import type { Game } from '../game/rules.js'
import { discover, economy, emptyDiscoveries } from './catalog.js'
import type { Grant, PartyEntry, RewardRequest, RewardResponse, RewardState, RunLedger, VideoClaim } from './protocol.js'

export function emptyLedger(runId: string): RunLedger {
  return { runId, base: false, double: false, party: false, partyStarted: false }
}

function finalGame(input: Game, runId: string): Game | undefined {
  const game = restoreGame(input)
  if (game?.phase === 'result' && game.count === 10 && game.id === runId) return game
  return undefined
}

function cleared(game: Game): boolean {
  return reports(game).some(report => report.stage === 10 && report.battle.result === '胜利')
}

export function sameReward(left: RewardRequest, right: RewardRequest): boolean {
  return left.kind === right.kind && left.runId === right.runId
}

export function videoClaim(request: RewardRequest): VideoClaim | undefined {
  const { action, runId, kind, receipt } = request
  if (action !== 'reward' || (kind !== 'double' && kind !== 'party')) return
  if (typeof receipt !== 'string' || !receipt.trim() || receipt.length > 1024) return
  return { action, runId, kind, receipt }
}

export function queueVideo(pending: VideoClaim[], input: Game, request: RewardRequest, ended: boolean): VideoClaim[] {
  const claim = videoClaim(request)
  if (ended !== true || !claim || pending.some(item => sameReward(item, claim))) return pending
  const game = finalGame(input, claim.runId)
  if (!game || game.tutorial || (claim.kind === 'party' && !cleared(game))) return pending
  return [...pending, claim]
}

export function acknowledge(pending: VideoClaim[], claim: VideoClaim, response: RewardResponse): VideoClaim[] {
  if (claim.runId !== response.runId) return pending
  return pending.filter(item => !sameReward(item, claim) || item.receipt !== claim.receipt)
}

export function grantReward(
  state: RewardState, input: Game, request: RewardRequest, verified?: VideoClaim,
): Grant | undefined {
  const { ledger, collection } = state
  const { kind, runId } = request
  if (request.action !== 'reward' || ledger.runId !== runId) return
  if (kind !== 'base' && kind !== 'double' && kind !== 'party') return
  const game = finalGame(input, runId)
  if (!game) return
  const response = { runId, granted: false, materials: collection.materials }
  if (ledger[kind]) return { collection, ledger, response, discoveries: emptyDiscoveries() }

  if (kind !== 'base') {
    const claim = videoClaim(request)
    if (!ledger.base || game.tutorial || !claim || !verified) return
    if (!sameReward(claim, verified) || verified.receipt !== claim.receipt) return
    if (kind === 'party' && !cleared(game)) return
  }
  const found = kind === 'base' ? discover(collection, game) : { collection, discoveries: emptyDiscoveries() }
  const materials = found.collection.materials + (kind === 'party' ? 0 : economy.base)
  return {
    collection: { ...found.collection, materials },
    ledger: { ...ledger, [kind]: true },
    response: { runId, granted: true, materials },
    discoveries: found.discoveries,
  }
}

export function startParty(ledger: RunLedger, input: Game): { ledger: RunLedger; entry: PartyEntry } | undefined {
  if (!ledger.base || !ledger.party || ledger.partyStarted) return
  const game = finalGame(input, ledger.runId)
  if (!game || game.tutorial || !cleared(game)) return
  return {
    ledger: { ...ledger, partyStarted: true },
    entry: { runId: game.id, team: game.team, extra: 5 },
  }
}
