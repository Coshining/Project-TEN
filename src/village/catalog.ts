import { drawCreature } from '../art/index.js'
import { catalog } from '../collection/catalog.js'
import type { Collection, Exhibit, Form } from '../collection/protocol.js'
import { species, type Species } from '../game/model.js'
import type { View } from '../ui/kit.js'

const bodies: Record<Form, Species> = { 飞天铁甲鸡: '鸡', 万鸡之王: '鸡', 双生甲猪: '猪' }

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
  return lines.length ? lines : ['已遇见这只动物，尚未发现它的技能。']
}

export function drawExhibit(view: View, exhibit: Exhibit, center: number, middle: number, size: number): void {
  if (isForm(exhibit)) {
    drawCreature(view.ctx, bodies[exhibit], center, middle, size, [], exhibit)
  } else {
    drawCreature(view.ctx, exhibit, center, middle, size)
  }
}

export function drawCatalog(view: View, collection: Collection, select: (exhibit: Exhibit) => void): void {
  const top = view.top + 122
  const height = Math.min(114, (view.bottom - top - 52) / 4)
  const { forms } = collection
  const progress = `物种 ${collection.species.length}/${species.length}     形态 ${forms.length}/${Object.keys(bodies).length}`
  view.text(progress, view.width / 2, top - 15, 16)
  const exhibits: (Exhibit | undefined)[] = species.map(kind => collection.species.includes(kind) ? kind : undefined)
  for (const form of Object.keys(bodies) as Form[]) exhibits.push(forms.includes(form) ? form : undefined)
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
