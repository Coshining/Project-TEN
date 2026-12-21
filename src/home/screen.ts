import { type Brush, type Painter, cream, frame, ink } from '../art/brush.js'
import type { Collection } from '../collection/protocol.js'
import { species } from '../game/model.js'
import { glint } from '../ui/draft/box.js'
import type { View } from '../ui/kit.js'
import { calendar, cottage, help, menu, swords, trophy } from './icons.js'
import { showcase } from './showcase.js'

export type HomeState = {
  primary: string
  secondary?: string
  progress?: string
  collection?: Collection
  online: boolean
}

type Action = () => void

export type HomeActions = {
  play: Action
  alternate: Action
  daily: Action
  hall: Action
  history: Action
  village: Action
  help: Action
  menu: Action
}

type Finish = {
  light: string
  face: string
  shade: string
  edge: string
}

const honey: Finish = { light: '#fff698', face: '#ffcf37', shade: '#ffb52e', edge: '#dc7725' }
const paper: Finish = { light: '#fffef3', face: cream, shade: '#ffe9b2', edge: '#cf9053' }
const sky: Finish = { light: '#c4f6ff', face: '#89deff', shade: '#61c5fa', edge: '#3885bc' }
const leaf: Finish = { light: '#e5ffa5', face: '#a4ed80', shade: '#75d977', edge: '#3e9f71' }

function plaque(pen: Brush, width: number, height: number, paint: Finish, radius: number): void {
  const left = radius - width / 2
  const right = -left
  const top = 3 - height / 2
  const bottom = -top
  const face = (offset: number, fill: string | CanvasGradient) => {
    pen.shape(fill, paint === honey ? 3.5 : 2.7, [left,top + offset], [right,top + offset],
      [width / 2,top + offset,width / 2,top + offset + radius], [width / 2,bottom + offset - radius],
      [width / 2,bottom + offset,right,bottom + offset], [left,bottom + offset],
      [-width / 2,bottom + offset,-width / 2,bottom + offset - radius], [-width / 2,top + offset + radius],
      [-width / 2,top + offset,left,top + offset])
  }
  face(5, paint.edge)
  face(0, pen.wash(top, bottom, paint.light, paint.face, paint.shade))
  pen.line('rgba(255,255,255,0.73)', 3, [left - 6,top + 7], [left - 4,top + 5,left + 2,top + 5], [right - 10,top + 5])
  pen.oval('#ffffff', right - 3, top + 5, 2.4, 1.5)
}

function arrow(pen: Brush): void {
  pen.shape('#fff9dc', 3, [-9,-13], [-9,-17,-4,-15], [14,-3], [18,0,14,3],
    [-4,15], [-9,17,-9,12])
  pen.line('#ffc05a', 2.4, [-5,9], [9,0])
}

function adventure(view: View, pen: Brush, top: number, height: number, state: HomeState, actions: HomeActions): void {
  const { primary, secondary, progress } = state
  const width = secondary ? 212 : 280
  const center = secondary ? 122 : view.width / 2
  const middle = top + height / 2 - 3
  const label = center + (secondary ? 14 : 6)
  pen.layer(center, middle, 1, () => {
    plaque(pen, width, height, honey, 30)
    pen.layer(secondary ? -76 : -97, 0, secondary ? 0.8 : 1, arrow)
    if (!secondary) {
      glint(view.ctx, 100, -5, 10)
      glint(view.ctx, 87, 9, 5)
    }
  })
  view.text(primary, label, middle + (progress ? -9 : 1), secondary ? 24 : 27, ink, secondary ? 144 : 154)
  if (progress) view.text(progress, label, middle + 15, 14, '#743815', width - 68)
  view.hit(center - width / 2, top, width, height, actions.play)
  if (secondary) {
    pen.layer(292, middle, 1, () => plaque(pen, 104, height - 8, paper, 20))
    view.text(secondary, 292, middle + 1, 18, ink, 88)
    view.hit(240, top + 4, 104, height - 8, actions.alternate)
  }
}

function challenges(view: View, pen: Brush, top: number, height: number, actions: HomeActions): void {
  const middle = top + height / 2 - 3
  const mode = (center: number, icon: Painter, title: string, detail: string, paint: Finish, run: Action) => {
    pen.layer(center, middle, 1, () => {
      plaque(pen, 158, height, paint, 19)
      pen.layer(-46, 1, 1, icon, 1, -0.12)
    })
    view.text(title, center + 22, middle - 8, 19, ink)
    view.text(detail, center + 22, middle + 12, 13, '#49382b')
    view.hit(center - 79, top, 158, height, run)
  }
  mode(95, calendar, '每日挑战', '同题比拼', sky, actions.daily)
  mode(265, swords, '挑战榜', '世界榜与好友榜', leaf, actions.hall)
}

function shortcuts(view: View, pen: Brush, top: number, height: number, state: HomeState, actions: HomeActions): void {
  const middle = top + height / 2 - 3
  const center = view.width / 2
  const width = 336
  const itemWidth = width / 4
  pen.layer(center, middle, 1, () => plaque(pen, width, height, paper, 23))
  const item = (index: number, icon: Painter, label: string, run: Action) => {
    const horizontal = center + (index - 1.5) * itemWidth
    const scale = Math.min(1.13, (height - 36) / 40)
    pen.layer(horizontal, middle - 9, scale, icon, scale, (index - 1.5) * 0.04)
    view.text(label, horizontal, middle + height / 2 - 17, 15, ink)
    view.hit(horizontal - itemWidth / 2, top, itemWidth, height, run)
  }
  item(0, cottage, '动物村', actions.village)
  item(1, trophy, state.online ? '对战记录' : '最近冒险', actions.history)
  item(2, help, '玩法', actions.help)
  item(3, menu, '更多', actions.menu)
}

function supplies(view: View, pen: Brush, middle: number, collection: Collection): void {
  pen.layer(view.width / 2, middle, 1, () => {
    pen.shape(cream, 2, [-124,-16], [-94,-13,0,-15], [94,-13,124,-16], [117,0], [124,16],
      [70,14,0,15], [-70,14,-124,16], [-117,0])
    pen.oval('#bf854b', 0, 0, 2.5)
  })
  view.text(`物种 ${collection.species.length}/${species.length}`, 124, middle, 15, ink)
  view.text(`材料 ${collection.materials}`, 236, middle, 15, ink, 93)
}

export function drawHome(view: View, time: number, state: HomeState, actions: HomeActions): void {
  const available = view.bottom - view.top - 48
  const stretch = Math.max(0, Math.min(1, (available - 490) / 160))
  const gap = 11 + stretch * 10
  const dockHeight = 72 + stretch * 14
  const dockTop = view.bottom - 10 - stretch * 12 - dockHeight
  const modeHeight = 58 + stretch * 10
  const modeTop = dockTop - gap - modeHeight
  const playHeight = 70 + stretch * 12
  const inventory = !state.online && available > 465 ? state.collection : undefined
  const rowTop = inventory ? dockTop - 34 - gap : dockTop
  const playTop = (state.online ? modeTop : rowTop) - gap - playHeight
  showcase(view, time, playTop, state.collection)
  frame(view.ctx, pen => {
    adventure(view, pen, playTop, playHeight, state, actions)
    if (state.online) challenges(view, pen, modeTop, modeHeight, actions)
    else if (inventory) supplies(view, pen, rowTop + 17, inventory)
    shortcuts(view, pen, dockTop, dockHeight, state, actions)
  })
}
