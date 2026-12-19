import { renderCue, type SoundEffect } from './effects'
import { renderLoop, type Scene } from './score'
import { sampleRate } from './synth'
import { attempt, type AudioEngine, type Gain, type SampleBuffer, type Source } from './wechat'

type Track = {
  source: Source
  volume: Gain
  fading?: Promise<void>
}

type Request = { scene: Scene }

export class Mixer {
  private readonly master: Gain
  private readonly buffers = new Map<Scene | SoundEffect, SampleBuffer>()
  private effects?: Gain
  private requested?: Request
  private track?: Track

  constructor(private readonly context: AudioEngine) {
    this.master = context.createGain()
    this.master.connect(context.destination)
  }

  get closed(): boolean {
    return this.context.state === 'closed'
  }

  resume(force: boolean): void {
    if (force || this.context.state !== 'running') {
      void this.context.resume?.()?.catch(() => undefined)
    }
  }

  background(hidden: boolean): void {
    this.master.gain.value = hidden ? 0.12 : 1
  }

  private store(key: Scene | SoundEffect, samples: Float32Array): SampleBuffer {
    const buffer = this.context.createBuffer(1, samples.length, sampleRate)
    if (buffer.copyToChannel) buffer.copyToChannel(samples, 0, 0)
    else buffer.getChannelData(0).set(samples)
    this.buffers.set(key, buffer)
    return buffer
  }

  play(cue: SoundEffect): void {
    const buffer = this.buffers.get(cue) ?? this.store(cue, renderCue(cue))
    if (!this.effects) {
      const effects = this.context.createGain()
      effects.connect(this.master)
      this.effects = effects
    }
    const source = this.context.createBufferSource()
    source.buffer = buffer
    source.connect(this.effects)
    source.onended = () => attempt(() => source.disconnect())
    source.start(0)
  }

  muteEffects(): void {
    const effects = this.effects
    this.effects = undefined
    if (!effects) return
    attempt(() => { effects.gain.value = 0 })
    attempt(() => effects.disconnect())
  }

  select(scene?: Scene): void {
    if (!scene) {
      this.requested = undefined
      if (this.track) this.stop(this.track)
      return
    }
    if (scene === this.requested?.scene) return
    const request = { scene }
    this.requested = request
    void this.transition(request).catch(() => {
      if (this.requested === request) this.requested = undefined
    })
  }

  private async transition(request: Request): Promise<void> {
    const previous = this.track
    if (previous) previous.fading ??= this.fadeOut(previous)
    const current = () => this.requested === request
    const scene = request.scene
    let buffer = this.buffers.get(scene)
    if (!buffer) {
      const samples = await renderLoop(scene, current)
      if (!samples || !current()) return
      buffer = this.store(scene, samples)
    }
    await previous?.fading
    if (!current()) return
    const source = this.context.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const volume = this.context.createGain()
    volume.gain.value = 0
    this.ramp(volume, 0.32, 0.12)
    source.connect(volume)
    volume.connect(this.master)
    source.start(0)
    this.track = { source, volume }
  }

  private ramp(volume: Gain, level: number, seconds: number): void {
    const gain = volume.gain
    const now = this.context.currentTime
    if (gain.setValueAtTime && gain.linearRampToValueAtTime && gain.cancelScheduledValues) {
      const initial = gain.value
      gain.cancelScheduledValues(now)
      gain.setValueAtTime(initial, now)
      gain.linearRampToValueAtTime(level, now + seconds)
    } else {
      gain.value = level
    }
  }

  private async fadeOut(track: Track): Promise<void> {
    try {
      this.ramp(track.volume, 0, 0.09)
      await new Promise<void>(resolve => setTimeout(resolve, 90))
    } catch {
      return
    } finally {
      if (this.track === track) this.stop(track)
    }
  }

  private stop(track: Track): void {
    this.track = undefined
    attempt(() => track.volume.disconnect())
    attempt(() => track.source.stop(0))
    attempt(() => track.source.disconnect())
  }
}
