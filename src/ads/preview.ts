import { freeRewards, type PartyEntry } from '../collection/protocol.js'
import type { Game } from '../game/rules.js'
import type { Modal } from '../ui/modal.js'
import { partyPreviewStatus, previewRun, victoryPreview } from './preview-run.js'

declare const __WX_AD_PREVIEW__: boolean

export const adPreview = !freeRewards && typeof __WX_AD_PREVIEW__ !== 'undefined' && __WX_AD_PREVIEW__

const partyLabels = { available: '狂欢·测试', pending: '补领·测试', claimed: '狂欢已领取' }

export function partyPreview(modal: Modal, game: Game, launch: (entry: PartyEntry) => void) {
  if (!adPreview || game.phase !== 'result') return
  return { label: partyLabels[partyPreviewStatus(game)], run: () => {
    const run = victoryPreview(game)
    if (!run) {
      modal.show('无法开始狂欢', ['未能重演本局胜利阵容，未发放测试奖励。'])
      return
    }
    if (run.status() === 'claimed') {
      modal.show('狂欢测试 · 已领取', ['本局不重复发放。可重开，或重置本局测试。'], [
        { label: '重置本局测试', run: () => {
          run.reset()
          modal.close()
        } },
      ])
      return
    }
    if (run.status() === 'available') run.watch(true)
    const entry = run.redeem()
    if (!entry) {
      modal.show('狂欢测试', ['模拟完播未能领取狂欢，请稍后重试。'])
      return
    }
    launch(entry)
  } }
}

export function showAdPreview(modal: Modal, game: Game, launch: (entry: PartyEntry) => void): void {
  if (!adPreview) return
  const run = previewRun(game)
  if (!run) {
    modal.show('广告测试', ['未能重演通关阵容，未发放测试奖励。'])
    return
  }

  const source = run.sample ? '使用 T01 示例通关队伍，非本局阵容。' : '使用本局通关队伍。'
  const back = { label: '返回测试', run: () => menu() }
  const reset = { label: '重置测试', run: () => {
    run.reset()
    menu('已重置本局奖励和待补领记录。')
  } }

  const menu = (notice?: string): void => {
    const status = { available: '可测试', pending: '待补领', claimed: '已领取' }
    modal.show('广告测试 · 本机', [
      notice ?? '只模拟视频，不播放广告，不改存档。',
      source,
      `狂欢：${status[run.status()]}`,
    ], [
      { label: run.sample ? '示例狂欢' : '狂欢模式', run: choose },
      reset,
    ])
  }

  const redeem = (): void => {
    const result = run.redeem()
    if (!result) {
      menu('本次未发奖，请检查领取状态。')
    } else {
      modal.close()
      launch(result)
    }
  }

  const pending = (): void => {
    modal.show('模拟断线 · 待补领', [
      '已完播，狂欢资格尚未到账。',
      '模拟恢复连接后可补领，无需再看。',
    ], [{ label: '恢复并补领', run: redeem }, back])
  }

  const choose = (): void => {
    const status = run.status()
    if (status === 'pending') return pending()
    if (status === 'claimed') {
      modal.show('狂欢模式 · 已领取', ['本局不重复发放，重置后可再试。'], [back, reset])
      return
    }
    const skip = (exit: boolean): void => {
      if (exit) run.watch(false)
      modal.show(exit ? '中途退出' : '广告无填充', [
        exit ? '未完整观看，不发额外奖励。' : '暂无可用视频，可稍后重试。',
        '未消耗狂欢资格。',
      ], [{ label: '重新模拟', run: choose }, back])
    }
    const finish = (offline: boolean): void => {
      run.watch(true)
      if (run.status() !== 'pending') return menu('未获得测试资格，本次未发奖。')
      if (offline) pending()
      else redeem()
    }
    modal.show('狂欢模式 · 模拟', [
      source,
      '完播直接进入狂欢，额外发放五只。',
      '仅模拟，随时关闭不影响基础奖励。',
    ], [
      { label: '模拟完播', run: () => finish(false) },
      { label: '中途退出', run: () => skip(true) },
      { label: '无填充', run: () => skip(false) },
      { label: '断线补领', run: () => finish(true) },
      back,
    ])
  }

  menu()
}
