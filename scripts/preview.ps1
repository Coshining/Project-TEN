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
  page.on('pageerror',error=>console.log(error.message))
  await page.goto('http://127.0.0.1:5173/',{waitUntil:'networkidle'})
  const snap = async name => page.screenshot({path:`logs/${name}.png`})
  await snap('home')
  await page.locator('.invitation button').click()
  for(const [index,target] of [1,1,0,1,0,6,4,4,6].entries()) {
    const button=page.locator(`[data-target="${target}"]`)
    await button.waitFor()
    if (index===8) await snap('draft')
    await button.click()
    if(index===1) console.log(await page.locator('.reveal').innerText())
    if([1,4,8].includes(index)) await page.locator('[data-action="skip"]').click()
  }
  console.log(await page.locator('.result').innerText())
  await snap('result')
} finally {await browser.close()}
'@ | node --input-type=module | Tee-Object -FilePath logs/preview.log -Append
if ($LASTEXITCODE) { throw 'Preview failed' }
