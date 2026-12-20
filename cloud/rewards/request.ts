import { prices } from '../../src/collection/catalog.js'
import { freeRewards } from '../../src/collection/protocol.js'
import type { CollectionRequest, Decoration, Exhibit, ProfileRequest, VillageAction } from '../../src/collection/protocol.js'
import { species } from '../../src/game/model.js'
import { requireThat, runId } from '../core/check.js'

function decoration(value: unknown): value is Decoration {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(prices, value)
}

function exhibit(value: unknown): value is Exhibit {
  return species.some(kind => kind === value) || value === '飞天铁甲鸡' || value === '双生甲猪' || value === '万鸡之王'
}

function change(input: unknown): VillageAction {
  requireThat(input && typeof input === 'object' && 'kind' in input, 'INVALID', '缺少村庄操作')
  const { kind } = input
  if (kind === 'display') {
    requireThat('slot' in input && (input.slot === 0 || input.slot === 1 || input.slot === 2), 'INVALID', '展示位无效')
    requireThat('exhibit' in input && (input.exhibit === null || exhibit(input.exhibit)), 'INVALID', '展示内容无效')
    return { kind, slot: input.slot, exhibit: input.exhibit }
  }
  requireThat('decoration' in input, 'INVALID', '缺少装饰')
  if (kind === 'decorate' && input.decoration === null) return { kind, decoration: null }
  requireThat((kind === 'buy' || kind === 'decorate') && decoration(input.decoration), 'INVALID', '装饰操作无效')
  return { kind, decoration: input.decoration }
}

function profile(event: object): ProfileRequest {
  const request: ProfileRequest = { action: 'profile' }
  if ('runId' in event) request.runId = runId(event.runId)
  if ('prepare' in event) {
    requireThat(request.runId && (event.prepare === 'double' || event.prepare === 'party'), 'INVALID', '视频预登记无效')
    request.prepare = event.prepare
  }
  if ('enterParty' in event) {
    requireThat(typeof event.enterParty === 'boolean', 'INVALID', '狂欢选项无效')
    if (event.enterParty) {
      requireThat(request.runId && !request.prepare, 'INVALID', '进入狂欢需要单独提交局号')
      request.enterParty = true
    }
  }
  return request
}

export function parseRequest(event: unknown): CollectionRequest {
  requireThat(event && typeof event === 'object' && 'action' in event, 'INVALID', '缺少收藏操作')
  const { action } = event
  if (action === 'profile') return profile(event)
  if (action === 'decorate') {
    requireThat('change' in event, 'INVALID', '缺少村庄操作')
    return { action, change: change(event.change) }
  }
  requireThat(action === 'reward' && 'kind' in event && 'runId' in event, 'INVALID', '奖励请求无效')
  const { kind } = event
  requireThat(kind === 'base' || kind === 'double' || kind === 'party', 'INVALID', '奖励类型无效')
  const id = runId(event.runId)
  if (kind === 'base') return { action, kind, runId: id }
  if (freeRewards && kind === 'double' && !('receipt' in event) && !('isEnded' in event)) {
    return { action, kind, runId: id }
  }
  requireThat('isEnded' in event && event.isEnded === true, 'FORBIDDEN', '未确认视频完播')
  requireThat('receipt' in event && typeof event.receipt === 'string' && /^[a-f0-9]{48}$/.test(event.receipt),
    'INVALID', '完播凭据无效')
  return { action, kind, runId: id, receipt: event.receipt, isEnded: true }
}
