import { emptyCollection, prices, village } from '../collection/catalog.js'
import type { Collection, Decoration, Form, VillageAction } from '../collection/protocol.js'
import { emptyLedger, grantReward } from '../collection/state.js'
import { species } from '../game/model.js'
import type { Game } from '../game/rules.js'

type Archive = { collection: Collection; claimed: string[] }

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

function load(): Archive {
  const saved = wx.getStorageSync(key)
  if (saved === '' || saved === undefined || saved === null) return { collection: emptyCollection(), claimed: [] }
  if (typeof saved !== 'object' || !('collection' in saved) || !valid(saved.collection)
    || !('claimed' in saved) || !Array.isArray(saved.claimed) || !saved.claimed.every(id => typeof id === 'string')) {
    throw new Error('本地收藏记录异常，已保留原记录。')
  }
  return { collection: saved.collection, claimed: saved.claimed }
}

export function localProfile(game?: Game): Collection {
  const { collection, claimed } = load()
  if (game?.phase !== 'result' || claimed.includes(game.id)) return collection
  const request = { action: 'reward', kind: 'base', runId: game.id } as const
  const grant = grantReward({ collection, ledger: emptyLedger(game.id) }, game, request)
  if (!grant) throw new Error('本局结算未通过核对。')
  wx.setStorageSync(key, { collection: grant.collection, claimed: [...claimed, game.id] })
  return grant.collection
}

export function localChange(action: VillageAction): Collection {
  const { collection, claimed } = load()
  const next = village(collection, action)
  if (next !== collection) wx.setStorageSync(key, { collection: next, claimed })
  return next
}
