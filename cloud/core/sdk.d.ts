declare module 'wx-server-sdk' {
  const sdk: unknown
  export default sdk
}

declare module 'node:crypto' {
  export function createHash(name: string): {
    update(value: string): { digest(format: 'hex'): string }
  }
  export function randomBytes(length: number): { toString(format: 'hex'): string }
}
