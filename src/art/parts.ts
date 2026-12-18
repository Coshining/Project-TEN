export const ink = '#462b25'
export const cream = '#fff8da'

export function shape(fill: string, path: string, width = 3.4): string {
  return `<path fill="${fill}" stroke-width="${width}" d="${path}"/>`
}

export function paint(fill: string, path: string): string {
  return `<path stroke="none" fill="${fill}" d="${path}"/>`
}

export function line(path: string, width = 2.3, color = ink): string {
  return `<path fill="none" stroke="${color}" stroke-width="${width}" d="${path}"/>`
}

export function oval(fill: string, x: number, y: number, rx: number, ry = rx, width = 0): string {
  return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke-width="${width}"/>`
}

export function place(transform: string, art: string): string {
  return `<g transform="${transform}">${art}</g>`
}

export function pair(left: string): string {
  return left + place('translate(100 0) scale(-1 1)', left)
}

function eye(x: number): string {
  return place(`translate(${x} 0)`,
    oval('#25191c', 0, 0, 5.25, 6.75) +
    paint('#82432c', 'M-3.9 2Q0 4 3.9 1.6C3.2 7-3.2 7-3.9 2') +
    oval('#fff', -1.55, -2.55, 1.95) + oval('#ffe7aa', 1.85, 2.7, 0.95))
}

export function face(y: number, spacing: number): string {
  const blush = oval('#ff9485', 0, 0, 6.3, 3.7) + line('M-2.1 .7l1-1.8M1 .9l1-1.8', 1.3, '#ffd1ac')
  return place(`translate(0 ${y})`,
    pair(place(`translate(${41 - spacing} 7.5)`, blush)) + eye(50 - spacing) + eye(50 + spacing))
}

export function paws(base: string, shade: string): string {
  return pair(
    shape(base, 'M26 80C19 83 18 94 26 96C33 98 42 96 42 87L40 82Z') +
    paint(shade, 'M22.5 90Q30 95 40 89Q38 96 29 95Q23 94 22.5 90') +
    line('M28 94l.4-2.5M33 95l.2-2.7', 1.65))
}

export function mittens(base: string, shade: string): string {
  return pair(
    shape(base, 'M20 61C12 69 15 81 23 82C31 84 37 77 33 70', 3) +
    paint(shade, 'M17 71Q23 82 32 74C31 84 16 82 17 71') +
    line('M20 70l1-2', 2.2, cream))
}

export const snout =
  oval('#ed726e', 50, 1.6, 12, 8.25, 2.75) +
  oval('#ffa4a2', 50, 0, 10.45, 6.2) +
  line('M44 -3Q48 -6 53 -4.8', 1.8, '#ffded0') +
  pair(oval('#772f32', 45.4, 1.5, 2.1, 3.2))

export const fangs = pair(shape('#fffdef', 'M39 0L46 1Q43 15 39 0Z', 2.15))

export const ears =
  shape('#fffefa', 'M28 41C19 32 9 8 20 4C32 -1 43 22 43 37Z') +
  paint('#ebdfed', 'M21 27Q29 31 40 25L42 36L29 39Z') +
  paint('#ff9ba5', 'M29 34C25 27 18 11 23 10C28 9 36 28 36 34Z') +
  line('M23 14Q24 19 27 23', 2, '#ffd1c7') +
  shape('#fffefa', 'M56 37C56 20 65 0 77 4C91 8 76 34 71 41Z') +
  paint('#ebdfed', 'M59 27Q70 31 77 24L70 39L58 36Z') +
  paint('#ff9ba5', 'M62 34C64 19 72 7 75 10C79 13 71 28 68 35Z') +
  line('M74 13L70 21', 2, '#ffd1c7')

export const wings = pair(
  shape('#89dcea', 'M28 54C8 46 1 56 5 64Q11 74 29 63Z', 3.1) +
  paint('#e5ffff', 'M6 60Q9 53 22 57Q11 57 10 63Q7 65 6 60') +
  shape('#cdf6ff', 'M29 58C17 58 1 47 3 32C5 17 25 24 32 51Z', 3.2) +
  paint('#84d3ef', 'M5 37Q12 49 26 47L28 56Q10 52 5 37') +
  line('M8 34Q8 27 14 29', 3.5, '#fff') + oval('#fff', 10, 40, 1.7) +
  line('M16 37Q20 44 27 48M13 62L24 59', 1.8, '#66b8cf'))

export const shell =
  shape('#14765b', 'M5 62C5 36 25 21 50 21S95 36 95 62C95 83 73 89 50 89S5 83 5 62Z') +
  paint('#31b867', 'M7 61Q10 21 53 23Q80 24 91 48Q69 83 7 61') +
  pair(line('M7 60L16 64L25 54L20 40L13 41M16 64L13 77', 2.6) +
    line('M10 56Q11 49 14 46', 2.4, '#aff46b'))

type Material = 'leaf' | 'steel' | 'jade'

const enamel = {
  leaf: { rim: '#ffe38a', base: '#218457', light: '#62cf68', gem: '#c5ff70' },
  steel: { rim: '#ffb72e', base: '#44668c', light: '#a4ddf5', gem: '#47f5ff' },
  jade: { rim: '#ffdb68', base: '#107773', light: '#42d8ac', gem: '#ff92aa' },
} satisfies Record<Material, Record<'rim' | 'base' | 'light' | 'gem', string>>

export function cuirass(material: Material): string {
  const { rim, base, light, gem } = enamel[material]
  return shape(rim, 'M17 65Q50 75 83 65Q82 90 50 93Q18 90 17 65Z', 3) +
    shape(base, 'M21 69Q50 79 79 69Q74 87 50 89Q26 87 21 69Z', 2) +
    pair(paint(light, 'M23 71L39 75L36 81L28 78Z') + line('M36 84L39 77L34 73', 2)) +
    shape(light, 'M38 75L50 70L62 75L60 85L50 90L40 85Z', 2.6) +
    paint(base, 'M40 79L50 85L60 79L59 84L50 88L41 84Z') +
    shape(gem, 'M50 74L56 79L50 85L44 79Z', 1.8) + line('M48 79l2-2', 1.5, '#fff')
}

export function glint(x: number, y: number, scale = 1): string {
  return place(`translate(${x} ${y}) scale(${scale})`,
    shape('#ffdf39', 'M0 -9Q1 -2 7 0Q1 2 0 9Q-1 2 -7 0Q-1 -2 0 -9Z', 2) + oval('#fff', 0, 0, 1.6))
}

export const hatchling =
  shape('#ffdb30', 'M6 84C3 77 7 70 13 70Q12 65 17 69Q23 64 21 71Q30 74 27 85Z', 2.5) +
  oval(ink, 11, 77, 1.55, 2) + oval(ink, 22, 77, 1.55, 2) +
  paint('#f07522', 'M13 79L17 77L20 79L17 81Z') +
  shape('#fffdf2', 'M4 81L10 85L16 81L21 85L28 81C30 101 4 102 4 81Z', 2.6) +
  paint('#c8e4ee', 'M6 86Q14 95 26 87C22 97 9 97 6 86')

export const crown =
  shape('#ffb62a', 'M33 27L29 8L41 15L50 3L59 15L71 8L67 27Q50 23 33 27Z', 3) +
  paint('#ffe862', 'M34 14L41 19L50 7L60 18L68 12L66 19Q48 16 35 21Z') +
  line('M34 22Q50 18 66 22', 2.4, '#fff291') +
  shape('#ee4058', 'M50 12L56 19L50 26L44 19Z', 2.2) +
  oval('#fff', 49, 17, 1.35) + pair(oval('#ffdc4b', 29, 8, 3, 3, 2.2))

export const mantle =
  shape('#c83445', 'M21 58L4 87Q50 99 96 87L79 58Z') +
  pair(paint('#ff6251', 'M23 63L9 85L16 86Z') + line('M9 85l18 3', 3.2, '#ffcf48'))

export const flightArmor = pair(
  shape('#83bbdf', 'M11 61L20 56L33 65L26 74L10 72Z', 2.7) +
  paint('#e5fcff', 'M13 62L20 58L29 65L19 62L12 68Z') +
  line('M12 69L24 71L29 66', 2.3, '#ffd54f') + oval('#ffce45', 19, 65, 2, 2, 1.4))

export const twinShields = pair(
  shape('#67ebde', 'M4 70L15 65L26 70Q26 85 15 89Q4 85 4 70Z', 2.6) +
  shape('#268ab0', 'M8 73L15 70L22 73Q21 82 15 85Q9 82 8 73Z', 1.55) +
  paint('#ecffff', 'M15 71L17 76L20 77L17 78L15 83L13 78L10 77L13 76Z') +
  line('M7 65L14 61', 2.5, '#bafffb'))
