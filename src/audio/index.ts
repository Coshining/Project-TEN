import { createElement, Music2, Volume2 } from 'lucide'
import { playCue, type SoundEffect } from './effects'
import { Music } from './music'
import type { Scene } from './score'
import './settings.css'

export type { SoundEffect }

type Channel = 'music' | 'sound'
type Mixer = {
  context: AudioContext
  master: GainNode
  music: Music
  sound?: GainNode
}

const enabled: Record<Channel, boolean> = { music: true, sound: true }
let scene: Scene = 'draft'
let mixer: Mixer | undefined
let controls: HTMLDivElement | undefined

function readPreference(key: string): boolean {
  try {
    return localStorage.getItem(key) !== 'false'
  } catch {
    return true
  }
}

function masterLevel(): number {
  return document.hidden ? 0.12 : 1
}

function updateVolume(): void {
  if (!mixer || mixer.context.state === 'closed') return
  mixer.master.gain.setTargetAtTime(masterLevel(), mixer.context.currentTime, 0.04)
}

function activate(): void {
  if (!enabled.music && !enabled.sound) return
  if (!mixer || mixer.context.state === 'closed') {
    try {
      const context = new AudioContext()
      const master = context.createGain()
      master.gain.value = masterLevel()
      master.connect(context.destination)
      mixer = { context, master, music: new Music(context, master) }
    } catch {
      return
    }
  }
  const { context, music } = mixer
  if (context.state !== 'running') void context.resume().catch(() => undefined)
  if (enabled.music) music.select(scene)
}

function onGesture(event: Event): void {
  if (event.target instanceof Node && controls?.contains(event.target)) return
  activate()
}

function mute(channel: Channel): void {
  if (!mixer) return
  if (channel === 'music') {
    mixer.music.mute()
  } else {
    mixer.sound?.disconnect()
    mixer.sound = undefined
  }
}

function makeButton(channel: Channel): HTMLButtonElement {
  const key = `project-ten:${channel}-enabled`
  enabled[channel] = readPreference(key)
  const button = document.createElement('button')
  button.type = 'button'
  button.dataset.audio = channel
  button.setAttribute('aria-label', channel === 'music' ? '背景音乐' : '音效')
  button.setAttribute('aria-pressed', String(enabled[channel]))
  const icon = createElement(channel === 'music' ? Music2 : Volume2)
  icon.setAttribute('aria-hidden', 'true')
  button.append(icon)
  button.addEventListener('click', () => {
    enabled[channel] = !enabled[channel]
    if (!enabled[channel]) mute(channel)
    activate()
    const value = String(enabled[channel])
    button.setAttribute('aria-pressed', value)
    try {
      localStorage.setItem(key, value)
    } catch {
      return
    }
  })
  return button
}

export function mountAudio(): void {
  const game = document.getElementById('game')
  if (!game || controls?.isConnected) return
  controls = document.createElement('div')
  controls.className = 'audio-settings'
  controls.setAttribute('role', 'group')
  controls.setAttribute('aria-label', '声音设置')
  controls.append(makeButton('music'), makeButton('sound'))
  game.after(controls)
  document.addEventListener('visibilitychange', updateVolume)
  for (const gesture of ['pointerdown', 'touchend', 'keydown', 'click']) {
    document.addEventListener(gesture, onGesture, { capture: true, passive: true })
  }
}

export function setScene(next: Scene): void {
  scene = next
  if (enabled.music) mixer?.music.select(scene)
}

export function playSound(effect: SoundEffect): void {
  if (!enabled.sound || !mixer || mixer.context.state === 'closed') return
  if (!mixer.sound) {
    mixer.sound = mixer.context.createGain()
    mixer.sound.connect(mixer.master)
  }
  playCue(mixer.sound, effect)
}
