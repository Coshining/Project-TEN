import type { Battle, Frame } from '../../combat'

export function playback(root: HTMLElement, battle: Battle, draw: (frame: Frame, speed: number) => void, done: () => void) {
  const control = root.querySelector<HTMLButtonElement>('[data-action="speed"]')!
  const skip = root.querySelector<HTMLButtonElement>('[data-action="skip"]')!
  let state: 'playing' | 'ending' | 'finished' = 'playing'
  let speed = 1
  let index = 0
  let deadline = 0
  let nextFrame = 0
  let settlement = 0

  function finish() {
    if (state === 'finished') return
    state = 'finished'
    clearTimeout(nextFrame)
    clearTimeout(settlement)
    done()
  }

  function schedule(milliseconds: number) {
    const delay = milliseconds / speed
    deadline = performance.now() + delay
    nextFrame = window.setTimeout(tick, delay)
  }

  function tick() {
    if (state !== 'playing') return
    const frame = battle.frames[index++]
    const next = battle.frames[index]
    draw(frame, speed)
    if (next) return schedule((next.time - frame.time) * 1000)
    state = 'ending'
    control.disabled = true
    settlement = window.setTimeout(finish, 800)
  }

  skip.onclick = finish
  control.onclick = () => {
    if (state !== 'playing') return
    const remaining = Math.max(0, deadline - performance.now()) * speed
    clearTimeout(nextFrame)
    speed = speed % 3 + 1
    control.textContent = `${speed}× 加速`
    schedule(remaining)
  }
  tick()
}
