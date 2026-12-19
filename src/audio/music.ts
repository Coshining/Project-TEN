import { renderLoop, type Scene } from './score'

const loops = new Map<Scene, Promise<AudioBuffer>>()

function getLoop(scene: Scene): Promise<AudioBuffer> {
  const cached = loops.get(scene)
  if (cached) return cached
  const rendering = renderLoop(scene).catch(error => {
    loops.delete(scene)
    throw error
  })
  loops.set(scene, rendering)
  return rendering
}

type Track = { source: AudioBufferSourceNode; volume: GainNode; fading: boolean }

export class Music {
  private requested?: Scene
  private track?: Track

  constructor(private readonly context: AudioContext, private readonly output: GainNode) {}

  select(scene: Scene): void {
    if (this.requested === scene) return
    this.requested = scene
    const track = this.track
    if (track && !track.fading) {
      track.fading = true
      const now = this.context.currentTime
      const gain = track.volume.gain
      const level = gain.value
      gain.cancelScheduledValues(now)
      gain.setValueAtTime(level, now)
      gain.linearRampToValueAtTime(0, now + 0.09)
      track.source.stop(now + 0.09)
    }
    void getLoop(scene).then(buffer => {
      if (this.requested === scene && !this.track) this.start(buffer)
    }).catch(() => {
      if (this.requested === scene) this.requested = undefined
    })
  }

  mute(): void {
    this.requested = undefined
    const track = this.track
    if (!track) return
    this.track = undefined
    track.source.onended = null
    track.volume.disconnect()
    track.source.stop()
  }

  private start(buffer: AudioBuffer): void {
    const source = this.context.createBufferSource()
    const volume = this.context.createGain()
    source.buffer = buffer
    source.loop = true
    const now = this.context.currentTime
    volume.gain.setValueAtTime(0, now)
    volume.gain.linearRampToValueAtTime(0.32, now + 0.12)
    source.connect(volume).connect(this.output)
    source.onended = () => {
      volume.disconnect()
      if (this.track?.source !== source) return
      this.track = undefined
      const next = this.requested
      this.requested = undefined
      if (next) this.select(next)
    }
    source.start(now)
    this.track = { source, volume, fading: false }
  }
}
