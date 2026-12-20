import { emptyCollection, prices, village } from '../collection/catalog.js'
import type { Collection, Decoration, Form, MaterialPayout, VillageAction } from '../collection/protocol.js'
import { emptyLedger, grantReward } from '../collection/state.js'
import { species } from '../game/model.js'
import type { Game } from '../game/rules.js'

type Receipt = { runId: string; payout: MaterialPayout }
type Archive = { collection: Collection; claimed: string[]; receipts: Receipt[] }

declare const wx: {
  getStorageSync(key: string): unknown
  setStorageSync(key: string, value: Archive): void
}

const key = 'project-ten:village:local'
const forms: Form[] = ['飞天铁甲鸡', '双生甲猪', '万鸡之王']
const decorations = Object.keys(prices) as Decoration[]

function subset(value: unknown, choices: readonly string[]): boolean {
  return Array.isArray(value) && value.every(item => choices.includes(item))
}

function valid(value: unknown): value is Collection {
  if (!value || typeof value !== 'object') return false
  if (!('materials' in value) || typeof value.materials !== 'number' || value.materials < 0) return false
  if (!Number.isSafeInteger(value.materials)) return false
  if (!('owned' in value) || !subset(value.owned, decorations)) return false
  if (!('decoration' in value) || (value.decoration !== null && !decorations.some(name => name === value.decoration))) return false
  if (!('display' in value) || !Array.isArray(value.display) || value.display.length !== 3) return false
  if (!subset(value.display.filter(item => item !== null), [...species, ...forms])) return false
  return 'species' in value && subset(value.species, species) && 'forms' in value && subset(value.forms, forms)
    && 'innate' in value && subset(value.innate, species) && 'traits' in value && subset(value.traits, species)
}

function validReceipt(value: unknown): value is Receipt {
  if (!value || typeof value !== 'object' || !('runId' in value) || typeof value.runId !== 'string') return false
  if (!('payout' in value) || !value.payout || typeof value.payout !== 'object') return false
  const { payout } = value
  return 'base' in payout && typeof payout.base === 'number' && Number.isSafeInteger(payout.base) && payout.base >= 0
    && 'bonus' in payout && typeof payout.bonus === 'number' && Number.isSafeInteger(payout.bonus) && payout.bonus >= 0
}

function load(): Archive {
  const saved = wx.getStorageSync(key)
  if (saved === '' || saved === undefined || saved === null) return { collection: emptyCollection(), claimed: [], receipts: [] }
  if (typeof saved !== 'object' || !('collection' in saved) || !valid(saved.collection)
    || !('claimed' in saved) || !Array.isArray(saved.claimed) || !saved.claimed.every(id => typeof id === 'string')) {
    throw new Error('本地收藏记录异常，已保留原记录。')
  }
  const receipts = 'receipts' in saved ? saved.receipts : []
  if (!Array.isArray(receipts) || !receipts.every(validReceipt)) throw new Error('本地材料记录异常，已保留原记录。')
  return { collection: saved.collection, claimed: saved.claimed, receipts }
}

export function localProfile(game?: Game): { collection: Collection; payout?: MaterialPayout } {
  const { collection, claimed, receipts } = load()
  if (game?.phase !== 'result') return { collection }
  const receipt = receipts.find(item => item.runId === game.id)
  if (receipt || claimed.includes(game.id)) return { collection, payout: receipt?.payout }
  const request = { action: 'reward', kind: 'base', runId: game.id } as const
  const grant = grantReward({ collection, ledger: emptyLedger(game.id) }, game, request)
  if (!grant?.ledger.payout) throw new Error('本局结算未通过核对。')
  const { runId, payout } = grant.ledger
  wx.setStorageSync(key, {
    collection: grant.collection, claimed: [...claimed, runId], receipts: [...receipts, { runId, payout }],
  })
  return { collection: grant.collection, payout }
}

export function localChange(action: VillageAction): Collection {
  const archive = load()
  const next = village(archive.collection, action)
  if (next !== archive.collection) wx.setStorageSync(key, { ...archive, collection: next })
  return next
}
