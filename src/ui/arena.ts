import { SkipForward, Timer } from 'lucide'
import { playSound } from '../audio'
import type { Battle, Frame } from '../combat'
import type { Game } from '../game'
import type { Stage } from '../game/model'
import { icon, stageTitle } from './screens'
import { playback } from './battle/playback'
import { formation, mount, refresh, type Actor } from './battle/actors'
import { attacks } from './battle/attacks'
import { Motion } from './battle/motion'
import { reactions } from './battle/reactions'
import './battle/arena.css'
import './battle/effects.css'

function sound(frame: Frame) {
  if (frame.effects.some(effect => effect.kind === 'shield' || effect.granted)) playSound('护盾')
  else if (frame.attackers.length) playSound('命中')
}

export function play(root: HTMLElement, game: Game, battle: Battle, onFinish: (battle: Battle) => void) {
  const foe = battle.frames[0].units.find(unit => unit.side === 'enemy')!
  root.innerHTML = `<section class="arena">
    <header class="battle-hud">
      <div class="battle-title"><span>${stageTitle(game.count as Stage)}</span>
        <h2 class="boss-name">${foe.name}</h2><span>${icon(Timer)}<time></time></span></div>
      <div class="life boss-life"><i></i><strong class="boss-vital"></strong></div>
    </header>
    <div class="battle-ground"></div>
    <div class="fight-controls"><button class="plain" data-action="speed">1× 加速</button>
      <button class="plain" data-action="skip">${icon(SkipForward)}跳过战斗</button></div>
  </section>`
  const ground = root.querySelector<HTMLElement>('.battle-ground')!
  const time = root.querySelector('time')!
  const bar = root.querySelector<HTMLElement>('.boss-life i')!
  const vitality = root.querySelector('.boss-vital')!
  const positions = formation(ground, battle.frames)
  const actors = new Map<number, Actor>()
  const retired = new Set<number>()
  let motion: Motion | undefined

  playback(root, battle, (frame, speed) => {
    motion?.clear()
    motion = new Motion(speed)
    time.textContent = `${Math.max(0, Math.ceil(battle.limit - frame.time))} 秒`
    for (const unit of frame.units) {
      if (retired.has(unit.id)) continue
      let actor = actors.get(unit.id)
      if (!actor) {
        if (!unit.hp) continue
        actor = mount(ground, unit, game.team, positions.get(unit.id))
        actors.set(unit.id, actor)
      }
      refresh(actor, unit)
      if (unit.side === 'enemy') {
        bar.style.transform = `scaleX(${unit.hp / unit.maxHp})`
        vitality.textContent = `${unit.hp} / ${unit.maxHp}`
      }
    }
    const impact = attacks(motion, frame, actors, actors.get(foe.id)!)
    reactions(motion, frame, actors, impact)
    for (const [id, actor] of actors) {
      if (actor.unit.hp) continue
      retired.add(id)
      actors.delete(id)
    }
    sound(frame)
  }, () => {
    motion?.clear()
    onFinish(battle)
  })
}
