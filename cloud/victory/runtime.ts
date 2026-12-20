declare const __TEN_VICTORY_TEST__: boolean
declare const process: { env: { SCF_FUNCTIONNAME?: string } }

const development = typeof __TEN_VICTORY_TEST__ !== 'undefined' && __TEN_VICTORY_TEST__ === true

export const namespace = development ? 'ten-dev' : 'ten'
export const unlimited = true

export function testEnabled(context: unknown): boolean {
  if (!development) return false
  const runtime = typeof process === 'undefined' ? undefined : process.env.SCF_FUNCTIONNAME
  const name = context && typeof context === 'object' && 'function_name' in context
    ? context.function_name : undefined
  return (runtime ?? name) === 'ten-dev' && (name ?? runtime) === 'ten-dev'
}
