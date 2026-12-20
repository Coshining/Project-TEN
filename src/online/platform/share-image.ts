import type { Challenge } from '../protocol.js'
import { drawShareCard } from '../share/poster.js'

type ExportOptions = {
  width: number
  height: number
  destWidth: number
  destHeight: number
  fileType: 'png'
}

type ShareCanvas = {
  width: number
  height: number
  getContext(kind: '2d'): CanvasRenderingContext2D | null
  toTempFilePathSync?(options: ExportOptions): string
  toTempFilePath?(options: ExportOptions & {
    success: (result: { tempFilePath: string }) => void
    fail: () => void
  }): void
}

declare const wx: { createCanvas(): ShareCanvas }

function exportAsync(canvas: ShareCanvas, options: ExportOptions): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const fail = () => reject(new Error('无法导出分享图片。'))
    if (!canvas.toTempFilePath) return fail()
    const timeout = setTimeout(fail, 5000)
    canvas.toTempFilePath({
      ...options,
      success: result => {
        clearTimeout(timeout)
        const path = result?.tempFilePath
        if (typeof path === 'string' && path.trim()) resolve(path)
        else fail()
      },
      fail: () => {
        clearTimeout(timeout)
        fail()
      },
    })
  })
}

export function exportShareImage(card: Challenge): string | Promise<string> {
  const canvas = wx.createCanvas()
  const width = 1000
  const height = 800
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('无法创建分享画布。')
  drawShareCard(context, card)
  const options: ExportOptions = { width, height, destWidth: width, destHeight: height, fileType: 'png' }
  if (canvas.toTempFilePathSync) {
    try {
      const path = canvas.toTempFilePathSync(options)
      if (typeof path === 'string' && path.trim()) return path
    } catch (error) {
      if (!canvas.toTempFilePath) throw error
    }
  }
  return exportAsync(canvas, options)
}
