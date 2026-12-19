import '@fontsource/zcool-kuaile/index.css'
import './ui/base.css'
import './ui/home.css'
import './ui/game.css'
import { meadow } from './art/meadow'
import { assign, finish, interest, load, restart } from './game'
import type { Stage } from './game/model'
import { simulate, type Battle } from './combat'
import { abilityDialog, audioSettings, draft, enemyDialog, growth, home, popup, result, stageTitle } from './ui/screens'
import { reportBody, restoreReports, trialReport, type BattleReportData } from './ui/reports'
import { play } from './ui/arena'
import { playMusic, playSound, setMusicEnabled, setSoundEnabled } from './audio'

const root = document.querySelector<HTMLElement>('#game')!
root.insertAdjacentHTML('beforebegin', meadow())
root.insertAdjacentHTML('afterend',audioSettings())
const initial = load()
let game = initial.game
let transition = 0
let reports: BattleReportData[] = restoreReports(game)

function render() {
  clearTimeout(transition)
  transition = 0
  if (game.phase==='box') root.innerHTML = home()
  else if (game.phase==='draft') root.innerHTML = draft(game,reports)
  else {
    const stage = game.count as Stage
    const battle = simulate(game.team,stage,game.seed)
    if (game.phase==='result') root.innerHTML = result(game,battle,reports)
    else play(root,game,battle,completed=>completeBattle(stage,completed))
  }
}

function completeBattle(stage: Stage, battle: Battle) {
  if (game.phase!=='battle' || game.count!==stage) return
  game = finish(game,`${battle.result} · ${battle.fact}`)
  if (stage===10) {
    root.innerHTML = result(game,battle,reports)
    if (battle.result==='胜利') playSound('胜利')
    return
  }
  reports.push({stage,battle})
  root.innerHTML = `<div class="trial-result"><div class="reward"><h2>试炼${battle.result}</h2><p>已恢复全员生命，原有特性保留</p></div>
    <button class="plain" data-report="toggle" aria-expanded="false">查看战斗日志和队员伤害排行</button>
    <div class="trial-report" hidden>${trialReport(battle,stageTitle(stage))}</div>
    <button class="primary" data-action="continue">继续招募，第 ${game.count+1} 只</button></div>`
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

function showDialog(html: string) {
  root.querySelector('dialog')?.remove()
  root.insertAdjacentHTML('beforeend',html)
  const dialog = root.querySelector('dialog')!
  dialog.onclose = ()=>dialog.remove()
  dialog.showModal()
}

function explain(title: string, text: string) {
  showDialog(popup(title,text))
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
  const {action,target,history,stage,inspect,enemy} = button.dataset
  if (action==='close') button.closest('dialog')?.close()
  else if (history==='log' || history==='rank') {
    const selected = stage==='3' || stage==='6' ? Number(stage) : undefined
    explain(history==='log'?'战斗日志':'队员伤害排行',reportBody(reports,history,selected))
  }
  else if (button.closest('dialog')) return
  else if (action==='next' || action==='continue') render()
  else if (button.dataset.report==='toggle') {
    const panel = root.querySelector<HTMLElement>('.trial-report')
    if (!panel) return
    panel.hidden = !panel.hidden
    button.setAttribute('aria-expanded',String(!panel.hidden))
  }
  else if (action==='help') explain('怎么玩？','开箱后第一只自动入队。点队员，把新动物融合给它；点「加入队伍」，就多一名伙伴。<br><br>第 3、6 只后自动试炼，输赢都能继续。分配完第 10 只，挑战最终首领！')
  else if (inspect) {
    const member = game.team.find(item=>item.id===Number(inspect))
    if (member) showDialog(abilityDialog(member,game))
  }
  else if (enemy) {
    showDialog(enemyDialog(game.seed,Number(enemy) as Stage))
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
