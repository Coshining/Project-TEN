import { SkipForward, Timer } from 'lucide'
import { playSound } from '../audio'
import { creature } from '../art/creatures'
import type { Battle, CombatEffect, Frame, Unit } from '../combat'
import type { Game } from '../game'
import type { Stage } from '../game/model'
import { icon, stageTitle } from './screens'

function fighter(game: Game, unit: Unit, frame: Frame, effects: CombatEffect[]) {
  const member = game.team.find(item=>item.id===unit.owner && unit.side==='ally')
  const label = unit.side==='enemy'?unit.name:member?`${member.kind} ${member.level}级`:unit.name
  const combat=effects.find(effect=>effect.target===unit.id)
  const action = !unit.hp?'out':frame.attackers.includes(unit.id)?'strike':''
  return `<div class="fighter ${action} ${combat?.kind==='heavy'?'impacted':''} ${combat?.kind==='shield'?'shielded':''}">
    ${creature(unit.kind,member)}
    <div class="life"><div style="width:${100*unit.hp/unit.maxHp}%"></div></div>
    <span>${label} ${unit.shield>0?`<b>盾${unit.shield}</b>`:''}</span>
    ${combat?`<strong class="damage-number ${combat.kind}" key="${frame.time}-${unit.id}">${combat.blocked?`盾 −${combat.blocked}`:''}${combat.damage?`−${combat.damage}`:combat.text}</strong>`:''}
  </div>`
}

export function play(root: HTMLElement, game: Game, battle: Battle, onFinish: (battle:Battle)=>void) {
  root.innerHTML = `<section class="arena"><header class="board row"><strong>${stageTitle(game.count as Stage)}</strong>
    <span>${icon(Timer)}<time></time></span></header>
    <div class="battle-ground"><div class="enemy"></div><div class="events" aria-live="polite"></div><div class="allies"></div></div>
    <div class="fight-controls"><button class="plain" data-action="speed">1× 加速</button>
    <button class="plain" data-action="skip">${icon(SkipForward)}跳过战斗</button></div></section>`
  const time = root.querySelector('time')!
  const enemy = root.querySelector('.enemy')!
  const allies = root.querySelector<HTMLElement>('.allies')!
  const events = root.querySelector('.events')!
  const messages: string[] = []
  let deadline=0
  let pending = 0
  let index = 0
  let speed=1
  const audioPlayed=new Set<string>()
  function effectSound(frame:Frame) {
    const audible=frame.effects.find(effect=>effect.kind==='shield')??frame.effects.find(effect=>effect.kind==='heavy')??frame.effects.find(effect=>effect.kind==='attack')
    if(audible?.kind==='shield') playSound('护盾')
    else if(audible?.kind==='heavy'||audible?.kind==='attack') playSound('命中')
    for(const effect of frame.effects) {
      const key=`${effect.kind}:${effect.source}:${effect.target}:${frame.time}`
      if(audioPlayed.has(key)) continue
      audioPlayed.add(key)
      if(effect.kind==='death'&&effect.text.includes('首领')) playSound('胜利')
    }
  }
  function tick() {
    const frame = battle.frames[index]
    time.textContent = `${Math.ceil(battle.limit-frame.time)} 秒`
    const party = frame.units.filter(unit=>unit.side==='ally' && (unit.hp>0 || unit.owner===unit.id))
    const boss = frame.units.find(unit=>unit.side==='enemy')!
    enemy.innerHTML = `<h2 class="boss-name">${boss.name}</h2><div class="enemy-portrait">${fighter(game,boss,frame,frame.effects)}</div><strong class="boss-vital">${boss.hp} / ${boss.maxHp}</strong>`
    allies.style.setProperty('--columns',String(party.length<=3?3:party.length<=10?5:Math.ceil(party.length/2)))
    allies.innerHTML = party.map(unit=>fighter(game,unit,frame,frame.effects)).join('')
    effectSound(frame)
    messages.push(...frame.events)
    events.innerHTML = messages.slice(-2).map(text=>`<span>${text}</span>`).join('')
    const next = battle.frames[++index]
    if (next) {
      const delay=(next.time-frame.time)*1000/speed
      deadline=performance.now()+delay
      pending = window.setTimeout(tick,delay)
    }
    else {
      events.textContent = battle.result
      pending = window.setTimeout(()=>onFinish(battle),800)
    }
  }
  tick()
  root.querySelector<HTMLButtonElement>('[data-action="skip"]')!.onclick = () => {
    clearTimeout(pending)
    onFinish(battle)
  }
  const speedButton=root.querySelector<HTMLButtonElement>('[data-action="speed"]')!
  speedButton.onclick=()=>{
    const nextSpeed=speed===1?2:speed===2?3:1
    const simulationRemaining=Math.max(0,deadline-performance.now())*speed
    clearTimeout(pending)
    speed=nextSpeed
    speedButton.textContent=`${speed}× 加速`
    const remaining=simulationRemaining/speed
    deadline=performance.now()+remaining
    pending=window.setTimeout(tick,remaining)
  }
}
