import { economy, prices } from '../collection/catalog.js'
import type { Collection, Decoration, VillageAction } from '../collection/protocol.js'
import type { View } from '../ui/kit.js'
import type { Modal } from '../ui/modal.js'
import { drawLandscape } from './landscape.js'
import { drawResidents } from './residents.js'
import { drawDecoration } from './scenery.js'

export const decorations = Object.keys(prices) as Decoration[]

export class Workshop {
  private preview: Decoration

  constructor(
    collection: Collection,
    private readonly modal: Modal,
    private readonly change: (action: VillageAction, confirmed: () => void) => void,
  ) {
    this.preview = collection.decoration ?? collection.owned[0] ?? decorations[0]
  }

  private buy(collection: Collection): void {
    const decoration = this.preview
    const price = prices[decoration]
    const balance = collection.materials - price
    if (balance < 0) {
      this.modal.show(`还差 ${-balance} 份材料`, [
        `完成普通冒险，结算获得 ${economy.base} 份基础材料。`,
        `每种新动物另得 ${economy.firstSpecies} 份，每种新形态另得 ${economy.firstForm} 份。`,
      ])
      return
    }
    this.modal.show(`买下${decoration}？`, [
      `花费 ${price} 份材料，购买后剩余 ${balance} 份。`,
      '买下后点「摆放」放进村里。换装或收起都不会失去装饰。',
    ], [{
      label: '确认购买',
      run: () => {
        this.modal.close()
        this.change({ kind: 'buy', decoration }, () => undefined)
      },
    }])
  }

  private picker(view: View, collection: Collection, top: number, interactive: boolean): void {
    decorations.forEach((name, index) => {
      const center = view.width / 2 + (index - 1) * 112
      const selected = this.preview === name
      const status = collection.decoration === name ? '摆放中' : collection.owned.includes(name) ? '已拥有' : `${prices[name]} 材料`
      view.panel(center - 52, top, 104, 87, selected ? '#ffda61' : '#fff6dc', 16)
      drawDecoration(view, name, center, top + 25, 45)
      view.text(name, center, top + 55, 16)
      view.text(status, center, top + 74, 13, '#80502e')
      if (interactive) view.hit(center - 52, top, 104, 87, () => { this.preview = name })
    })
  }

  draw(
    view: View, collection: Collection, time: number, home: () => void,
    sync?: { message: string; retry?: () => void },
  ): void {
    const top = view.top + 54
    const bottom = view.bottom - 6
    const active = collection.decoration === this.preview
    const owned = collection.owned.includes(this.preview)
    const title = active ? `摆放中 · ${this.preview}` : `预览 · ${this.preview}`
    view.button('回村庄', 12, top, 86, 45, home, '#fff6dc')
    view.panel(106, top, 242, 45, '#fff3ce')
    view.text(title, 170, top + 23, 17, undefined, 116)
    view.text(`材料 ${collection.materials}`, 292, top + 23, 16, '#844126', 90)

    const area = { top: top + 50, bottom: bottom - 192, time }
    drawLandscape(view, area, this.preview)
    drawResidents(view, area, collection)
    this.picker(view, collection, bottom - 180, !sync)
    const current = sync?.message ?? (collection.decoration ? `村里正摆着${collection.decoration}` : '村里还没摆装饰')
    view.panel(12, bottom - 86, 336, 31, '#fff6dc')
    view.text(sync ? current : `${current} · 点上方装饰试摆，不花材料`,
      view.width / 2, bottom - 70, 14, sync?.retry ? '#9a432d' : '#774124', 318)
    const missing = prices[this.preview] - collection.materials
    const buy = missing > 0 ? `还差 ${missing} 材料 · 查看获取方式` : `花 ${prices[this.preview]} 材料买下${this.preview}`
    const place = active ? `收起${this.preview}` : `摆放${this.preview}`
    view.button(sync?.retry ? '重新同步' : sync ? '等待同步…' : owned ? place : buy,
      12, bottom - 47, 336, 47, () => {
      if (sync?.retry) return sync.retry()
      if (sync) return
      if (!owned) return this.buy(collection)
      this.change({ kind: 'decorate', decoration: active ? null : this.preview }, home)
    }, sync ? '#e8d8b0' : undefined)
  }
}
