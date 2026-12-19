export type Wave = 'sine' | 'triangle' | 'square' | 'sawtooth'

export const sampleRate = 24000

const waves: Record<Wave, (phase: number) => number> = {
  sine: phase => Math.sin(2 * Math.PI * phase),
  triangle: phase => 1 - 4 * Math.abs(phase - 0.25 - Math.floor(phase + 0.25)),
  square: phase => phase < 0.5 ? 1 : -1,
  sawtooth: phase => 2 * (phase - Math.floor(phase + 0.5)),
}

function mix(
  output: Float32Array,
  start: number,
  duration: number,
  volume: number,
  sample: (frame: number) => number,
  drum = false,
): void {
  const offset = Math.round(start * sampleRate)
  const frames = Math.min(Math.round(duration * sampleRate), output.length - offset)
  const attack = Math.round(sampleRate * (drum ? 0.002 : Math.min(0.012, duration / 5)))
  const release = drum ? attack : Math.round(frames * 0.55)
  const sustain = drum ? volume : volume * 0.58
  const decay = drum ? 1 : (sustain / volume) ** (1 / (release - attack))
  const fade = (0.0001 / sustain) ** (1 / (frames - release))
  let level = volume
  for (let frame = 0; frame < frames; frame++) {
    const gain = frame < attack ? volume * frame / attack : level
    output[offset + frame] += sample(frame) * gain
    if (frame >= attack) level *= frame < release ? decay : fade
  }
}

export function tone(
  output: Float32Array,
  start: number,
  pitch: number,
  duration: number,
  wave: Wave,
  volume: number,
): void {
  const step = 440 * 2 ** ((pitch - 69) / 12) / sampleRate
  const oscillator = waves[wave]
  mix(output, start, duration, volume, frame => {
    const phase = frame * step
    return oscillator(phase - Math.floor(phase))
  })
}

function highpass(noise: Float32Array, frequency: number): Float32Array {
  const filtered = new Float32Array(noise.length)
  const angle = 2 * Math.PI * frequency / sampleRate
  const cosine = Math.cos(angle)
  const damping = Math.sin(angle) / 2
  const scale = (1 + cosine) / 2
  let previous = 0
  let older = 0
  for (let frame = 0; frame < noise.length; frame++) {
    const input = noise[frame] - 2 * (noise[frame - 1] ?? 0) + (noise[frame - 2] ?? 0)
    const feedback = 2 * cosine * previous - (1 - damping) * older
    filtered[frame] = (scale * input + feedback) / (1 + damping)
    older = previous
    previous = filtered[frame]
  }
  return filtered
}

export function percussion(output: Float32Array) {
  const noise = new Float32Array(Math.ceil(sampleRate * 0.16))
  for (let frame = 0; frame < noise.length; frame++) noise[frame] = Math.random() * 2 - 1
  const snare = highpass(noise, 900)
  const hat = highpass(noise, 5600)

  function kick(start: number, duration = 0.24): void {
    const drop = (52 / 170) ** (1 / (sampleRate * 0.07))
    let frequency = 170
    let phase = 0
    mix(output, start, duration, 0.42, () => {
      const value = waves.sine(phase)
      phase += frequency / sampleRate
      frequency = Math.max(52, frequency * drop)
      return value
    }, true)
  }

  function rattle(start: number, kind: 'snare' | 'hat'): void {
    if (kind === 'hat') {
      mix(output, start, 0.06, 0.09, frame => hat[frame], true)
    } else {
      mix(output, start, 0.15, 0.21, frame => snare[frame], true)
      tone(output, start, 55, 0.09, 'triangle', 0.13)
    }
  }

  return { kick, rattle }
}
