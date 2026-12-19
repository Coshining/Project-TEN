import { percussion, sampleRate, tone } from './synth'

export type Scene = 'draft' | 'trial' | 'boss'

type Phrase = [number, number, number, number, number, number, number, number]
type Bar = [root: number, third: 3 | 4, melody: Phrase]
type Score = { bpm: number; bars: Bar[] }

const scores: Record<Scene, Score> = {
  draft: {
    bpm: 96,
    bars: [
      [43, 4, [71, 74, 79, 0, 76, 74, 71, 0]],
      [48, 4, [72, 0, 76, 79, 81, 0, 79, 76]],
      [40, 3, [71, 74, 76, 0, 79, 76, 74, 71]],
      [38, 4, [69, 0, 74, 0, 0, 69, 71, 69]],
      [43, 4, [71, 74, 79, 0, 83, 81, 79, 0]],
      [48, 4, [76, 79, 81, 79, 76, 0, 72, 0]],
      [38, 4, [74, 0, 78, 81, 79, 78, 76, 74]],
      [43, 4, [71, 69, 67, 0, 0, 0, 69, 74]],
    ],
  },
  trial: {
    bpm: 132,
    bars: [
      [38, 3, [62, 0, 69, 65, 0, 62, 65, 69]],
      [34, 4, [70, 0, 65, 0, 62, 65, 0, 70]],
      [41, 4, [69, 72, 0, 69, 65, 0, 69, 72]],
      [36, 4, [67, 0, 0, 64, 67, 0, 72, 0]],
      [38, 3, [74, 0, 69, 65, 0, 69, 74, 77]],
      [34, 4, [77, 0, 74, 70, 0, 65, 70, 74]],
      [36, 4, [76, 72, 67, 0, 72, 0, 74, 76]],
      [33, 4, [73, 0, 69, 0, 64, 69, 73, 0]],
    ],
  },
  boss: {
    bpm: 152,
    bars: [
      [38, 3, [74, 74, 81, 77, 0, 74, 77, 81]],
      [39, 4, [82, 0, 79, 75, 82, 79, 75, 0]],
      [38, 3, [81, 77, 74, 0, 69, 74, 77, 81]],
      [33, 4, [85, 0, 81, 76, 73, 76, 81, 0]],
      [34, 4, [82, 82, 77, 74, 0, 77, 82, 86]],
      [31, 3, [86, 0, 82, 79, 74, 79, 82, 0]],
      [39, 4, [75, 79, 82, 87, 86, 82, 79, 75]],
      [33, 4, [76, 73, 69, 73, 76, 81, 85, 0]],
    ],
  },
}

function meadow(output: Float32Array, bar: Bar, time: number, beat: number): void {
  const [root, third, melody] = bar
  melody.forEach((pitch, step) => {
    const upbeat = step % 2 === 1
    const start = time + (step / 2 + (upbeat ? 0.07 : 0)) * beat
    if (!upbeat) {
      tone(output, start, root + (step === 4 ? 7 : 0), beat * 0.72, 'triangle', 0.16)
    } else {
      tone(output, start, root + 12 + third, beat * 0.34, 'triangle', 0.065)
      tone(output, start, root + 19, beat * 0.34, 'sine', 0.07)
    }
    if (!pitch) return
    const length = melody[step + 1] === 0 ? 0.8 : upbeat ? 0.38 : 0.5
    tone(output, start, pitch, beat * length, 'triangle', 0.18)
    tone(output, start, pitch + 12, beat * 0.22, 'sine', 0.04)
  })
}

function battle(output: Float32Array, beat: number, boss: boolean) {
  const drums = percussion(output)
  const kicks = boss ? [0, 1, 3, 4, 6] : [0, 3, 4]
  return ([root, third, melody]: Bar, bar: number): void => {
    const arpeggio = [root + 12, root + 19, root + 12 + third, root + 24]
    melody.forEach((pitch, step) => {
      const start = (bar * 4 + step / 2) * beat
      if (kicks.includes(step)) drums.kick(start)
      if (step === 2 || step === 6 || (bar % 4 === 3 && step === 7)) drums.rattle(start, 'snare')
      if (step % 2 || boss) drums.rattle(start, 'hat')
      if (boss) {
        const offbeat = start + beat / 4
        tone(output, offbeat, arpeggio[step % 4], beat * 0.22, 'sawtooth', 0.065)
        if (step === 7 && bar % 2) drums.kick(offbeat, beat / 4)
      }
      const bass = root + (step % 4 === 3 ? 7 : 0)
      tone(output, start, bass, beat * 0.44, 'triangle', 0.2)
      if (!pitch) return
      const length = melody[step + 1] === 0 ? 0.84 : 0.43
      tone(output, start, pitch, beat * length, boss ? 'sawtooth' : 'square', 0.085)
      if (boss) tone(output, start, pitch - 12, beat * length, 'triangle', 0.105)
    })
  }
}

export async function renderLoop(scene: Scene, current: () => boolean): Promise<Float32Array | undefined> {
  const { bpm, bars } = scores[scene]
  const beat = 60 / bpm
  const output = new Float32Array(Math.round(sampleRate * beat * 4 * bars.length))
  const arrange = scene === 'draft'
    ? (bar: Bar, index: number) => meadow(output, bar, index * 4 * beat, beat)
    : battle(output, beat, scene === 'boss')
  for (const [index, bar] of bars.entries()) {
    await new Promise<void>(resolve => setTimeout(resolve, 0))
    if (!current()) return undefined
    arrange(bar, index)
  }
  return output
}
