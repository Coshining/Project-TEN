import { createElement, CircleHelp, Egg, Heart, MousePointerClick, PawPrint, Plus, RotateCcw,
  Shield, Shuffle, SkipForward, Sparkles, Swords, Trophy, Zap, X, Rabbit, PackageOpen, type IconNode } from 'lucide'
import { creature } from '../art/creatures'
import { parcel } from '../art/parcel'
import { enemyName, type Battle } from '../combat'
import { preview, type Game } from '../game'
import type { Member, Species, Stage } from '../game/model'

export function icon(shape: IconNode) {
  const svg = createElement(shape)
  svg.classList.add('lucide')
  svg.setAttribute('aria-hidden','true')
  return svg.outerHTML
}
const skills: Record<Species, [IconNode, string, string]> = {
  鸡: [Egg, '阵亡时孵出小鸡', '阵亡时孵出小鸡'],
  龟: [Shield, '为同伴施加护盾', '龟壳减少受到的普攻伤害'],
  蜂: [Zap, '快速发动普通攻击', '每三次普攻追加一次攻击'],
  猪: [Heart, '生命高，能承受更多伤害', '提高生命上限'],
  兔: [Rabbit, '开战时产生分身', '开战时产生分身'],
  狼: [PawPrint, '友方阵亡后变强', '友方阵亡后触发狂暴'],
}
const special: Record<NonNullable<Member['form']>, string> = {
  飞天铁甲鸡: '连击时获得临时护盾',
  双生甲猪: '开场分身获得一层护盾',
  万鸡之王: '自己的召唤物阵亡时，额外强化本体',
}
const friends: Species[] = ['狼','兔','鸡','龟','猪','蜂']

export function home() {
  const title = [...'十只小怪兽'].map(letter => `<span>${letter}</span>`).join('')
  return `<section class="home">
    <button data-action="help" class="circle" aria-label="玩法说明">${icon(CircleHelp)}</button>
    <h1 aria-label="十只小怪兽">${title}</h1>
    <div class="showcase">
      <div class="cast" aria-hidden="true">${friends.map(kind=>`<i>${creature(kind)}</i>`).join('')}</div>
      <button class="crate" data-action="open" aria-label="打开纸箱">${parcel}</button>
      <b class="shine">✦</b><b class="shine second">✦</b>
    </div>
    <div class="invitation"><button class="primary" data-action="open">${icon(PackageOpen)}点击开箱</button>
      <p>点队员融合，点加入组队</p></div>
  </section>`
}

export function stageTitle(stage: Stage) {
  return stage===3?'第一次试炼':stage===6?'第二次试炼':'最终决战'
}

function card(member: Member, current: Species) {
  const label = preview(member,current)
  const glyph = label === '仅加属性' ? Plus : skills[current][0]
  return `<button class="member" data-target="${member.id}" aria-label="融合给${member.form??member.kind}，${label}">
    <span class="level">${member.kind} ${member.level}级</span>
    ${creature(member.kind,member)}
    <span class="tip">${icon(glyph)}${label}</span></button>`
}

export function draft(game: Game) {
  const {count,team,deck,seed} = game
  const stage = count < 3 ? 3 : count < 6 ? 6 : 10
  const current = deck[count]
  const next = deck[count+1]
  const marks = deck.map((_,index)=>`<i class="${index<count?'done':index===count?'current':''}"></i>`).join('')
  return `<section class="draft">
    <header class="board"><div class="row"><strong>第 ${count+1} / 10 只</strong>
      <span>${icon(Swords)}第 ${stage} 只后 · ${enemyName(stage,seed)}</span></div><div class="progress">${marks}</div></header>
    <div class="roster" data-size="${team.length}">
      <h2>${icon(MousePointerClick)}点队员融合</h2>
      <div class="members">${team.map(member=>card(member,current)).join('')}</div>
    </div>
    <footer class="board"><div class="row newcomer">
      ${creature(current)}<div><strong>${current}</strong><p>${icon(skills[current][0])}${skills[current][1]}</p></div>
      ${next?`<small>下一只${creature(next)}${next}</small>`:''}
    </div><button class="primary" data-target="0">${icon(Plus)}加入队伍</button></footer>
  </section>`
}

export function growth(previous: Game, game: Game, target: number) {
  const before = previous.team.find(member=>member.id===target)
  const after = game.team.find(member=>member.id===(target||game.count))!
  const kind = previous.deck[previous.count]
  const form = after.form!==before?.form ? after.form : undefined
  const discovery = form && !previous.team.some(member=>member.form===form)
  const title = form ?? (before ? preview(before,kind) : `${kind}加入队伍`)
  const detail = form ? special[form] : title==='仅加属性' ? '特性槽已满，等级和属性提升' : skills[kind][!before || before.kind===kind?1:2]
  const html = `<div class="reward ${discovery?'reveal':''}">
    ${discovery ? `<strong>${icon(Sparkles)}发现新形态</strong>`:''}
    ${creature(after.kind,after)}<h2>${icon(form?Sparkles:skills[kind][0])}${title}</h2>
    <p>${detail}</p>${discovery?`<button class="plain" data-action="next">${icon(SkipForward)}跳过演出</button>`:''}</div>`
  return {html, duration: discovery?2600:before?960:700}
}

export function result(game: Game,battle: Battle) {
  const star = game.team.find(member=>member.id===battle.star) ?? game.team[0]
  const win = battle.result==='胜利'
  const label = win?'保留阵容再挑战':'双倍材料'
  const squad = game.team.map(member=>`<span>${creature(member.kind,member)}${member.level}级</span>`).join('')
  return `<section class="result board">
    <h2>${icon(win?Trophy:Swords)}${win?'挑战成功！':battle.result==='失败'?'挑战失败':battle.result}</h2>
    <div class="star">${creature(star.kind,star)}<div><strong>${star.form??star.kind} · ${star.level}级</strong><p>${battle.fact}</p></div></div>
    <div class="squad">${squad}</div>
    <div class="journal"><strong>决战记录 · ${battle.frames.at(-1)!.time} 秒</strong>
      ${battle.highlights.map(text=>`<p>${text}</p>`).join('')||'<p>本场未触发特殊技能</p>'}</div>
    <button class="primary" data-action="same">${icon(RotateCcw)}原班再试</button>
    <button class="plain" data-action="change">${icon(Shuffle)}换十只</button>
    ${game.tutorial?'':`<button class="interest" data-action="interest">${label}（模拟）</button>`}
  </section>`
}

export function popup(title: string, body: string) {
  return `<dialog class="board"><button class="circle" aria-label="关闭" data-action="close">${icon(X)}</button>
    <h2>${title}</h2><p>${body}</p><button class="primary" data-action="close">知道了</button></dialog>`
}
