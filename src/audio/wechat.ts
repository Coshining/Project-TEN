export type Channel = 'music' | 'sound'

export interface SampleBuffer {
  copyToChannel?(samples: Float32Array, channel: number, offset: number): void
  getChannelData(channel: number): Float32Array
}

interface Volume {
  value: number
  cancelScheduledValues?(time: number): void
  setValueAtTime?(level: number, time: number): void
  linearRampToValueAtTime?(level: number, time: number): void
}

interface Output {
  disconnect(): void
}

export interface Gain extends Output {
  gain: Volume
  connect(destination: Output): void
}

export interface Source extends Output {
  buffer: SampleBuffer
  loop: boolean
  onended: (() => void) | null
  connect(destination: Gain): void
  start(when: number): void
  stop(when: number): void
}

export interface AudioEngine {
  readonly destination: Output
  readonly currentTime: number
  readonly state: 'suspended' | 'running' | 'closed' | 'interrupted'
  resume?(): Promise<void> | void
  createGain(): Gain
  createBuffer(channels: number, length: number, rate: number): SampleBuffer
  createBufferSource(): Source
}

interface WeChat {
  createWebAudioContext?(): AudioEngine
  onTouchStart?(handler: () => void): void
  onHide?(handler: () => void): void
  onShow?(handler: () => void): void
  getStorageSync?(key: string): unknown
  setStorageSync?(key: string, value: boolean): void
}

declare const wx: WeChat | undefined

export const wechat = typeof wx === 'undefined' ? undefined : wx

export function attempt<Result>(operation: () => Result): Result | undefined {
  try {
    return operation()
  } catch {
    return undefined
  }
}

function preferenceKey(channel: Channel): string {
  return `project-ten:${channel}-enabled`
}

export function readPreference(channel: Channel): boolean {
  const stored = attempt(() => wechat?.getStorageSync?.(preferenceKey(channel)))
  return stored !== false && stored !== 'false'
}

export function savePreference(channel: Channel, enabled: boolean): void {
  attempt(() => wechat?.setStorageSync?.(preferenceKey(channel), enabled))
}
