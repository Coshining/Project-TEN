import { rulesV1 } from '../combat/rules.js'
import { innateNames, traitNames } from '../game/growth.js'
import { species, type Species } from '../game/model.js'
import type { Game } from '../game/rules.js'
import type { Collection, Decoration, Discoveries, Form, VillageAction } from './protocol.js'

export const prices: Readonly<Record<Decoration, number>> = { 花圃: 10, 风车: 20, 喷泉: 30 }
export const economy = { base: 10, firstSpecies: 1, firstForm: 3 } as const

const { animals, growth, armor, turtle, combo, rage, clone, chick, thorns, claw, pursuit, guard } = rulesV1
const innate: Record<Species, string> = {
  鸡: `阵亡孵出生命${chick.hp}、攻击${chick.attack}的小鸡`,
  猪: `基础生命${animals.猪.hp}，同种融合另加${growth.pigHp}生命`,
  龟: `开场及每${turtle.period}秒加${turtle.shield}点盾，优先同伴`,
  蜂: `每${animals.蜂.interval}秒攻击，同种融合另加${growth.beeAttack}攻击`,
  狼: `友方阵亡加${rage.attack}攻击，最多${rage.cap}层`,
  兔: `开场分身${clone.duration}秒，继承${clone.ratio * 100}%生命和攻击`,
  刺猬: `被普攻扣血后反击前排${thorns.damage}点，每步一次`,
  猫: `每${claw.every}次普攻追加${claw.damage}点伤害`,
  狐狸: `目标步初生命不高于${pursuit.threshold * 100}%时追加${pursuit.damage}点伤害`,
  水牛: `开场自身获得${guard.shield}点盾`,
}
const traits: Record<Species, string> = {
  ...innate,
  猪: `增加${growth.pigHp}生命上限`,
  龟: `普攻减伤${Math.round(armor.base * 100)}%`,
  蜂: `每${combo.every}次普攻追加一次攻击力的伤害`,
}
const recipes: Record<Form, string> = {
  飞天铁甲鸡: `鸡＋龟＋蜂：连击获得${combo.shield}＋自身等级的护盾，持续${combo.duration}秒`,
  万鸡之王: `鸡＋兔＋狼：自己的召唤物阵亡，存活本体额外加${rage.kingBonus}攻击`,
  双生甲猪: `猪＋龟＋兔：开场分身获得${clone.shield}点护盾`,
}

export function catalog(collection: Collection) {
  return {
    species: [...collection.species],
    forms: collection.forms.map(name => ({ name, recipe: recipes[name] })),
    innate: collection.innate.map(kind => ({ kind, name: innateNames[kind], description: innate[kind] })),
    traits: collection.traits.map(kind => ({ kind, name: traitNames[kind], description: traits[kind] })),
  }
}

export function emptyDiscoveries(): Discoveries {
  return { species: [], forms: [], innate: [], traits: [] }
}

export function emptyCollection(): Collection {
  return { ...emptyDiscoveries(), materials: 0, owned: [], decoration: null, display: [null, null, null] }
}

function unseen<Item>(known: Item[], found: Item[]): Item[] {
  return [...new Set(found)].filter(item => !known.includes(item))
}

export function discover(previous: Collection, game: Game): { collection: Collection; discoveries: Discoveries; bonus: number } {
  const foundForms: Form[] = []
  const foundTraits: Species[] = []
  for (const member of game.team) {
    if (member.form) foundForms.push(member.form)
    for (const kind of species) {
      if (member.traits[kind]) foundTraits.push(kind)
    }
  }
  const discoveries: Discoveries = {
    species: unseen(previous.species, game.deck.slice(0, game.count)),
    forms: unseen(previous.forms, foundForms),
    innate: unseen(previous.innate, game.team.map(member => member.kind)),
    traits: unseen(previous.traits, foundTraits),
  }
  const bonus = discoveries.species.length * economy.firstSpecies + discoveries.forms.length * economy.firstForm
  const collection: Collection = {
    ...previous,
    materials: previous.materials + bonus,
    species: [...previous.species, ...discoveries.species],
    forms: [...previous.forms, ...discoveries.forms],
    innate: [...previous.innate, ...discoveries.innate],
    traits: [...previous.traits, ...discoveries.traits],
  }
  return { collection, discoveries, bonus }
}

export function village(collection: Collection, action: VillageAction): Collection {
  if (action.kind === 'buy') {
    const price = prices[action.decoration]
    if (!Number.isSafeInteger(price) || collection.materials < price || collection.owned.includes(action.decoration)) return collection
    return { ...collection, materials: collection.materials - price, owned: [...collection.owned, action.decoration] }
  }
  if (action.kind === 'decorate') {
    if (action.decoration !== null && !collection.owned.includes(action.decoration)) return collection
    return { ...collection, decoration: action.decoration }
  }
  const { slot, exhibit } = action
  if (action.kind !== 'display' || ![0, 1, 2].includes(slot)) return collection
  if (exhibit !== null && ![...collection.species, ...collection.forms].includes(exhibit)) return collection
  const display = collection.display.map((item, index) => index === slot ? exhibit : item === exhibit ? null : item)
  return { ...collection, display }
}
