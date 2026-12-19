$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)
if (!(Test-Path 'logs/node_modules/playwright-core')) {
    npm.cmd install --prefix logs --no-save --no-fund --no-audit playwright-core@1.52.0 | Tee-Object -FilePath logs/preview.log
    if ($LASTEXITCODE) { throw 'Missing preview tool' }
}
@'
import assert from 'node:assert/strict'
import {chromium} from './logs/node_modules/playwright-core/index.mjs'
const browser = await chromium.launch({channel:'msedge',headless:true})
try {
  const page = await browser.newPage({viewport:{width:360,height:760},isMobile:true})
  page.setDefaultTimeout(8000)
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto('http://127.0.0.1:5173/',{waitUntil:'networkidle'})
  const snap = async name => page.screenshot({path:`logs/${name}.png`})
  const dialog = page.locator('dialog[open]')
  const closeDialog = async () => {
    await dialog.locator('[data-action="close"]').first().click()
    await dialog.waitFor({state:'hidden'})
  }
  const checkProfiles = async () => {
    const enemy = page.locator('[data-enemy]')
    const name = (await enemy.innerText()).trim()
    assert.match(name,/^\p{Script=Han}+$/u,'Enemy button must contain only the name')
    const draft = page.locator('.draft')
    const before = await draft.innerText()
    for (const profile of ['ability','enemy','ability']) {
      const trigger = profile==='enemy' ? enemy : page.locator('[data-inspect]').first()
      await trigger.click()
      await dialog.locator(`.${profile}-profile`).waitFor()
      assert.equal((await dialog.locator('h2').innerText()).includes(name),profile==='enemy')
      await closeDialog()
      assert.equal(await draft.innerText(),before,'Draft changed after closing profile')
    }
  }
  const checkHistory = async (kind,switchStage=false) => {
    await page.locator(`.history-tools [data-history="${kind}"]`).click()
    const content = dialog.locator(`.history-${kind}`)
    await content.waitFor()
    assert.ok((await content.innerText()).trim(),`Empty history: ${kind}`)
    if (switchStage) {
      await dialog.locator('[data-stage="3"]').click()
      const first = await content.innerText()
      await dialog.locator('[data-stage="6"]').click()
      assert.notEqual(await content.innerText(),first,'Trial history did not change')
    }
    await closeDialog()
  }

  await snap('home')
  for (const setting of ['music','sound']) {
    const icon = page.locator(`[data-audio="${setting}"]`)
    const initial = await icon.getAttribute('aria-pressed')
    assert.ok(initial==='true' || initial==='false',`Missing aria-pressed: ${setting}`)
    await icon.click()
    assert.equal(await icon.getAttribute('aria-pressed'),String(initial==='false'),setting)
    await icon.click()
    assert.equal(await icon.getAttribute('aria-pressed'),initial,setting)
  }
  await page.locator('.invitation button').click()
  for(const [index,target] of [1,1,0,1,0,6,4,4,6].entries()) {
    const choice = index + 2
    const button=page.locator(`[data-target="${target}"]`)
    await button.waitFor()
    const stage = [3,6,10].find(value=>value>=choice)
    const remaining = stage - choice
    const warning = page.locator('.enemy-warning')
    assert.equal(await warning.evaluate(node=>!!node.closest('button,a,[role="button"]')),false)
    if (remaining) assert.ok((await warning.innerText()).includes(String(remaining)),`Countdown at choice ${choice}`)
    if (choice===2) await checkProfiles()
    if (choice===4) {
      await checkHistory('log')
      await checkHistory('rank')
    }
    if (choice===7) await checkHistory('log',true)
    if (choice===10) await snap('draft')
    await button.click()
    if (choice!==stage) continue
    if (choice===3) {
      const speed = page.locator('[data-action="speed"]')
      await speed.click()
      await speed.click()
      assert.match(await speed.innerText(),/3\s*\u00d7/)
      await page.locator('.enemy').waitFor()
      await snap('combat')
      await page.locator('[data-report="toggle"]').click({timeout:15000})
      await page.locator('.trial-report .log-events p').first().waitFor()
      await page.locator('.trial-report .damage-rank li').first().waitFor()
      console.log('T01: first trial finished at 3x; report visible')
    } else {
      await page.locator('[data-action="skip"]').click()
    }
    if (choice!==10) await page.locator('[data-action="continue"]').click()
  }
  await page.locator('.result').evaluate(async panel => {
    await Promise.all(panel.getAnimations().map(animation => animation.finished))
  })
  await snap('result')
  if(errors.length)throw Error(errors.join('; '))
  console.log('T01: draft, history, combat and result passed at 360px')
} finally {await browser.close()}
'@ | node --input-type=module | Tee-Object -FilePath logs/preview.log -Append
if ($LASTEXITCODE) { throw 'Preview failed' }
