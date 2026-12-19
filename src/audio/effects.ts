import { tone } from './synth'

export type SoundEffect = '招募' | '融合' | '进化' | '命中' | '护盾' | '胜利' | '失败'

type Cue = {
  pitches: number[]
  interval: number
  duration: number
  wave: OscillatorType
}

const cues: Record<SoundEffect, Cue> = {
  招募: { pitches: [72, 79, 84], interval: 0.08, duration: 0.12, wave: 'square' },
  融合: { pitches: [67, 72, 76], interval: 0.07, duration: 0.12, wave: 'square' },
  进化: { pitches: [72, 76, 79, 84], interval: 0.1, duration: 0.16, wave: 'square' },
  命中: { pitches: [57], interval: 0, duration: 0.08, wave: 'sawtooth' },
  护盾: { pitches: [83, 88], interval: 0.08, duration: 0.2, wave: 'triangle' },
  胜利: { pitches: [74, 78, 81, 86, 90], interval: 0.105, duration: 0.23, wave: 'triangle' },
  失败: { pitches: [69, 65, 64, 62], interval: 0.15, duration: 0.27, wave: 'triangle' },
}

export function playCue(output: GainNode, effect: SoundEffect): void {
  const { pitches, interval, duration, wave } = cues[effect]
  const now = output.context.currentTime
  pitches.forEach((pitch, index) => {
    const start = now + index * interval
    tone(output, start, pitch, duration, wave, wave === 'triangle' ? 0.16 : 0.085)
    if (effect === '胜利' || effect === '失败') {
      tone(output, start, pitch - 12, duration, 'sine', 0.09)
    }
  })
}
