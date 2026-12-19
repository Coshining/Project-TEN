export function tone(
  output: GainNode,
  start: number,
  pitch: number,
  duration: number,
  wave: OscillatorType,
  volume: number,
): void {
  const oscillator = output.context.createOscillator()
  oscillator.type = wave
  oscillator.frequency.value = 440 * 2 ** ((pitch - 69) / 12)
  const envelope = output.context.createGain()
  const end = start + duration
  envelope.gain.setValueAtTime(0, start)
  envelope.gain.linearRampToValueAtTime(volume, start + Math.min(0.012, duration / 5))
  envelope.gain.exponentialRampToValueAtTime(volume * 0.58, start + duration * 0.55)
  envelope.gain.exponentialRampToValueAtTime(0.0001, end)
  oscillator.connect(envelope).connect(output)
  oscillator.start(start)
  oscillator.stop(end)
}

export function percussion(output: GainNode) {
  const context = output.context
  const noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.16), context.sampleRate)
  const samples = noise.getChannelData(0)
  for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1

  function strike(source: AudioScheduledSourceNode, start: number, duration: number, volume: number) {
    const envelope = context.createGain()
    envelope.gain.setValueAtTime(0, start)
    envelope.gain.linearRampToValueAtTime(volume, start + 0.002)
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    envelope.connect(output)
    source.start(start)
    source.stop(start + duration)
    return envelope
  }

  function kick(start: number, duration = 0.24) {
    const drum = context.createOscillator()
    drum.frequency.setValueAtTime(170, start)
    drum.frequency.exponentialRampToValueAtTime(52, start + 0.07)
    drum.connect(strike(drum, start, duration, 0.42))
  }

  function rattle(start: number, kind: 'snare' | 'hat') {
    const source = context.createBufferSource()
    source.buffer = noise
    const filter = context.createBiquadFilter()
    const snare = kind === 'snare'
    filter.type = 'highpass'
    filter.frequency.value = snare ? 900 : 5600
    source.connect(filter).connect(strike(source, start, snare ? 0.15 : 0.06, snare ? 0.21 : 0.09))
    if (snare) tone(output, start, 55, 0.09, 'triangle', 0.13)
  }

  return { kick, rattle }
}
