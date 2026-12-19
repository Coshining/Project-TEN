import { drawCreature } from '../art/index.js'
import type { Collection, Exhibit, Form } from '../collection/protocol.js'
import { rulesV1 } from '../combat/rules.js'
import { innateNames, traitNames } from '../game/growth.js'
import { species, type Species } from '../game/model.js'
import type { View } from '../ui/kit.js'

const { turtle, combo, clone, rage, claw, pursuit } = rulesV1

const skills: Record<Species, string> = {
  鸡: '阵亡时孵出小鸡继续战斗',
  猪: '提高生命上限',
  龟: `开场及每 ${turtle.period} 秒保护最前面的同伴，无同伴时保护自己`,
  蜂: '以更短的间隔发动普攻',
  狼: `友方阵亡时提升攻击，最多叠加 ${rage.cap} 层`,
  兔: `开场召唤持续 ${clone.duration} 秒的分身`,
  刺猬: '被普攻扣血后反击敌方前排，每步至多一次',
  猫: `每第 ${claw.every} 次普攻追加伤害`,
  狐狸: `对生命不高于 ${pursuit.threshold * 100}% 的目标追加普攻伤害`,
  水牛: '开场获得护盾',
}

const traits: Record<Species, string> = {
  ...skills, 龟: '减少受到的普攻伤害', 蜂: `每 ${combo.every} 次普攻追加一击`,
}

type Recipe = { body: Species; parts: [Species, Species]; effect: string }

const recipes: Record<Form, Recipe> = {
  飞天铁甲鸡: { body: '鸡', parts: ['龟', '蜂'], effect: `连击时获得持续 ${combo.duration} 秒的护盾` },
  万鸡之王: { body: '鸡', parts: ['兔', '狼'], effect: `自己的召唤物阵亡时额外增加 ${rage.kingBonus} 攻击` },
  双生甲猪: { body: '猪', parts: ['龟', '兔'], effect: `开场为分身增加 ${clone.shield} 点护盾` },
}

function isForm(exhibit: Exhibit): exhibit is Form {
  return Object.hasOwnProperty.call(recipes, exhibit)
}

export function describe(collection: Collection, exhibit: Exhibit): string[] {
  if (isForm(exhibit)) {
    const { body, parts, effect } = recipes[exhibit]
    return [`配方：把${parts.join('和')}融合给同一只${body}，顺序不限。`, `形态效果：${effect}。`]
  }
  const lines: string[] = []
  if (collection.innate.includes(exhibit)) lines.push(`天生 · ${innateNames[exhibit]}：${skills[exhibit]}。`)
  if (collection.traits.includes(exhibit)) lines.push(`融合 · ${traitNames[exhibit]}：${traits[exhibit]}。`)
  return lines.length ? lines : ['已遇见这只动物，尚未发现它的技能。']
}

export function drawExhibit(view: View, exhibit: Exhibit, center: number, middle: number, size: number): void {
  if (isForm(exhibit)) {
    const { body, parts } = recipes[exhibit]
    drawCreature(view.ctx, body, center, middle, size, parts, exhibit)
  } else {
    drawCreature(view.ctx, exhibit, center, middle, size)
  }
}

export function drawCatalog(view: View, collection: Collection, select: (exhibit: Exhibit) => void): void {
  const top = view.top + 122
  const height = Math.min(114, (view.bottom - top - 52) / 4)
  const { forms } = collection
  const progress = `物种 ${collection.species.length}/${species.length}     形态 ${forms.length}/${Object.keys(recipes).length}`
  view.text(progress, view.width / 2, top - 15, 16)
  const exhibits: (Exhibit | undefined)[] = species.map(kind => collection.species.includes(kind) ? kind : undefined)
  for (const form of Object.keys(recipes) as Form[]) exhibits.push(forms.includes(form) ? form : undefined)
  exhibits.forEach((exhibit, index) => {
    const row = Math.floor(index / 4)
    const count = Math.min(4, exhibits.length - row * 4)
    const center = view.width / 2 + (index % 4 - (count - 1) / 2) * 81
    const start = top + row * height
    view.panel(center - 37, start, 74, height - 6, exhibit ? '#fff6dc' : '#e1d3ae', 13)
    if (!exhibit) {
      view.text('？', center, start + height / 2, 26, '#8a7456')
      return
    }
    const size = Math.min(66, height - 32)
    drawExhibit(view, exhibit, center, start + (height - 26) / 2, size)
    view.text(exhibit, center, start + height - 18, 14, undefined, 68)
    view.hit(center - 37, start, 74, height - 6, () => select(exhibit))
  })
}
