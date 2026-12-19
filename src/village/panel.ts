import { prices } from '../collection/catalog.js'
import type { Collection, Decoration, Exhibit, Slot, VillageAction } from '../collection/protocol.js'
import type { View } from '../ui/kit.js'
import type { Modal } from '../ui/modal.js'
import { describe, drawCatalog, drawExhibit } from './catalog.js'
import { drawDecoration } from './scenery.js'

const slots: Slot[] = [0, 1, 2]
const decorations = Object.keys(prices) as Decoration[]

export class Panel {
  private target?: Slot

  constructor(
    private readonly modal: Modal,
    private readonly change: (action: VillageAction) => void,
    private book = false,
  ) {}

  private apply(action: VillageAction): void {
    this.modal.close()
    this.book = false
    this.target = undefined
    this.change(action)
  }

  private details(collection: Collection, exhibit: Exhibit): void {
    const options = this.target === undefined ? slots : [this.target]
    const actions = options.map(slot => {
      const current = collection.display[slot]
      const remove = current === exhibit
      return {
        label: remove ? `撤下展示 ${slot + 1}` : `${slot + 1}号 · ${current ? `替换${current}` : '放入'}`,
        run: () => this.apply({ kind: 'display', slot, exhibit: remove ? null : exhibit }),
      }
    })
    this.modal.show(exhibit, describe(collection, exhibit), actions)
  }

  private decorate(collection: Collection, decoration: Decoration): void {
    if (collection.owned.includes(decoration)) {
      const active = collection.decoration === decoration
      this.apply({ kind: 'decorate', decoration: active ? null : decoration })
      return
    }
    const price = prices[decoration]
    const missing = price - collection.materials
    if (missing > 0) {
      this.modal.show(decoration, [`还差 ${missing} 份材料。完成普通冒险或首次发现物种、形态可获得材料。`])
      return
    }
    this.modal.show(`购买${decoration}`, [`花费 ${price} 份材料，购买后剩余 ${-missing} 份。`, '买下后可随时摆放或收起。'], [
      { label: '确认购买', run: () => this.apply({ kind: 'buy', decoration }) },
    ])
  }

  private yard(view: View, collection: Collection): void {
    const top = view.top + 105
    const shop = view.bottom - 182
    const center = view.width / 2
    const size = Math.min(148, (shop - top) * 0.53)
    const { decoration } = collection
    if (decoration) drawDecoration(view, decoration, center, top + size / 2, size)
    else {
      view.panel(46, top + size / 2 - 30, view.width - 92, 60, '#fff3cf')
      view.text('点展示位，邀请动物入住', center, top + size / 2 - 10, 17)
      view.text('普通冒险结算后解锁图鉴和材料', center, top + size / 2 + 12, 14)
    }
    const animalSize = Math.min(98, shop - top - size - 40)
    slots.forEach(slot => {
      const horizontal = center + (slot - 1) * 108
      const exhibit = collection.display[slot]
      const middle = shop - 30 - animalSize / 2
      if (exhibit) drawExhibit(view, exhibit, horizontal, middle, animalSize)
      else view.text('＋', horizontal, middle, 30)
      view.panel(horizontal - 48, shop - 31, 96, 25, '#fff6dc', 12)
      view.text(exhibit ?? `展示位 ${slot + 1}`, horizontal, shop - 18, 15, undefined, 88)
      view.hit(horizontal - 50, shop - animalSize - 32, 100, animalSize + 30, () => {
        this.target = slot
        this.book = true
      })
    })
    view.panel(12, shop, view.width - 24, 126, '#fff6dc')
    decorations.forEach((name, index) => {
      const horizontal = center + (index - 1) * 108
      drawDecoration(view, name, horizontal, shop + 29, 48)
      view.text(name, horizontal, shop + 61, 14)
      const owned = collection.owned.includes(name)
      const label = !owned ? `${prices[name]} 材料` : name === decoration ? '收起' : '摆放'
      view.button(label, horizontal - 49, shop + 75, 98, 44, () => this.decorate(collection, name),
        owned ? '#ffcf42' : '#ffe4aa')
    })
  }

  draw(view: View, collection: Collection, close: () => void, time = 0): void {
    const top = view.top + 53
    view.button(this.book ? '回村庄' : '看图鉴', 12, top, 92, 44, () => {
      this.book = !this.book
      this.target = undefined
    }, '#fff6dc')
    const heading = this.book ? '发现图鉴' : `动物村 · ${collection.materials} 材料`
    view.text(heading, view.width / 2, top + 23, 19, undefined, 144)
    view.button('返回', view.width - 104, top, 92, 44, close, '#fff6dc')
    if (this.book) drawCatalog(view, collection, exhibit => this.details(collection, exhibit))
    else this.yard(view, collection)
  }
}
