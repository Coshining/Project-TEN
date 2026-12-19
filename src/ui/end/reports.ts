import type { Battle } from '../../combat/index.js'
import type { Session } from '../../session/index.js'
import { reportLines } from '../battle/index.js'
import { stageName } from '../battle/reports.js'
import type { View } from '../kit.js'

type Report = Session['history'][number]
const headingStep = 50

export function title({ stage, battle }: Report): string {
  const last = battle.frames[battle.frames.length - 1]
  return `${stageName(stage)} · ${battle.result} · ${last.time}秒`
}

class Pages {
  private readonly rows: string[]
  private readonly logStart: number
  private first = 0

  constructor(battle: Battle) {
    this.rows = reportLines(battle).flatMap(line => line.split('\n'))
    this.logStart = this.rows.indexOf('战斗日志')
  }

  draw(view: View, top: number, height: number): void {
    const compact = height < 150
    const body = height - (compact ? 8 : 56)
    const capacity = Math.max(1, Math.floor(body / 20))
    const center = view.width / 2
    const last = Math.min(this.first + capacity, this.rows.length)
    view.panel(13, top, view.width - 26, height, '#fff8df')
    for (let index = this.first; index < last; index++) {
      const row = this.rows[index]
      const heading = index === 0 || index === this.logStart
      const middle = top + 4 + (index - this.first + 0.5) * body / capacity
      view.text(row, center, middle, heading ? 16 : 14, heading ? '#99501c' : '#48291c',
        view.width - (compact ? 136 : 48))
    }
    const controls = top + (compact ? (height - 44) / 2 : height - 49)
    const width = compact ? 44 : 82
    if (this.first > 0) {
      view.button(compact ? '‹' : '上一页', 18, controls, width, 44, () => {
        this.first = Math.max(0, this.first - capacity)
      }, '#ffe6ad')
    }
    if (last < this.rows.length) {
      view.button(compact ? '›' : '下一页', view.width - 18 - width, controls, width, 44, () => {
        this.first = last
      }, '#ffe6ad')
    }
    if (!compact && this.logStart > 0) {
      const ranking = this.first < this.logStart
      view.button(ranking ? '跳到日志' : '回到排行', center - 68, controls, 136, 44, () => {
        this.first = ranking ? this.logStart : 0
      }, '#ffefbd')
    }
  }
}

export class Reports {
  private readonly opened = new Map<Battle, Pages>()

  get expanded(): boolean {
    return this.opened.size > 0
  }

  listTop(count: number, top: number, bottom: number): number {
    return this.expanded ? top : bottom - count * headingStep
  }

  draw(view: View, reports: Report[], top: number, bottom: number): void {
    const space = bottom - top - reports.length * headingStep
    const height = this.expanded ? space / this.opened.size : 0
    for (const report of reports) {
      const { battle } = report
      const pages = this.opened.get(battle)
      const caption = reports.length === 1
        ? `${pages ? '收起' : '查看'}战斗日志和队员伤害排行`
        : `${title(report)}    ${pages ? '收起' : '展开'}`
      view.button(caption, 12, top, view.width - 24, 44, () => {
        if (pages) this.opened.delete(battle)
        else this.opened.set(battle, new Pages(battle))
      }, pages ? '#ffdc82' : '#fff3cd')
      top += headingStep
      if (pages) {
        pages.draw(view, top - 2, height - 6)
        top += height
      }
    }
  }
}
