import { species, type Member, type Species } from './model.js'

type Recipe = {
  body: Species
  materials: [Species, Species]
  form: NonNullable<Member['form']>
}

const recipes: Recipe[] = [
  { body: '鸡', materials: ['龟', '蜂'], form: '飞天铁甲鸡' },
  { body: '鸡', materials: ['兔', '狼'], form: '万鸡之王' },
  { body: '猪', materials: ['龟', '兔'], form: '双生甲猪' },
]

export function generate(seed: number): Species[] {
  if (seed === 1) return ['鸡', '龟', '蜂', '猪', '鸡', '狼', '兔', '龟', '猪', '蜂']

  let state = Math.imul(seed, 0x9e3779b1)
  function pick<Item>(items: readonly Item[]): Item {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return items[Math.floor((state / 4294967296) * items.length)]!
  }

  const deck = Array.from({ length: 10 }, () => pick(species))
  const recipe = pick(recipes)
  const slots = Array.from(deck.keys())
  const positions = Array.from({ length: 3 }, () => {
    const position = pick(slots)
    slots.splice(slots.indexOf(position), 1)
    return position
  })
  const body = Math.min(...positions)
  const materials = positions.filter(position => position !== body)
  deck[body] = recipe.body
  recipe.materials.forEach((kind, index) => { deck[materials[index]!] = kind })
  if (new Set(deck).size === deck.length) deck[pick(slots)] = recipe.body
  return deck
}

export const innateNames: Record<Species, string> = {
  鸡: '孵化', 猪: '多血', 龟: '护盾', 蜂: '攻速', 狼: '狂暴', 兔: '分身',
  刺猬: '反刺', 猫: '爪击', 狐狸: '追击', 水牛: '坚守',
}

export const traitNames: Record<Species, string> = { ...innateNames, 猪: '生命', 龟: '护甲', 蜂: '连击' }

function growth(member: Member, kind: Species): { label: string; next: Member } {
  const next = { ...member, level: member.level + 1 }
  if (member.kind === kind) {
    next.innate++
    return { label: `${innateNames[kind]}升级`, next }
  }

  const rank = member.traits[kind] ?? 0
  if (!rank && Object.keys(member.traits).length >= 3) return { label: '仅加属性', next }

  next.traits = { ...member.traits, [kind]: rank + 1 }
  if (!next.form) {
    const recipe = recipes.find(({ body, materials }) =>
      body === next.kind && materials.every(material => next.traits[material]),
    )
    if (recipe) next.form = recipe.form
  }
  const skill = traitNames[kind]
  return { label: rank ? `${skill}升级` : `新增${skill}`, next }
}

export function preview(member: Member, kind: Species): string {
  return growth(member, kind).label
}

export function fuse(member: Member, kind: Species): Member {
  return growth(member, kind).next
}
