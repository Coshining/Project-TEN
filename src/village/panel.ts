import { economy, prices } from '../collection/catalog.js'
import type { Collection, Exhibit, Slot, VillageAction } from '../collection/protocol.js'
import type { View } from '../ui/kit.js'
import type { Modal } from '../ui/modal.js'
import { clue, describe, drawCatalog, totalExhibits } from './catalog.js'
import { drawLandscape } from './landscape.js'
import { drawResidents, slots } from './residents.js'
import { decorations, Workshop } from './workshop.js'

type Page = { kind: 'yard' } | { kind: 'book'; target?: Slot } | { kind: 'shop'; workshop: Workshop }

export type VillageSync = {
  message: string
  retry?: () => void
}

function goal(collection: Collection, discovered: number, residents: number): string {
  if (!discovered) return `完成一次普通冒险，发现动物并领 ${economy.base} 份基础材料`
  if (residents < slots.length && discovered > residents) return '点访客，邀请它成为村里的新居民'
  if (residents < slots.length) return '再去普通冒险，发现新动物填满空位'
  if (!collection.decoration && collection.owned.length) return '去装饰屋，摆上你收藏的装饰'
  const next = decorations.find(item => !collection.owned.includes(item))
  if (next) {
    const needed = prices[next] - collection.materials
    return needed > 0 ? `再收集 ${needed} 份材料，就能买下${next}` : `材料够了，去装饰屋试摆${next}`
  }
  if (discovered < totalExhibits) return `还差 ${totalExhibits - discovered} 项，去图鉴看看发现线索`
  return '图鉴和装饰已集齐，点居民换一组首页伙伴'
}

export class Panel {
  private page: Page

  constructor(
    private readonly modal: Modal,
    private readonly change: (action: VillageAction, confirmed: () => void) => void,
    private readonly accountLabel: string,
    book = false,
  ) {
    this.page = book ? { kind: 'book' } : { kind: 'yard' }
  }

  private home = (): void => {
    this.page = { kind: 'yard' }
  }

  private display(slot: Slot, exhibit: Exhibit | null): void {
    this.modal.close()
    this.change({ kind: 'display', slot, exhibit }, this.home)
  }

  private select(collection: Collection, exhibit: Exhibit, target?: Slot): void {
    const options = target === undefined ? slots : [target]
    const source = collection.display.indexOf(exhibit)
    const actions = options.map(slot => {
      const current = collection.display[slot]
      const remove = current === exhibit
      const move = source >= 0 ? '移到' : '入住'
      const label = remove ? `撤下 ${slot + 1} 号居民` : current ? `${slot + 1}号 · 替换${current}` : `${move} ${slot + 1} 号位`
      return { label, run: () => this.display(slot, remove ? null : exhibit) }
    })
    const lines = describe(collection, exhibit)
    if (source >= 0) lines.push(`已入住 ${source + 1} 号位。换到别处，原位会空出。`)
    else lines.push('入住后也会在首页展示。被替换的动物仍在图鉴里。')
    this.modal.show(exhibit, lines, actions)
  }

  private visit(collection: Collection, slot: Slot, guest?: Exhibit): void {
    const resident = collection.display[slot]
    const exhibit = resident ?? guest
    const choose = () => {
      this.modal.close()
      this.page = { kind: 'book', target: slot }
    }
    if (!exhibit) {
      const hint = collection.display.some(Boolean) ? '也可以从图鉴把已有居民移到这里。' : '点图鉴中的问号可以查看发现线索。'
      this.modal.show('下一位邻居是谁？', ['完成普通冒险，发现新的动物或融合形态，再来邀请它们入住。', hint], [
        { label: '打开图鉴', run: choose },
      ])
      return
    }
    const title = resident ? `${slot + 1} 号居民 · ${exhibit}` : `访客 · ${exhibit}`
    const lines = describe(collection, exhibit)
    lines.push(resident ? '正在首页展示。替换或撤下后，依然保留在图鉴里。' : '它还在等邀请，入住后会出现在首页。')
    this.modal.show(title, lines, resident ? [
      { label: '替换居民', run: choose },
      { label: '撤下居民', run: () => this.display(slot, null) },
    ] : [
      { label: '邀请入住', run: () => this.display(slot, exhibit) },
      { label: '另选动物', run: choose },
    ])
  }

  private book(view: View, collection: Collection, target?: Slot): void {
    const top = view.top + 54
    const action = target !== undefined && collection.display[target] ? '替换' : '邀请'
    const title = target === undefined ? '发现图鉴' : `${action} · ${target + 1} 号位`
    view.button('回村庄', 14, top, 90, 44, this.home, '#fff6dc')
    view.panel(112, top, 234, 44, '#ffe6ad')
    view.text(title, 229, top + 23, 21)
    drawCatalog(view, collection, (exhibit, known) => {
      if (known) this.select(collection, exhibit, target)
      else this.modal.show('发现线索', [clue(exhibit)])
    })
  }

  private yard(view: View, collection: Collection, close: () => void, time: number, sync?: VillageSync): void {
    const top = view.top + 54
    const bottom = view.bottom - 6
    const center = view.width / 2
    const discovered = collection.species.length + collection.forms.length
    const residents = collection.display.filter(Boolean).length
    const shop = () => {
      this.page = { kind: 'shop', workshop: new Workshop(collection, this.modal, this.change) }
    }
    view.panel(12, top, 250, 51, '#fff3ce', 17)
    view.text('动物村', 47, top + 17, 19)
    view.text(this.accountLabel, 137, top + 16, 13, '#774124', 158)
    view.text(`入住 ${residents}/3 · 图鉴 ${discovered}/${totalExhibits}`, 137, top + 37, 12, '#774124', 208)
    view.button('返回', 270, top + 3, 78, 45, close, '#fff6dc')

    const statusHeight = sync ? 38 : 0
    if (sync) {
      view.panel(12, top + 55, 336, statusHeight, sync.retry ? '#ffe1b8' : '#fff6dc', 12)
      view.text(sync.message, view.width / 2, top + 74, 14, sync.retry ? '#9a432d' : '#774124',
        sync.retry ? 240 : 314)
      if (sync.retry) view.button('重新同步', 246, top + 59, 96, 34, sync.retry, '#ffda61')
    }
    const area = { top: top + 55 + statusHeight, bottom: bottom - 135, time }
    drawLandscape(view, area, collection.decoration)
    if (!sync) view.hit(207, area.top, 119, (area.bottom - area.top) / 2, shop)
    drawResidents(view, area, collection, (slot, guest) => this.visit(collection, slot, guest), !sync)

    view.panel(12, bottom - 125, 336, 68, '#fff6dc', 16)
    view.text(`下一步 · ${goal(collection, discovered, residents)}`, center, bottom - 103, 16, '#844126', 312)
    view.text('普通冒险发现动物、收材料 → 邀请入住 → 首页展示', center, bottom - 76, 13, '#66402b', 315)
    view.button('图鉴 · 技能配方', 12, bottom - 47, 158, 47,
      sync ? () => undefined : () => { this.page = { kind: 'book' } }, '#fff6dc')
    view.button(sync ? '等待同步…' : `装饰屋 · ${collection.materials} 材料`, 178, bottom - 47, 170, 47,
      sync ? () => undefined : shop, sync ? '#e8d8b0' : undefined)
  }

  draw(view: View, collection: Collection, close: () => void, time = 0, sync?: VillageSync): void {
    switch (this.page.kind) {
      case 'book': return this.book(view, collection, this.page.target)
      case 'shop': return this.page.workshop.draw(view, collection, time, this.home, sync)
      case 'yard': return this.yard(view, collection, close, time, sync)
    }
  }
}
