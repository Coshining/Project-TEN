export type CloudWait = {
  current: () => boolean
  finish: () => void
  cancel: () => void
}

type Options = {
  current?: () => boolean
  onSlow: () => void
  onLong: () => void
  onCancel: () => void
}

export function beginCloudWait(options: Options): CloudWait {
  let stopped = false
  let slow: ReturnType<typeof setTimeout> | undefined
  let long: ReturnType<typeof setTimeout> | undefined
  const current = () => !stopped && (options.current?.() ?? true)
  const clear = (): void => {
    if (slow) clearTimeout(slow)
    if (long) clearTimeout(long)
    slow = undefined
    long = undefined
  }
  const finish = (): void => {
    clear()
  }
  const cancel = (): void => {
    if (!current()) return
    stopped = true
    finish()
    options.onCancel()
  }
  slow = setTimeout(() => {
    if (current()) options.onSlow()
  }, 5000)
  long = setTimeout(() => {
    if (current()) options.onLong()
  }, 15000)
  return { current, finish, cancel }
}
