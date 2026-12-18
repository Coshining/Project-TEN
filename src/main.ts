import '@fontsource/zcool-kuaile/index.css'
import './ui/base.css'
import './ui/home.css'
import './ui/game.css'
import { meadow } from './art/meadow'
import { assign, finish, interest, load, restart } from './game'
import type { Stage } from './game/model'
import { simulate } from './combat'
import { abilityDialog, audioSettings, draft, enemyDialog, growth, home, popup, result } from './ui/screens'
import { play } from './ui/arena'
import { playMusic, playSound, setMusicEnabled, setSoundEnabled } from './audio'
import type { BattleReportData } from './ui/screens'

const root = document.querySelector<HTMLElement>('#game')!
root.insertAdjacentHTML('beforebegin', meadow())
root.insertAdjacentHTML('afterend',audioSettings())
const initial = load()
let game = initial.game
let transition = 0
let reports:BattleReportData[]=[]

function render() {
  clearTimeout(transition)
  transition = 0
  if (game.phase==='box') root.innerHTML = home()
  else if (game.phase==='draft') root.innerHTML = draft(game,reports)
  else {
    const battle = simulate(game.team,game.count as Stage,game.seed)
    if (game.phase==='result') root.innerHTML = result(game,battle,reports)
    else play(root,game,battle,completed=>{
      const battleStage=game.count as Stage
      reports=[...reports,{stage:battleStage,battle:completed}]
      game = finish(game,`${completed.result} · ${completed.fact}`)
      if (game.phase==='result') {
        root.innerHTML = result(game,completed,reports.filter(report=>report.stage!==10))
        if(completed.result==='胜利')playSound('胜利')
      }
      else {
        root.innerHTML = `<div class="trial-result"><div class="reward"><h2>试炼${completed.result}</h2><p>已恢复全员生命，原有特性保留</p></div>
          <button class="plain" data-report="toggle" aria-expanded="false">查看战斗日志和队员伤害排行</button>
          <div class="trial-report" hidden>${battleReport(completed,battleStage===3?'第一次试炼':'第二次试炼')}</div>
          <button class="primary" data-action="continue">继续招募，第 ${game.count+1} 只</button></div>`
      }
    })
  }
}

function battleReport(battle: BattleReportData['battle'],title:string) {
  const events=battle.frames.flatMap(frame=>frame.events.map(text=>`<p><time>${frame.time} 秒</time>${text}</p>`)).join('')
  const ranking=battle.damages.map(item=>`<li>${item.name}：${item.damage} 点</li>`).join('')
  return `<details class="journal"><summary><strong>${title} · 战斗记录与伤害榜</strong></summary><ol>${ranking}</ol>${events}</details>`
}

function allocate(target: number) {
  const previous = game
  game = assign(previous,previous.count,target)
  if (game===previous) return
  const feedback = growth(previous,game,target)
  playSound(feedback.html.includes('发现新形态')?'进化':target?'融合':'招募')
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
  if (!button) return
  if (button.dataset.audio) {
    playMusic()
    const setting=button.dataset.audio
    const enabled=button.getAttribute('aria-pressed')!=='true'
    if(setting==='music')setMusicEnabled(enabled)
    else setSoundEnabled(enabled)
    button.setAttribute('aria-pressed',String(enabled))
    button.lastChild!.textContent=setting==='music'?`音乐${enabled?'开':'关'}`:`音效${enabled?'开':'关'}`
    return
  }
  if (!root.contains(button)) return
  const {action,target} = button.dataset
  if (action==='close') root.querySelector('dialog')?.close()
  else if (action==='next') render()
  else if (button.dataset.report==='toggle') {
    const panel=root.querySelector<HTMLElement>('.trial-report')
    if(panel)panel.hidden=!panel.hidden
    button.setAttribute('aria-expanded',String(panel?.hidden===false))
  }
  else if (button.closest('dialog')) return
  else if (action==='continue') render()
  else if (action==='help') explain('怎么玩？','开箱后第一只自动入队。点队员，把新动物融合给它；点「加入队伍」，就多一名伙伴。<br><br>第 3、6 只后自动试炼，输赢都能继续。分配完第 10 只，挑战最终首领！')
  else if (button.dataset.inspect) {
    const member=game.team.find(item=>item.id===Number(button.dataset.inspect))
    if (member) root.insertAdjacentHTML('beforeend',abilityDialog(member))
    root.querySelector('dialog')!.showModal()
  }
  else if (button.dataset.enemy) {
    root.insertAdjacentHTML('beforeend',enemyDialog(game.seed,Number(button.dataset.enemy) as Stage))
    root.querySelector('dialog')!.showModal()
  }
  else if (transition) return
  else if (action==='open') {playMusic();allocate(0)}
  else if (target!==undefined) {playMusic();allocate(Number(target))}
  else if (action==='same'||action==='change') {
    reports=[]
    game = restart(game,action==='same')
    render()
  } else if (action==='interest') {
    interest(game)
    explain('已记录你的选择','这是模拟入口，仅记录游玩意愿。本局战果不变，不发放实际奖励。')
  }
})
render()
if (initial.notice) explain('进度提示',initial.notice)
