import type { Species, Member } from '../game/model'
import {
  cream, crown, cuirass, ears, face, fangs, flightArmor, glint, hatchling, ink, line,
  mantle, mittens, oval, paint, pair, paws, place, shape, shell, snout, twinShields, wings,
} from './parts'

const chick =
  pair(shape('#ff912d', 'M30 82Q18 83 23 89C16 94 25 98 33 96Q45 95 39 83Z', 3.1) +
    line('M28 95l2-3M34 95l1-3', 1.7)) +
  shape('#f54536', 'M41 25C29 21 24 8 39 11C41 0 56 0 57 12C69 3 76 18 60 25Z') +
  paint('#c82d31', 'M34 17Q46 20 67 15L60 23L41 23Z') +
  line('M44 10Q47 6 50 8', 2.7, '#ffac83') +
  shape('#ffda22', 'M50 18C74 18 87 36 89 57C93 81 74 91 50 91C24 91 7 80 11 56C14 32 28 18 50 18Z') +
  paint('#ffb01a', 'M14 68C27 88 81 82 85 46C96 98 23 100 14 68') +
  paint('#ffec54', 'M18 46C23 22 52 12 71 28C49 21 44 43 18 46') +
  line('M26 35Q30 30 36 28', 4.1, '#fff899') + oval(cream, 41, 26, 1.8) +
  paint('#fff3a3', 'M25 78C30 58 70 57 75 78C66 91 34 91 25 78') +
  pair(shape('#ffd127', 'M15 54C4 56 0 70 6 74Q12 78 20 69', 3.2) +
    paint('#ffad16', 'M6 67Q10 73 17 67Q9 78 6 71Z') + line('M9 64l2-3', 2, '#fff789')) +
  face(47, 16) +
  shape('#ff7823', 'M41 55Q50 72 59 55Z', 2.6) +
  shape('#ff9d22', 'M40 54Q49 42 60 54Q50 60 40 54Z', 2.7) +
  line('M46 52l3-1', 1.9, '#ffe875') + line('M44 72l3 3M54 72l-2 3', 2, '#ffd25e')

const pig =
  line('M80 68C96 82 98 59 90 63S94 77 97 59', 5.7) +
  line('M80 68C96 82 98 59 90 63S94 77 97 59', 2.35, '#ff96a3') +
  pair(shape('#a45e55', 'M22 79L22 91Q30 101 40 94L42 83Z', 3) + line('M31 92l-1 4')) +
  shape('#ffb1b9', 'M50 14C78 14 90 35 91 59C93 82 77 91 50 91S7 81 9 59C10 36 22 14 50 14Z') +
  paint('#f77e92', 'M11 65C23 85 79 85 87 43C102 103 15 98 11 65') +
  paint('#ffccd0', 'M22 36Q38 5 69 22Q43 20 36 31Q31 36 22 36') +
  pair(shape('#ff98a7', 'M35 18C29 8 12 4 6 12C2 17 5 37 11 39Q17 41 24 25', 3.3) +
    paint('#ed617b', 'M10 35Q8 19 17 17Q24 17 26 21Q21 22 17 30Q13 36 10 35') +
    line('M10 15Q13 11 20 12', 2.7, '#ffd2cf')) +
  line('M39 23Q44 21 48 22', 3.8, '#ffe9df') + oval('#ffe6da', 54, 22, 1.7) +
  oval('#ffd7ca', 50, 76, 20, 11) + mittens('#ffa6ae', '#ed7686') +
  pair(line('M20 77l3-3M25 79l2-3', 1.8, '#9f494c')) +
  face(44, 18) + place('translate(0 51)', snout) + line('M46 64Q50 67 54 64', 2.1)

const turtle =
  paws('#7ce669', '#31b86d') + shell +
  shape('#f9bb47', 'M19 59C15 76 26 92 50 92S85 76 81 59Z') +
  oval('#fff297', 50, 71, 25, 17) +
  line('M50 66V88M31 74Q50 79 69 74M34 82Q50 86 66 82', 2.1, '#d08937') +
  pair(shape('#63e879', 'M26 61C11 59 9 81 19 83Q28 85 33 71', 3.1) +
    paint('#26b470', 'M16 74Q22 82 31 71Q26 84 18 80Z') + oval('#a2f67b', 20, 70, 2.6)) +
  shape('#64e879', 'M50 8C72 8 83 22 85 41C87 60 72 68 50 68S13 60 15 41C17 22 28 8 50 8Z') +
  paint('#28c077', 'M17 45Q47 72 81 32C91 74 18 77 17 45') +
  paint('#b3fa72', 'M20 32C27 12 47 5 66 14C44 12 39 31 20 32') +
  paint('#eaffae', 'M21 52Q50 33 79 52C73 70 28 70 21 52') +
  line('M29 22L35 18', 3.8, '#f7ffc3') + oval('#f7ffc3', 41, 16, 1.8) +
  pair(oval('#26b579', 44, 28, 3.2, 2.4) + oval('#28aa71', 47, 45, 1.15, 1.5)) +
  oval('#26b579', 50, 21, 4.5, 3.5) + face(39, 16) +
  shape('#9e433c', 'M40 51Q50 54 60 51Q51 66 40 51Z', 2.6) +
  paint('#ff9a85', 'M46 55Q50 53 54 55Q50 59 46 55')

const bee =
  wings + paws('#63382c', '#422527') +
  shape('#ffca1c', 'M50 93C15 92 16 60 32 50H68C84 60 85 92 50 93Z') +
  paint('#703e2c', 'M24 67Q50 75 76 67L76 76Q50 84 24 76ZM29 83Q50 89 71 83Q50 101 29 83') +
  line('M37 81l9 1', 2.6, '#fff28b') +
  pair(shape('#643630', 'M28 57C15 57 12 76 22 78C30 81 35 71 33 65Z', 3) +
    line('M20 69l2-4', 2.8, '#b27856') + line('M41 22Q40 9 27 10', 3.8) +
    oval('#6e392c', 26, 10, 6, 6, 3.1) + oval('#ffbf78', 24.5, 8.5, 1.85)) +
  shape('#6a392b', 'M50 16C96 16 98 71 50 69C2 71 4 16 50 16Z') +
  paint('#995330', 'M22 33Q38 10 66 21Q36 20 22 33') +
  shape('#ffd530', 'M50 32C25 13 1 62 50 65C99 62 75 13 50 32Z', 2.6) +
  paint('#ffb21c', 'M22 49Q46 71 78 45C76 68 25 69 22 49') +
  line('M29 35l4-2', 2.7, '#fff998') + face(43, 13) +
  line('M44 50Q46 55 50 51Q54 55 56 50', 2.5)

const wolf =
  paws('#9ebace', '#5e819f') +
  shape('#90b4d0', 'M27 55Q10 90 50 91Q90 90 73 55Z') +
  paint('#fff5dd', 'M32 72L37 83L42 81L50 89L58 81L63 83L68 72L50 66Z') +
  mittens('#8facc5', '#597791') +
  pair(shape('#87aaca', 'M12 40C6 29 8 3 14 4Q27 5 38 23Z') +
    paint('#476784', 'M11 12L16 15L20 9L28 17L14 33Z') +
    shape('#f9ab9d', 'M15 31L16 14L29 23Z', 2.2)) +
  shape('#8aaecb', 'M13 39Q17 20 40 17L37 11Q45 10 51 15L56 10L61 17Q84 21 87 39L94 37L89 49L96 51L84 61L86 65Q50 80 14 65L16 61L4 51L11 49L6 37Z') +
  paint('#5b7e9f', 'M24 25L40 19L37 26L49 22L45 33L58 25L60 31L72 23L60 18L56 13L51 18L41 14L44 19Z') +
  paint('#fff9e6', 'M10 52Q24 47 34 50Q50 36 66 50Q76 47 90 52L79 59L82 63Q50 76 18 63L21 59Z') +
  pair(line('M29 34l5 2', 3.6, '#e4f6ff')) + face(43, 16) +
  shape('#34212a', 'M44 48Q50 45 56 48Q50 59 44 48Z', 2.2) + oval('#ffffff', 48.5, 49, 1.25) +
  line('M50 52V55Q46 61 39 56M50 55Q54 61 61 56', 2.4) + place('translate(0 57)', fangs)

const rabbit =
  ears + paws('#fffdf7', '#e5daed') +
  shape('#fffefa', 'M28 58C12 76 23 92 50 92S88 76 72 58Z') +
  paint('#e6dbea', 'M25 68L74 68Q71 79 67 81Q49 71 33 84Z') +
  mittens('#fffcf8', '#e6dbea') +
  shape('#fffefa', 'M50 25C72 25 78 33 84 46C96 67 73 74 50 74S4 67 16 46C22 33 28 25 50 25Z') +
  paint('#ece2ed', 'M15 57C22 68 72 73 84 51C94 78 15 78 15 57') +
  pair(oval('#ffb8bd', 25, 58, 7.5, 5)) + face(50, 15) +
  line('M50 58Q46 64 42 59M50 58Q54 64 58 59', 2.25) +
  shape('#f7898c', 'M46 55Q50 53 54 55Q50 63 46 55Z', 1.9) +
  shape('#ff9931', 'M43 79Q50 74 57 79L50 89Z', 2.1) +
  line('M50 77l-3-3M50 77l3-4', 2.9, '#57bb62')

const boss =
  paws('#9063ce', '#664599') +
  pair(shape('#8350bc', 'M27 57Q15 43 3 48Q9 55 5 67Q17 63 21 75Z') +
    paint('#f494b7', 'M10 53Q16 56 21 65L10 63Z')) +
  shape('#ac77ea', 'M50 14C62 14 66 19 72 23Q87 32 86 54C92 78 76 92 50 92S8 78 14 54Q13 32 28 23Q32 19 41 17L36 9Q43 8 49 12L55 6L58 15Z') +
  paint('#7547b3', 'M16 62Q45 88 84 45C93 100 20 101 16 62') +
  oval('#e7c0fa', 50, 76, 20, 12) +
  pair(shape('#ffb83a', 'M13 6Q18 18 34 21Q31 35 18 34Q7 26 13 6Z') +
    paint('#fff18b', 'M14 14Q20 22 31 23Q21 29 14 23Z') + line('M14 26Q18 26 22 20', 2.2) +
    line('M28 33L39 38', 4.4)) +
  line('M39 25l4-2', 3.4, '#e8baff') + oval('#e8baff', 49, 21, 1.6) +
  mittens('#ba8dfb', '#7e4eb9') + face(46, 16) +
  shape('#672c46', 'M38 54Q50 57 62 54Q50 74 38 54Z', 2.7) +
  paint('#ff728a', 'M45 60Q50 58 55 60Q50 65 45 60') + place('translate(0 55)', fangs)

const animals: Record<Species, string> = { 鸡: chick, 猪: pig, 龟: turtle, 蜂: bee, 狼: wolf, 兔: rabbit }

const muzzle: Record<Species, number> = { 鸡: 54, 猪: 52, 龟: 50, 蜂: 51, 狼: 53, 兔: 57 }

const clawMarks = line('M66 29l-5 6M71 30l-5 6M76 31l-5 6', 2.8, '#e3313b')
const echoes = pair(line('M11 10Q10 18 15 24M6 14L8 21', 2.8, '#6fdce4'))
const sparks = glint(90, 15, 0.85) + glint(8, 48, 0.6)

function fusion(kind: Species, member: Member): string {
  const has = (source: Species) => source !== kind && (member.traits[source] ?? 0) > 0
  const flight = member.form === '飞天铁甲鸡'
  const royal = member.form === '万鸡之王'
  const twins = member.form === '双生甲猪'
  const armored = flight || twins || has('龟')
  const winged = flight || has('蜂')
  const longEars = royal || twins || has('兔')
  const fierce = royal || has('狼')
  const nose = has('猪')
  const mouth = muzzle[kind]
  const layers: string[] = []

  if (royal) layers.push(mantle)
  if (armored) layers.push(shell)
  if (winged) layers.push(place('translate(0 -11)', wings))
  if (longEars) layers.push(echoes, ears)

  const body = [animals[kind]]
  if (nose) body.push(place(`translate(0 ${mouth})`, snout))
  if (fierce) {
    const bite = mouth + (nose || kind === '猪' ? 8 : 3)
    body.push(clawMarks, place(`translate(0 ${bite})`, fangs))
  }
  if (armored) body.push(cuirass(flight ? 'steel' : twins ? 'jade' : 'leaf'))
  if (flight) body.push(flightArmor)
  if (royal) body.push(shape('#ffcf3f', 'M40 73L50 69L60 73L50 84Z', 2.5), oval('#f14b48', 50, 75, 4))

  const scale = longEars ? 0.8 : winged || armored ? 0.86 : 1
  layers.push(place(`translate(${50 * (1 - scale)} ${98 * (1 - scale)}) scale(${scale})`, body.join('')))
  if (winged || royal) layers.push(sparks)
  if (royal) layers.push(place('translate(0 10)', crown), glint(87, 74))
  if (twins) layers.push(twinShields, glint(12, 50), glint(88, 50))
  if (has('鸡')) layers.push(twins ? place('translate(23 18) scale(.84)', hatchling) : hatchling)
  return layers.join('')
}

export function creature(kind: Species | '怪', member?: Member): string {
  const art = kind === '怪' ? boss : member ? fusion(kind, member) : animals[kind]
  return `<svg class="creature" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round">${art}</svg>`
}
