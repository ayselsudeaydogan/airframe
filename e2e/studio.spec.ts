import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('draw, undo, redo, erase and export a PNG', async ({ page }, testInfo) => {
  await page.goto('./')
  await page.getByRole('button', { name: /Ink 02/ }).click()
  const canvas = page.locator('#paper')
  const box = (await canvas.boundingBox())!
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.4)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.6, { steps: 20 })
  await page.mouse.up()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: 'Redo' })).toBeEnabled()
  await page.getByRole('button', { name: 'Redo' }).click()
  await page.getByRole('button', { name: /Eraser/ }).click()
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5)
  await page.mouse.down(); await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.5, { steps: 4 }); await page.mouse.up()
  await page.getByRole('button', { name: 'Export PNG' }).click()
  await page.locator('#resolution').selectOption('1600')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PNG' }).click()
  const download = await downloadPromise
  const file = testInfo.outputPath('drawing.png')
  await download.saveAs(file)
  const png = await readFile(file)
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  expect(png.readUInt32BE(16)).toBe(1600)
  expect(png.readUInt32BE(20)).toBe(1100)
  await page.getByRole('button', { name: 'Clear', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).last().click()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled()
})

test('camera denial leaves the studio available', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: () => Promise.reject(new DOMException('Denied', 'NotAllowedError')) })
  })
  await page.goto('./')
  await page.getByRole('button', { name: 'Enable camera' }).click()
  await expect(page.getByRole('alert')).toContainText('permission was denied')
  await expect(page.locator('#paper')).toBeVisible()
})

test('loads the local model with a synthetic camera stream', async ({ page }) => {
  test.setTimeout(90000)
  await page.addInitScript(() => {
    const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 480
    const ctx = canvas.getContext('2d')!
    let frame = 0
    const draw = () => { ctx.fillStyle = frame++ % 2 ? '#777' : '#888'; ctx.fillRect(0, 0, 640, 480) }
    draw(); setInterval(draw, 50)
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: () => Promise.resolve(canvas.captureStream(20)) })
  })
  await page.goto('./')
  await page.getByRole('button', { name: 'Enable camera' }).click()
  await expect(page.getByRole('button', { name: 'Stop camera' })).toBeVisible({ timeout: 75000 })
  await page.getByRole('button', { name: 'Stop camera' }).click()
  await expect(page.getByRole('button', { name: 'Enable camera' })).toBeVisible()
})

test('spatial view and tracking settings', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Spatial' }).click()
  await expect(page.locator('.spatial-host canvas')).toBeVisible()
  await page.getByRole('button', { name: 'Orbit view' }).click()
  await page.getByRole('button', { name: 'Paper', exact: true }).click()
  await page.getByRole('button', { name: 'Tracking' }).click()
  await expect(page.getByRole('heading', { name: 'Hand tracking' })).toBeVisible()
})

test.describe('touch layout', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('selects brushes and draws on mobile', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('button', { name: /Ribbon 03/ }).tap()
    const box = (await page.locator('#paper').boundingBox())!
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled()
  })
})
