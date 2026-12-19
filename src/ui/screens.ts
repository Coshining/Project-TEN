import { createElement, CircleHelp, Egg, Heart, Info, Music2, MousePointerClick, PawPrint, Plus, RotateCcw,
  Shield, Shuffle, SkipForward, Sparkles, Swords, Trophy, Zap, X, Rabbit, PackageOpen, type IconNode } from 'lucide'
import { creature } from '../art/creatures'
import { parcel } from '../art/parcel'
import { enemyInfo, type Battle } from '../combat'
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
const traitLabel: Record<Species, string> = { 鸡:'孵化',猪:'生命',龟:'护甲',蜂:'连击',狼:'狂暴',兔:'分身' }
const innateLabel:Record<Species,string> = { 鸡:'孵化',猪:'多血',龟:'护盾',蜂:'攻速',狼:'狂暴',兔:'分身' }
const friends: Species[] = ['狼','兔','鸡','龟','猪','蜂']

export function enemyDialog(seed: number, stage: Stage) {
  const enemy=enemyInfo(stage,seed)
  return popup(`${enemy.name} · 情报`,
    `<div class="enemy-profile"><span>${creature('怪')}</span><p>${stageTitle(stage)} · ${enemy.ability}</p>
    <p><strong>生命</strong> ${enemy.hp}　<strong>攻击</strong> ${enemy.attack}</p>
    <p>每 ${enemy.interval} 秒行动一次 · 战斗上限 ${enemy.limit} 秒</p></div>`)
}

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

export function audioSettings() {
  const music=readAudioPreference('project-ten:music-enabled')
  const sound=readAudioPreference('project-ten:sound-enabled')
  return `<div class="audio-settings"><button data-audio="music" aria-pressed="${music}">${icon(Music2)}${music?'音乐开':'音乐关'}</button>
    <button data-audio="sound" aria-pressed="${sound}">${icon(Sparkles)}${sound?'音效开':'音效关'}</button></div>`
}

function readAudioPreference(key:string) {
  try { return localStorage.getItem(key)!=='false' } catch { return true }
}

export function stageTitle(stage: Stage) {
  return stage===3?'第一次试炼':stage===6?'第二次试炼':'最终决战'
}

function card(member: Member, current: Species) {
  const label = preview(member,current)
  const glyph = label === '仅加属性' ? Plus : skills[current][0]
  const extras = Object.entries(member.traits).filter(([,rank])=>rank)
  const tags = [{name:innateLabel[member.kind],rank:member.innate},...extras.map(([kind,rank])=>({name:traitLabel[kind as Species],rank:rank??0}))]
  const visible = tags.slice(0,2)
  return `<div class="member-wrap"><div class="ability-chips" aria-label="${tags.map(tag=>`${tag.name}${tag.rank>1?tag.rank:''}`).join('、')}">
      ${visible.map((tag,index)=>`<span class="ability-tag ${index===0?'innate':''}">${tag.name}${tag.rank>1?tag.rank:''}</span>`).join('')}
      ${tags.length>visible.length?`<span class="ability-more">+${tags.length-visible.length}</span>`:''}</div>
    <button class="member" data-target="${member.id}" aria-label="融合给${member.form??member.kind}，${label}">
      <span class="level">${member.kind} ${member.level}级</span>${creature(member.kind,member)}
      <span class="tip">${icon(glyph)}${label}</span></button>
    <button class="inspect" data-inspect="${member.id}" aria-label="查看${member.kind}队员能力">${icon(Info)}</button></div>`
}

export function draft(game: Game,reports:BattleReportData[] = []) {
  const {count,team,deck,seed} = game
  const stage: Stage = count < 3 ? 3 : count < 6 ? 6 : 10
  const remaining=stage-count-1
  const encounter=enemyInfo(stage,seed)
  const warning=remaining>0?`还需 ${remaining} 次选择后`:'本只分配后'
  const current = deck[count]
  const next = deck[count+1]
  const marks = deck.map((_,index)=>`<i class="${index<count?'done':index===count?'current':''}"></i>`).join('')
  return `<section class="draft">
    <header class="board"><div class="row"><strong>第 ${count+1} / 10 只</strong>
      <button class="enemy-link" data-enemy="${stage}">${icon(Swords)}${warning} · ${encounter.name}</button></div><div class="progress">${marks}</div></header>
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

export type BattleReportData={stage:Stage;battle:Battle}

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
    <p>${detail}</p><button class="plain" data-action="next">${icon(SkipForward)}${discovery?'跳过演出':'继续'}</button></div>`
  return {html, duration: discovery?2600:before?960:700}
}

export function result(game: Game,battle: Battle,reports:BattleReportData[] = []) {
  const star = game.team.find(member=>member.id===battle.star) ?? game.team[0]
  const win = battle.result==='胜利'
  const label = win?'保留阵容再挑战':'双倍材料'
  const squad = game.team.map(member=>`<span>${creature(member.kind,member)}${member.level}级</span>`).join('')
  return `<section class="result board">
    <h2>${icon(win?Trophy:Swords)}${win?'挑战成功！':battle.result==='失败'?'挑战失败':battle.result}</h2>
    <div class="star">${creature(star.kind,star)}<div><strong>${star.form??star.kind} · ${star.level}级</strong><p>${battle.fact}</p></div></div>
    <div class="squad">${squad}</div>
    ${reports.map(report=>battleReport(report.battle,stageTitle(report.stage))).join('')}
    ${battleReport(battle,'决战')}
    <button class="primary" data-action="same">${icon(RotateCcw)}原班再试</button>
    <button class="plain" data-action="change">${icon(Shuffle)}换十只</button>
    ${game.tutorial?'':`<button class="interest" data-action="interest">${label}（模拟）</button>`}
  </section>`
}

export function battleReport(battle: Battle,title: string) {
  const entries=battle.frames.flatMap(frame=>frame.events.map(text=>`<p><time>${frame.time}秒</time>${text}</p>`))
  const ranking=[...battle.damages].sort((first,second)=>second.damage-first.damage)
  return `<details class="journal"><summary><strong>${title}记录 · ${battle.frames.at(-1)!.time} 秒</strong><span>详情与伤害榜</span></summary>
    <ol class="damage-rank">${ranking.map(item=>`<li><span>${creature(item.kind)}<b>${item.name}</b></span><strong>${item.damage} 点</strong></li>`).join('')||'<li>本场没有造成伤害</li>'}</ol>
    <div class="log-events">${entries.join('')||'<p>本场没有战斗事件</p>'}</div></details>`
}

export function abilityDialog(member: Member) {
  const traits=Object.entries(member.traits).filter(([,rank])=>rank)
  const lines=[{kind:member.kind,rank:member.innate,label:innateLabel[member.kind],description:skills[member.kind][1]},...traits.map(([kind,rank])=>({kind:kind as Species,rank:rank??0,label:traitLabel[kind as Species],description:skills[kind as Species][2]}))]
  const skillsText=lines.map(({kind,rank,label,description})=>`<p><strong>${label}${rank>1?` ${rank}级`:''}</strong>　${description}</p>`).join('')
  return popup(`${member.form??member.kind} · ${member.level}级`,
    `<div class="ability-profile">${creature(member.kind,member)}${skillsText}${member.form?`<p><strong>特殊形态</strong>　${special[member.form]}</p>`:''}</div>`)
}

export function popup(title: string, body: string) {
  return `<dialog class="board"><button class="circle" aria-label="关闭" data-action="close">${icon(X)}</button>
    <h2>${title}</h2><div class="dialog-body">${body}</div><button class="primary" data-action="close">知道了</button></dialog>`
}
