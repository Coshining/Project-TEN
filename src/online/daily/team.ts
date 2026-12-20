import { drawCreature } from '../../art/index.js'
import { recruit } from '../../combat/rules.js'
import { innateNames, traitNames } from '../../game/growth.js'
import { species, type Member } from '../../game/model.js'
import type { ModalRow } from '../../ui/modal.js'

export function dailyTeamRows(team: Member[]): ModalRow[] {
  return team.map((member, index) => {
    const fighter = recruit(member, team)
    const skills = [
      `${innateNames[member.kind]} ${member.innate}级`,
      ...species.filter(kind => member.traits[kind]).map(kind => `${traitNames[kind]} ${member.traits[kind]}级`),
    ]
    return {
      height: 106 + skills.length * 22,
      draw(view, left, top, width) {
        view.panel(left + 2, top + 4, width - 4, 94 + skills.length * 22, '#fff1cf', 12)
        drawCreature(view.ctx, member.kind, left + 43, top + 41, 58, Object.keys(member.traits), member.form)
        view.text(`第${index + 1}位`, left + 43, top + 81, 13, '#815535', 70)
        const center = left + 86 + (width - 94) / 2
        view.text(`${member.form ?? member.kind} · ${member.level}级`, center, top + 25, 17, '#48291c', width - 100)
        view.text(`生命 ${fighter.unit.maxHp} · 攻击 ${fighter.attack}`, center, top + 51, 14, '#815535', width - 100)
        view.text(`攻击间隔 ${fighter.interval}秒`, center, top + 76, 14, '#815535', width - 100)
        skills.forEach((skill, skillIndex) => {
          view.text(skill, left + width / 2, top + 108 + skillIndex * 22, 15, '#216240', width - 20)
        })
      },
    }
  })
}
