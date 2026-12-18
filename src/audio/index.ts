export type SoundEffect = '招募' | '融合' | '进化' | '命中' | '护盾' | '胜利'

type MusicVoice = {
  oscillator: OscillatorNode
  gain: GainNode
  endTimer: number
}

const MUSIC_STORAGE_KEY = 'project-ten:music-enabled'
const SOUND_STORAGE_KEY = 'project-ten:sound-enabled'
const melody = [659.25, 783.99, 987.77, 783.99, 880, 783.99, 659.25, 587.33,
  659.25, 783.99, 880, 1174.66, 1046.5, 880, 783.99, 659.25]
const bass = [130.81, 164.81, 196, 164.81, 146.83, 174.61, 220, 174.61]

let context: AudioContext | undefined
let master: GainNode | undefined
let musicGain: GainNode | undefined
let soundGain: GainNode | undefined
let musicEnabled = readPreference(MUSIC_STORAGE_KEY)
let soundEnabled = readPreference(SOUND_STORAGE_KEY)
let musicTimer = 0
let musicStep = 0
const musicVoices = new Set<MusicVoice>()
const soundTimers = new Set<number>()

function readPreference(key: string): boolean {
  try {
    return window.localStorage.getItem(key) !== 'false'
  } catch {
    return true
  }
}

function persistPreference(key: string, enabled: boolean): void {
  try {
    window.localStorage.setItem(key, String(enabled))
  } catch {
    return
  }
}

function ensureAudio(): AudioContext | undefined {
  if (typeof window === 'undefined' || !window.AudioContext) return undefined
  if (!context || context.state === 'closed') {
    try {
      context = new AudioContext()
      master = context.createGain()
      musicGain = context.createGain()
      soundGain = context.createGain()
      musicGain.connect(master)
      soundGain.connect(master)
      master.connect(context.destination)
      master.gain.value = document.hidden ? 0.12 : 1
      musicGain.gain.value = musicEnabled ? 0.16 : 0
      soundGain.gain.value = soundEnabled ? 0.75 : 0
      document.addEventListener('visibilitychange', updateBackgroundVolume)
    } catch {
      context = undefined
      return undefined
    }
  }
  if (context.state === 'suspended') void context.resume().catch(() => undefined)
  return context
}

function updateBackgroundVolume(): void {
  if (!context || !master || context.state === 'closed') return
  master.gain.setTargetAtTime(document.hidden ? 0.12 : 1, context.currentTime, 0.08)
}

function playTone(
  frequency: number,
  duration: number,
  destination: GainNode,
  waveform: OscillatorType = 'square',
  volume = 0.14,
): void {
  const audio = ensureAudio()
  if (!audio) return
  try {
    const oscillator = audio.createOscillator()
    const envelope = audio.createGain()
    const start = audio.currentTime
    oscillator.type = waveform
    oscillator.frequency.setValueAtTime(frequency, start)
    envelope.gain.setValueAtTime(0.0001, start)
    envelope.gain.exponentialRampToValueAtTime(volume, start + 0.012)
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    oscillator.connect(envelope)
    envelope.connect(destination)
    oscillator.start(start)
    oscillator.stop(start + duration + 0.02)
    oscillator.onended = () => {
      oscillator.disconnect()
      envelope.disconnect()
    }
  } catch {
    return
  }
}

function scheduleMusicNote(frequency: number, duration: number, volume: number): void {
  const audio = ensureAudio()
  const destination = musicGain
  if (!audio || !destination) return
  try {
    const oscillator = audio.createOscillator()
    const envelope = audio.createGain()
    const start = audio.currentTime
    oscillator.type = 'triangle'
    oscillator.frequency.setValueAtTime(frequency, start)
    envelope.gain.setValueAtTime(0.0001, start)
    envelope.gain.exponentialRampToValueAtTime(volume, start + 0.025)
    envelope.gain.setValueAtTime(volume, start + duration * 0.65)
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    oscillator.connect(envelope)
    envelope.connect(destination)
    oscillator.start(start)
    oscillator.stop(start + duration + 0.03)
    const voice: MusicVoice = { oscillator, gain: envelope, endTimer: 0 }
    voice.endTimer = window.setTimeout(() => {
      musicVoices.delete(voice)
      oscillator.disconnect()
      envelope.disconnect()
    }, (duration + 0.1) * 1000)
    musicVoices.add(voice)
  } catch {
    return
  }
}

function scheduleMusicStep(): void {
  if (!musicEnabled || !musicGain) return
  const index = musicStep % melody.length
  scheduleMusicNote(melody[index], 0.26, 0.19)
  if (index % 2 === 0) scheduleMusicNote(bass[(musicStep >> 1) % bass.length], 0.46, 0.09)
  musicStep += 1
  musicTimer = window.setTimeout(scheduleMusicStep, 300)
}

function stopMusic(): void {
  window.clearTimeout(musicTimer)
  musicTimer = 0
  for (const voice of musicVoices) {
    window.clearTimeout(voice.endTimer)
    try {
      voice.oscillator.stop()
    } catch {
      continue
    }
    voice.oscillator.disconnect()
    voice.gain.disconnect()
  }
  musicVoices.clear()
}

export function playMusic(): void {
  if (!musicEnabled) return
  const audio = ensureAudio()
  if (!audio || musicTimer) return
  musicStep = 0
  scheduleMusicStep()
}

export function setMusicEnabled(enabled: boolean): void {
  musicEnabled = enabled
  persistPreference(MUSIC_STORAGE_KEY, enabled)
  if (musicGain && context && context.state !== 'closed') {
    musicGain.gain.setTargetAtTime(enabled ? 0.16 : 0, context.currentTime, 0.04)
  }
  if (enabled) playMusic()
  else stopMusic()
}

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled
  persistPreference(SOUND_STORAGE_KEY, enabled)
  if (soundGain && context && context.state !== 'closed') {
    soundGain.gain.setTargetAtTime(enabled ? 0.75 : 0, context.currentTime, 0.04)
  }
  if (!enabled) {
    for (const timer of soundTimers) window.clearTimeout(timer)
    soundTimers.clear()
  }
}

export function playSound(effect: SoundEffect): void {
  if (!soundEnabled) return
  const audio = ensureAudio()
  const destination = soundGain
  if (!audio || !destination) return
  const note = (frequency: number, delay = 0, duration = 0.12, wave: OscillatorType = 'square') => {
    const timer = window.setTimeout(() => {
      soundTimers.delete(timer)
      if (soundEnabled) playTone(frequency, duration, destination, wave)
    }, delay * 1000)
    soundTimers.add(timer)
  }
  switch (effect) {
    case '招募':
      note(523.25); note(783.99, 0.08); note(1046.5, 0.16)
      break
    case '融合':
      note(392); note(523.25, 0.07); note(659.25, 0.14)
      break
    case '进化':
      note(523.25); note(659.25, 0.1); note(783.99, 0.2); note(1046.5, 0.3)
      break
    case '命中':
      note(220, 0, 0.08, 'sawtooth')
      break
    case '护盾':
      note(987.77, 0, 0.18, 'triangle'); note(1318.51, 0.08, 0.2, 'triangle')
      break
    case '胜利':
      note(523.25); note(659.25, 0.12); note(783.99, 0.24); note(1046.5, 0.36)
      break
  }
}
