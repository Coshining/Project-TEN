export type Point = { left: number; top: number }

export function center(slot: HTMLElement): Point {
  const bounds = slot.getBoundingClientRect()
  return { left: bounds.left + bounds.width / 2, top: bounds.top + bounds.height / 2 }
}

export function shift(left: number, top: number) {
  return `translate(${left}px, ${top}px)`
}

export class Motion {
  readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  private readonly animations: Animation[] = []
  private readonly temporary: HTMLElement[] = []

  constructor(private readonly speed: number) {}

  run(target: Element, frames: Keyframe[], start: number, duration: number, fill: FillMode = 'none') {
    if (this.reduced) return
    const animation = target.animate(frames, {
      delay: start / this.speed, duration: duration / this.speed, fill,
    })
    this.animations.push(animation)
    return animation
  }

  layer(parent: HTMLElement, name: string) {
    const layer = document.createElement('i')
    layer.className = `battle-fx ${name}`
    layer.setAttribute('aria-hidden', 'true')
    parent.append(layer)
    this.temporary.push(layer)
    return layer
  }

  retire(slot: HTMLElement, start: number, duration: number) {
    if (this.reduced) return slot.remove()
    this.temporary.push(slot)
    const flight = this.run(slot, [
      { transform: 'none', opacity: 1 },
      { transform: 'translateY(5%) scale(1.12,.76)', opacity: 1, offset: .15 },
      { transform: 'translate(16%,-48%) scale(.76) rotate(26deg)', opacity: .84, offset: .52 },
      { transform: 'translate(44%,-95%) scale(.15) rotate(82deg)', opacity: 0 },
    ], start, duration, 'forwards')
    if (flight) flight.onfinish = () => slot.remove()
  }

  clear() {
    for (const animation of this.animations) animation.cancel()
    for (const layer of this.temporary) layer.remove()
  }
}
