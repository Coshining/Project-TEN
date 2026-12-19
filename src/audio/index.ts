import type { SoundEffect } from './effects'
import { Mixer } from './mixer'
import type { Scene } from './score'
import { attempt, readPreference, savePreference, wechat, type Channel } from './wechat'

export class AudioBus {
  private readonly enabled = {
    music: readPreference('music'),
    sound: readPreference('sound'),
  }
  private selected: Scene = 'draft'
  private unlocked = false
  private hidden = false
  private mixer?: Mixer

  constructor() {
    attempt(() => wechat?.onTouchStart?.(() => {
      if (this.hidden) return
      this.unlocked = true
      this.activate(false)
    }))
    attempt(() => wechat?.onHide?.(() => {
      this.hidden = true
      attempt(() => this.mixer?.background(true))
    }))
    attempt(() => wechat?.onShow?.(() => {
      this.hidden = false
      this.activate(true)
    }))
  }

  get music(): boolean {
    return this.enabled.music
  }

  get sound(): boolean {
    return this.enabled.sound
  }

  toggle(channel: Channel): void {
    this.enabled[channel] = !this.enabled[channel]
    savePreference(channel, this.enabled[channel])
    if (this.enabled[channel]) this.activate(false)
    else if (channel === 'music') this.mixer?.select(undefined)
    else this.mixer?.muteEffects()
  }

  scene(name: Scene): void {
    if (name === this.selected) return
    this.selected = name
    if (this.music) this.mixer?.select(name)
  }

  play(cue: SoundEffect): void {
    if (this.sound && !this.hidden) attempt(() => this.mixer?.play(cue))
  }

  private activate(foreground: boolean): void {
    if (!this.unlocked || this.hidden || (!this.music && !this.sound)) return
    attempt(() => {
      const needsContext = !this.mixer || this.mixer.closed
      if (needsContext) {
        this.mixer?.select(undefined)
        const context = wechat?.createWebAudioContext?.()
        if (!context || typeof context.createBuffer !== 'function' || typeof context.createBufferSource !== 'function') return
        this.mixer = new Mixer(context)
      }
      const mixer = this.mixer
      if (!mixer) return
      mixer.background(false)
      mixer.resume(foreground || needsContext)
      if (this.music) mixer.select(this.selected)
    })
  }
}
