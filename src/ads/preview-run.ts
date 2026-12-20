import { emptyCollection } from '../collection/catalog.js'
import type { PartyEntry, RewardState, VideoClaim, VideoTicket } from '../collection/protocol.js'
import { acknowledge, cleared, emptyLedger, finalGame, grantReward, queueVideo, startParty } from '../collection/state.js'
import { simulate } from '../combat/index.js'
import { allocate, begin, type Game, settle } from '../game/rules.js'

function example(): Game {
  let game = begin({ id: 'preview-T01', seed: 1, start: '原班再试', startedAt: 0 })
  for (const target of [0, 1, 1, 0, 1, 0, 6, 4, 4, 6]) {
    game = allocate(game, game.count, target)
    const stage = game.count
    if (stage !== 3 && stage !== 6 && stage !== 10) continue
    const battle = simulate(game.team, stage, game.seed)
    game = settle(game, `${battle.result} · ${battle.fact}`)
  }
  return game
}

export class PreviewRun {
  private pending: VideoClaim[] = []
  private state: RewardState

  constructor(private readonly game: Game, readonly sample: boolean, private readonly base: RewardState) {
    this.state = base
  }

  matches(game: Game): boolean {
    return this.game.seed === game.seed && this.game.events.every((event, index) => {
      const current = game.events[index]
      return current?.action === event.action &&
        (!('target' in event) || ('target' in current && current.target === event.target))
    })
  }

  reset(): void {
    this.pending = []
    this.state = this.base
  }

  status(): 'available' | 'pending' | 'claimed' {
    if (this.state.ledger.party) return 'claimed'
    return this.pending.length ? 'pending' : 'available'
  }

  watch(ended: boolean): void {
    if (this.status() !== 'available') return
    const ticket: VideoTicket = {
      kind: 'party', runId: this.game.id, adUnitId: 'preview-only', receipt: 'preview-only:party', expiresAt: Infinity,
    }
    this.pending = queueVideo(this.pending, this.game, ticket, ended)
  }

  redeem(): PartyEntry | undefined {
    const claim = this.pending[0]
    if (!claim) return
    const grant = grantReward(this.state, this.game, claim, claim)
    if (!grant?.response.granted) return
    const party = startParty(grant.ledger, this.game)
    if (!party) return
    this.state = { collection: grant.collection, ledger: party.ledger }
    this.pending = acknowledge(this.pending, claim, grant.response)
    return party.entry
  }
}

const runs = new Map<string, PreviewRun>()

function prepare(game: Game, sampleFor?: string): PreviewRun | undefined {
  const key = sampleFor === undefined ? `won:${game.id}` : `sample:${sampleFor}`
  const existing = runs.get(key)
  if (existing) return existing.matches(game) ? existing : undefined
  const empty = { collection: emptyCollection(), ledger: emptyLedger(game.id) }
  const base = grantReward(empty, game, { action: 'reward', kind: 'base', runId: game.id })
  if (!base?.response.granted) return
  const run = new PreviewRun(game, sampleFor !== undefined, base)
  runs.set(key, run)
  return run
}

export function partyPreviewStatus(game: Game): ReturnType<PreviewRun['status']> {
  return runs.get(`won:${game.id}`)?.status() ?? 'available'
}

export function victoryPreview(input: Game): PreviewRun | undefined {
  const result = finalGame(input, input.id)
  if (!result || !cleared(result)) return
  const game = result.tutorial ? finalGame({ ...result, start: '原班再试' }, result.id) : result
  if (game) return prepare(game)
}

export function previewRun(input: Game): PreviewRun | undefined {
  const victory = victoryPreview(input)
  if (victory) return victory
  const existing = runs.get(`sample:${input.id}`)
  if (existing) return existing
  const game = example()
  if (cleared(game)) return prepare(game, input.id)
}
