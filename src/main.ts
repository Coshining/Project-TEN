import '@fontsource/zcool-kuaile/index.css'
import './ui/base.css'
import './ui/home.css'
import './ui/game.css'
import { meadow } from './art/meadow'
import { assign, finish, interest, load, restart } from './game'
import type { Stage } from './game/model'
import { simulate } from './combat'
import { draft, growth, home, popup, result } from './ui/screens'
import { play } from './ui/arena'

const root = document.querySelector<HTMLElement>('#game')!
root.insertAdjacentHTML('beforebegin', meadow())
const initial = load()
let game = initial.game
let transition = 0

function render() {
  clearTimeout(transition)
  transition = 0
  if (game.phase==='box') root.innerHTML = home()
  else if (game.phase==='draft') root.innerHTML = draft(game)
  else {
    const battle = simulate(game.team,game.count as Stage,game.seed)
    if (game.phase==='result') root.innerHTML = result(game,battle)
    else play(root,game,battle,()=>{
      game = finish(game,`${battle.result} · ${battle.fact}`)
      if (game.phase==='result') root.innerHTML = result(game,battle)
      else {
        root.innerHTML = `<div class="reward"><h2>试炼${battle.result}</h2><p>全员恢复，继续分配第 ${game.count+1} 只</p></div>`
        transition = window.setTimeout(render,1100)
      }
    })
  }
}

function allocate(target: number) {
  const previous = game
  game = assign(previous,previous.count,target)
  if (game===previous) return
  const feedback = growth(previous,game,target)
  root.innerHTML = feedback.html
  transition = window.setTimeout(render,feedback.duration)
}

function explain(title: string, text: string) {
  root.insertAdjacentHTML('beforeend',popup(title,text))
  const dialog = root.querySelector('dialog')!
  dialog.onclose = ()=>dialog.remove()
  dialog.showModal()
}

root.addEventListener('click', event=>{
  if (!(event.target instanceof Element)) return
  const button = event.target.closest('button')
  if (!button || !root.contains(button)) return
  const {action,target} = button.dataset
  if (action==='next') render()
  else if (transition) return
  else if (action==='close') root.querySelector('dialog')?.close()
  else if (action==='help') explain('怎么玩？','开箱后第一只自动入队。点队员，把新动物融合给它；点「加入队伍」，就多一名伙伴。<br><br>第 3、6 只后自动试炼，输赢都能继续。分配完第 10 只，挑战最终首领！')
  else if (action==='open') allocate(0)
  else if (target!==undefined) allocate(Number(target))
  else if (action==='same'||action==='change') {
    game = restart(game,action==='same')
    render()
  } else if (action==='interest') {
    interest(game)
    explain('已记录你的选择','这是模拟入口，仅记录游玩意愿。本局战果不变，不发放实际奖励。')
  }
})
render()
if (initial.notice) explain('进度提示',initial.notice)
