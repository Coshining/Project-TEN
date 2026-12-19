import { sampleRate, tone, type Wave } from './synth'

export type SoundEffect = 'join' | 'fuse' | 'evolve' | 'hit' | 'shield' | 'win' | 'lose'

type Cue = {
  pitches: number[]
  interval: number
  duration: number
  wave: Wave
}

const cues: Record<SoundEffect, Cue> = {
  join: { pitches: [72, 79, 84], interval: 0.08, duration: 0.12, wave: 'square' },
  fuse: { pitches: [67, 72, 76], interval: 0.07, duration: 0.12, wave: 'square' },
  evolve: { pitches: [72, 76, 79, 84], interval: 0.1, duration: 0.16, wave: 'square' },
  hit: { pitches: [57], interval: 0, duration: 0.08, wave: 'sawtooth' },
  shield: { pitches: [83, 88], interval: 0.08, duration: 0.2, wave: 'triangle' },
  win: { pitches: [74, 78, 81, 86, 90], interval: 0.105, duration: 0.23, wave: 'triangle' },
  lose: { pitches: [69, 65, 64, 62], interval: 0.15, duration: 0.27, wave: 'triangle' },
}

export function renderCue(effect: SoundEffect): Float32Array {
  const { pitches, interval, duration, wave } = cues[effect]
  const length = (pitches.length - 1) * interval + duration
  const output = new Float32Array(Math.ceil(length * sampleRate))
  pitches.forEach((pitch, index) => {
    const start = index * interval
    tone(output, start, pitch, duration, wave, wave === 'triangle' ? 0.16 : 0.085)
    if (effect === 'win' || effect === 'lose') {
      tone(output, start, pitch - 12, duration, 'sine', 0.09)
    }
  })
  return output
}
