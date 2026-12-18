import { SkipForward, Timer } from 'lucide'
import { creature } from '../art/creatures'
import type { Battle, Frame, Unit } from '../combat'
import type { Game } from '../game'
import type { Stage } from '../game/model'
import { icon, stageTitle } from './screens'

function fighter(game: Game, unit: Unit, frame: Frame) {
  const member = game.team.find(item=>item.id===unit.id && unit.side==='ally')
  const label = unit.side==='enemy'?unit.name:member?`${member.kind} ${member.level}级`:unit.name
  const action = !unit.hp?'out':frame.attackers.includes(unit.id)?'strike':''
  return `<div class="fighter ${action}">
    ${creature(unit.kind,member)}
    <div class="life"><div style="width:${100*unit.hp/unit.maxHp}%"></div></div>
    <span>${label} ${unit.shield>0?`<b>盾${unit.shield}</b>`:''}</span>
  </div>`
}

export function play(root: HTMLElement, game: Game, battle: Battle, done: ()=>void) {
  root.innerHTML = `<section class="arena"><header class="board row"><strong>${stageTitle(game.count as Stage)}</strong>
    <span>${icon(Timer)}<time></time></span></header>
    <div class="enemy"></div><div class="events" aria-live="polite"></div><div class="allies"></div>
    <button class="plain" data-action="skip">${icon(SkipForward)}跳过战斗</button></section>`
  const time = root.querySelector('time')!
  const enemy = root.querySelector('.enemy')!
  const allies = root.querySelector<HTMLElement>('.allies')!
  const events = root.querySelector('.events')!
  const messages: string[] = []
  const start = performance.now()
  let pending = 0
  let index = 0
  function tick() {
    const frame = battle.frames[index]
    time.textContent = `${Math.ceil(battle.limit-frame.time)} 秒`
    const party = frame.units.filter(unit=>unit.side==='ally' && (unit.hp>0 || unit.owner===unit.id))
    const boss = frame.units.find(unit=>unit.side==='enemy')!
    enemy.innerHTML = fighter(game,boss,frame)
    allies.style.setProperty('--columns',String(party.length<=3?3:party.length<=10?5:Math.ceil(party.length/2)))
    allies.innerHTML = party.map(unit=>fighter(game,unit,frame)).join('')
    messages.push(...frame.events)
    events.innerHTML = messages.slice(-2).map(text=>`<span>${text}</span>`).join('')
    const next = battle.frames[++index]
    if (next) pending = window.setTimeout(tick,Math.max(0,start+next.time*1000-performance.now()))
    else {
      events.textContent = battle.result
      pending = window.setTimeout(done,800)
    }
  }
  tick()
  root.querySelector('button')!.onclick = () => {
    clearTimeout(pending)
    done()
  }
}
