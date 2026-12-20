import { economy } from '../collection/catalog.js'
import type { PartyEntry, VideoKind } from '../collection/protocol.js'
import type { Game } from '../game/rules.js'
import type { Modal } from '../ui/modal.js'
import { partyPreviewStatus, previewRun, resultPreview } from './preview-run.js'

declare const __WX_AD_PREVIEW__: boolean

export const adPreview = typeof __WX_AD_PREVIEW__ !== 'undefined' && __WX_AD_PREVIEW__

const names: Record<VideoKind, string> = { party: '狂欢模式', double: '双倍材料' }
const partyLabels = { available: '狂欢·测试', pending: '补领·测试', claimed: '狂欢已领取' }

export function partyPreview(modal: Modal, game: Game, launch: (entry: PartyEntry) => void) {
  if (!adPreview || game.phase !== 'result') return
  return { label: partyLabels[partyPreviewStatus(game)], run: () => {
    const run = resultPreview(game, true)
    if (!run) {
      modal.show('无法开始狂欢', ['未能重演本局胜利阵容，未发放测试奖励。'])
      return
    }
    if (run.status('party') === 'claimed') {
      modal.show('狂欢测试 · 已领取', ['本局不重复发放。可免费重开，或重置本局全部模拟奖励。'], [
        { label: '重置本局测试', run: () => {
          run.reset()
          modal.close()
        } },
      ])
      return
    }
    if (run.status('party') === 'available') run.watch('party', true)
    const entry = run.redeem('party')
    if (!entry || entry === 'double') {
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

  const source = run.source === 'sample' ? 'T01 同题示例通关队伍（非教学）。'
    : run.source === 'won' ? '使用本局通关队伍。' : '本局未通关，仅测试双倍材料。'
  const balance = () => `模拟材料：${run.initialMaterials} → ${run.materials}`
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
      balance(),
      `狂欢：${run.source === 'lost' ? '未解锁' : status[run.status('party')]}　双倍：${status[run.status('double')]}`,
    ], [
      ...(run.source === 'lost' ? [] : [{ label: names.party, run: () => choose('party') }]),
      { label: names.double, run: () => choose('double') },
      reset,
    ])
  }

  const redeem = (kind: VideoKind): void => {
    const before = run.materials
    const result = run.redeem(kind)
    if (!result) {
      menu('本次未发奖，请检查领取状态。')
    } else if (result === 'double') {
      modal.show('双倍材料 · 已到账', [
        `模拟材料：${before} → ${run.materials}（+${run.materials - before}）`,
        '本局只翻倍基础材料，发现奖励不变。',
        '仅供测试，不计入动物村。',
      ], [back, reset])
    } else {
      modal.close()
      launch(result)
    }
  }

  const pending = (kind: VideoKind): void => {
    modal.show('模拟断线 · 待补领', [
      `已完播，${names[kind]}尚未到账。`,
      '模拟恢复连接后可补领，无需再看。',
      balance(),
    ], [{ label: '恢复并补领', run: () => redeem(kind) }, back])
  }

  const choose = (kind: VideoKind): void => {
    const status = run.status(kind)
    if (status === 'pending') return pending(kind)
    if (status === 'claimed') {
      modal.show(`${names[kind]} · 已领取`, ['本局不重复发放，重置后可再试。', balance()], [back, reset])
      return
    }
    const skip = (exit: boolean): void => {
      if (exit) run.watch(kind, false)
      modal.show(exit ? '中途退出' : '广告无填充', [
        exit ? '未完整观看，不发额外奖励。' : '暂无可用视频，可稍后重试。',
        `模拟材料仍为 ${run.materials}，未消耗资格。`,
      ], [{ label: '重新模拟', run: () => choose(kind) }, back])
    }
    const finish = (offline: boolean): void => {
      run.watch(kind, true)
      if (run.status(kind) !== 'pending') return menu('未获得测试资格，本次未发奖。')
      if (offline) pending(kind)
      else redeem(kind)
    }
    modal.show(`${names[kind]} · 模拟`, [
      source,
      kind === 'party' ? '完播直接进入狂欢，发放 10 → 15 只。' : `完播后再领 ${economy.base} 份基础材料。`,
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
