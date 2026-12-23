// Chụp màn hình trang đang chạy:
// node scripts/shot.mjs <cổng> <ảnh.png> "<query>" [desktop|mobile] [chờ ms]
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { chromium } from 'playwright'
const [port = '5173', out = 'shots/shot.png', query = '', dev = 'desktop', wait = '6000'] = process.argv.slice(2)
mkdirSync(dirname(out), { recursive: true })
const b = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
try {
  const m = dev === 'mobile'
  const c = await b.newContext({
    viewport: m ? { width: 390, height: 844 } : { width: 1280, height: 720 },
    hasTouch: m,
    isMobile: m,
  })
  const p = await c.newPage()
  p.on('console', (x) => {
    if (['error', 'warning'].includes(x.type()) && !/GPU stall|ReadPixels/.test(x.text())) console.log(x.type(), x.text().slice(0, 400))
  })
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message))
  await p.goto(`http://localhost:${port}/${query}`)
  await p.waitForTimeout(Number(wait))
  await p.screenshot({ path: out, timeout: 120000 })
  console.log('đã lưu', out)
} finally {
  await b.close()
}
