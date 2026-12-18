$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)
if (!(Test-Path 'logs/node_modules/playwright-core')) {
    npm.cmd install --prefix logs --no-save --no-fund --no-audit playwright-core@1.52.0 | Tee-Object -FilePath logs/preview.log
    if ($LASTEXITCODE) { throw 'Missing preview tool' }
}
@'
import {chromium} from './logs/node_modules/playwright-core/index.mjs'
const browser = await chromium.launch({channel:'msedge',headless:true})
try {
  const page = await browser.newPage({viewport:{width:360,height:760},isMobile:true})
  page.setDefaultTimeout(8000)
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto('http://127.0.0.1:5173/',{waitUntil:'networkidle'})
  const snap = async name => page.screenshot({path:`logs/${name}.png`})
  await snap('home')
  await page.locator('.audio-settings [data-audio="sound"]').click()
  await page.locator('.audio-settings [data-audio="sound"]').click()
  await page.locator('.invitation button').click()
  console.log('战斗倒计时:',await page.locator('[data-enemy]').innerText())
  if(!(await page.locator('[data-enemy]').innerText()).includes('1'))throw Error('敌人倒计时未显示剩余次数')
  await page.locator('[data-enemy]').click()
  await page.locator('dialog[open]').waitFor()
  console.log('敌人情报弹窗可见:',await page.locator('dialog').innerText())
  await page.locator('dialog .primary[data-action="close"]').click()
  for(const [index,target] of [1,1,0,1,0,6,4,4,6].entries()) {
    const button=page.locator(`[data-target="${target}"]`)
    await button.waitFor()
    if (index===8) await snap('draft')
    if (index===2 && !(await page.locator('[data-enemy]').innerText()).includes('2'))throw Error('选择第 4 只时敌人倒计时不正确')
    if (index===3 && !(await page.locator('[data-enemy]').innerText()).includes('1'))throw Error('选择第 5 只时敌人倒计时不正确')
    await button.click()
    if(index===1) console.log(await page.locator('.reveal').innerText())
    if(index===1) {
      await page.locator('[data-action="speed"]').waitFor()
      await page.locator('[data-action="speed"]').click()
      await page.waitForTimeout(650)
      console.log('战斗视觉反馈:',await page.locator('.enemy').innerText())
      await snap('combat')
      await page.locator('[data-action="skip"]').click()
      await page.locator('[data-action="continue"]').click()
    }
    if([4,8].includes(index)) {
      await page.locator('[data-action="skip"]').click()
      if(index===4)await page.locator('[data-action="continue"]').click()
    }
  }
  console.log(await page.locator('.result').innerText())
  await page.locator('.result .journal').first().locator('summary').click()
  await page.getByText('点我拥有', {exact:false}).count()
  if(errors.length)throw Error(errors.join('; '))
  await snap('result')
} finally {await browser.close()}
'@ | node --input-type=module | Tee-Object -FilePath logs/preview.log -Append
if ($LASTEXITCODE) { throw 'Preview failed' }
