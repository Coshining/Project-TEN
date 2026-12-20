import { emptyCollection } from '../collection/catalog.js'
import type { PartyEntry, RewardState, VideoClaim, VideoKind, VideoTicket } from '../collection/protocol.js'
import { acknowledge, cleared, emptyLedger, finalGame, grantReward, queueVideo, startParty } from '../collection/state.js'
import { simulate } from '../combat/index.js'
import { allocate, begin, type Game, settle } from '../game/rules.js'

type Source = 'won' | 'lost' | 'sample'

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

  constructor(private readonly game: Game, readonly source: Source, private readonly base: RewardState) {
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

  get materials(): number {
    return this.state.collection.materials
  }

  get initialMaterials(): number {
    return this.base.collection.materials
  }

  status(kind: VideoKind): 'available' | 'pending' | 'claimed' {
    if (this.state.ledger[kind]) return 'claimed'
    return this.pending.some(claim => claim.kind === kind) ? 'pending' : 'available'
  }

  watch(kind: VideoKind, ended: boolean): void {
    if (this.status(kind) !== 'available') return
    const ticket: VideoTicket = {
      kind, runId: this.game.id, adUnitId: 'preview-only', receipt: `preview-only:${kind}`, expiresAt: Infinity,
    }
    this.pending = queueVideo(this.pending, this.game, ticket, ended)
  }

  redeem(kind: VideoKind): PartyEntry | 'double' | undefined {
    const claim = this.pending.find(item => item.kind === kind)
    if (!claim) return
    const grant = grantReward(this.state, this.game, claim, claim)
    if (!grant?.response.granted) return
    const party = kind === 'party' ? startParty(grant.ledger, this.game) : undefined
    if (kind === 'party' && !party) return
    this.state = { collection: grant.collection, ledger: party?.ledger ?? grant.ledger }
    this.pending = acknowledge(this.pending, claim, grant.response)
    return party?.entry ?? 'double'
  }
}

const runs = new Map<string, PreviewRun>()

function prepare(game: Game, source: Source, key = `${source}:${game.id}`): PreviewRun | undefined {
  const existing = runs.get(key)
  if (existing) return existing.matches(game) ? existing : undefined
  const empty = { collection: emptyCollection(), ledger: emptyLedger(game.id) }
  const base = grantReward(empty, game, { action: 'reward', kind: 'base', runId: game.id })
  if (!base?.response.granted) return
  const run = new PreviewRun(game, source, base)
  runs.set(key, run)
  return run
}

export function partyPreviewStatus(game: Game): ReturnType<PreviewRun['status']> {
  return runs.get(`won:${game.id}`)?.status('party') ?? 'available'
}

export function resultPreview(input: Game, victoryOnly: boolean): PreviewRun | undefined {
  const result = finalGame(input, input.id)
  if (!result) return
  const won = cleared(result)
  if (!won && (victoryOnly || result.tutorial)) return
  const game = result.tutorial ? finalGame({ ...result, start: '原班再试' }, result.id) : result
  if (game) return prepare(game, won ? 'won' : 'lost')
}

export function previewRun(input: Game): PreviewRun | undefined {
  if (input.phase === 'result') return resultPreview(input, false)
  const game = example()
  if (cleared(game)) return prepare(game, 'sample', `sample:${input.id}`)
}
