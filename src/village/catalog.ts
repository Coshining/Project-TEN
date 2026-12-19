import { drawCreature } from '../art/index.js'
import { catalog } from '../collection/catalog.js'
import type { Collection, Exhibit, Form } from '../collection/protocol.js'
import { species, type Species } from '../game/model.js'
import type { View } from '../ui/kit.js'

const bodies: Record<Form, Species> = { 飞天铁甲鸡: '鸡', 万鸡之王: '鸡', 双生甲猪: '猪' }
const forms = Object.keys(bodies) as Form[]
export const totalExhibits = species.length + forms.length

function isForm(exhibit: Exhibit): exhibit is Form {
  return Object.prototype.hasOwnProperty.call(bodies, exhibit)
}

export function describe(collection: Collection, exhibit: Exhibit): string[] {
  const entries = catalog(collection)
  const form = entries.forms.find(entry => entry.name === exhibit)
  if (form) return [`配方 · ${form.recipe}。`, '把两种素材融合给同一本体，顺序不限。']
  const innate = entries.innate.find(entry => entry.kind === exhibit)
  const trait = entries.traits.find(entry => entry.kind === exhibit)
  const lines: string[] = []
  if (innate) lines.push(`天生 · ${innate.name}：${innate.description}。`)
  if (trait) lines.push(`融合 · ${trait.name}：${trait.description}。`)
  if (!innate) lines.push('天生技能待发现：试着让它留在队伍中。')
  if (!trait) lines.push('融合技能待发现：试着把它融合给队员。')
  return lines
}

export function drawExhibit(view: View, exhibit: Exhibit, center: number, middle: number, size: number): void {
  if (isForm(exhibit)) {
    drawCreature(view.ctx, bodies[exhibit], center, middle, size, [], exhibit)
  } else {
    drawCreature(view.ctx, exhibit, center, middle, size)
  }
}

type Select = (exhibit: Exhibit, discovered: boolean) => void

export function drawCatalog(view: View, collection: Collection, select: Select): void {
  const top = view.top + 109
  const available = view.bottom - top - 8
  const height = Math.min(126, (available - 134) / 3)
  const center = view.width / 2
  const start = top + (available - 134 - height * 3) * 0.4
  const book = [...collection.species, ...collection.forms]
  const hint = book.length ? '点动物看技能，点形态看配方 · 可邀请入住' : '完成普通冒险发现动物，点问号看线索'
  view.panel(10, start, view.width - 20, height * 3 + 134, '#fff4d3', 20)
  view.text(hint, center, start + 24, 15, '#854c29', 310)

  function row(items: Exhibit[], rowTop: number): void {
    const step = 322 / items.length
    const width = step - 6
    items.forEach((item, index) => {
      const horizontal = center + (index - (items.length - 1) / 2) * step
      const left = horizontal - width / 2
      const known = book.includes(item)
      const slot = collection.display.indexOf(item)
      const paper = slot >= 0 ? '#d7f0a2' : known ? '#fffdf0' : '#ebd6ac'
      view.panel(left, rowTop, width, height - 7, paper, 11)
      const middle = rowTop + (height - 28) / 2
      if (known) {
        drawExhibit(view, item, horizontal, middle, Math.min(step - 10, height - 31))
        view.text(item, horizontal, rowTop + height - 21, 14, undefined, width - 5)
        if (slot >= 0) {
          view.panel(left - 1, rowTop - 2, 20, 19, '#ffda54', 9)
          view.text(`${slot + 1}`, left + 9, rowTop + 8, 13)
        }
      } else {
        view.text('？', horizontal, middle, 25, '#9d7552')
        view.text('未发现', horizontal, rowTop + height - 21, 12, '#7b5839')
      }
      view.hit(left, rowTop, width, height - 7, () => select(item, known))
    })
  }

  view.text(`物种  ${collection.species.length}/${species.length}     ·     绿色为已入住`, center, start + 56, 16)
  row(species.slice(0, 5), start + 78)
  row(species.slice(5), start + 78 + height)
  const divider = start + 78 + height * 2
  view.text(`融合形态  ${collection.forms.length}/${forms.length}`, center, divider + 17, 16)
  row(forms, divider + 42)
}

export function clue(exhibit: Exhibit): string {
  return isForm(exhibit)
    ? '在普通冒险中，尝试把两种不同的动物融合给同一位队员。结算后，这里会记下发现的特殊形态和配方。'
    : '普通冒险中开箱遇到新的动物，完成整局就能点亮它的图鉴，不必留在队伍中。'
}
