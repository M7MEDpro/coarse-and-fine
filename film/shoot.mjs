// Films the shop one frame at a time on a clock that only moves when told to,
// so the footage is a true 60 frames a second however long a frame takes.
//   node film/shoot.mjs [set,set]
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createShop } from '../dev/serve.mjs'

const shop = createShop()
const from = `http://localhost:${await shop.listen()}/`
const url = 'https://coarseandfine.example/'
const only = process.argv[2]
const out = 'footage'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--font-render-hinting=none'],
})
const FRAME = 1000 / 60
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

async function set(name, { width, height, dpr, touch, time = '10:12:00' }, play) {
  if (only && !only.split(',').includes(name)) return
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: !!touch, timezoneId: 'Europe/London', locale: 'en-GB' })
  await context.clock.install({ time: new Date(`2026-12-28T${time}Z`) })
  await context.route(`${url}**`, async (r) => r.fulfill({ response: await r.fetch({ url: r.request().url().replace(url, from), maxRedirects: 0 }) }))
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => console.log(name, 'error', e.message))
  let ready = false
  // CSS transitions run on the compositor's own clock. Hold each by hand.
  const arm = () => Promise.all(page.frames().map((f) => f.evaluate(() => {
    if (window.__step) return
    const seen = new Map(), over = new WeakSet() // one that fills forwards is still listed once it has ended
    window.__step = (ms) => {
      const all = new Set([document, ...[...document.querySelectorAll('*')].map((e) => e.shadowRoot).filter(Boolean)].flatMap((r) => r.getAnimations()))
      for (const a of all) {
        if (over.has(a)) continue
        if (!seen.has(a)) { a.pause(); seen.set(a, 0) }
        const t = seen.get(a) + ms
        seen.set(a, t)
        if (t >= a.effect.getComputedTiming().endTime) { a.finish(); seen.delete(a); over.add(a) } else a.currentTime = t
      }
    }
  })))
  const load = async (path = '') => {
    ready = false
    await page.goto('about:blank')
    await page.goto(url + path)
    await page.evaluate((touch) => {
      const c = document.createElement('div')
      c.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483600;pointer-events:none;will-change:transform'
      c.innerHTML = touch
        ? '<div style="width:46px;height:46px;margin:-23px;border-radius:50%;background:#2b120833;border:1.5px solid #2b120888"></div>'
        : '<svg width="30" height="36" viewBox="0 0 30 36" style="filter:drop-shadow(0 3px 5px #0005)"><path d="M3 2v26l7-6 5 11 5-2.4-5-10.6h9z" fill="#2b1208" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg>'
      document.body.append(c)
      window.__cursor = (x, y, on) => { c.style.transform = `translate(${x}px,${y}px)`; c.style.opacity = on ? 1 : 0 }
    }, touch)
    await arm()
    ready = true
  }

  let ff = null
  let mouse = [width * 0.6, height * 0.62]
  let on = !touch
  const frame = async () => {
    await page.clock.runFor(FRAME)
    if (ready) await Promise.all([page.evaluate(([x, y, on]) => window.__cursor(x, y, on), [...mouse, on]), ...page.frames().map((f) => f.evaluate((ms) => window.__step?.(ms), FRAME))])
    if (!ff) return
    const jpg = await page.screenshot({ type: 'jpeg', quality: 96 })
    if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once('drain', r))
  }
  const hold = async (s) => { for (let i = 0; i < Math.round(s * 60); i++) await frame() }
  const roll = async (shot, f) => {
    ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', '60', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '13', '-g', '15', '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', `${out}/${name}_${shot}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] })
    const done = new Promise((r) => ff.once('close', r))
    await f()
    ff.stdin.end()
    ff = null
    await done
    console.log(name, shot)
  }
  const glide = async (x, y, s) => {
    const [a, b] = mouse
    const n = Math.round(s * 60)
    for (let i = 1; i <= n; i++) {
      const k = ease(i / n)
      mouse = [a + (x - a) * k, b + (y - b) * k + Math.sin(k * Math.PI) * -14]
      await page.mouse.move(...mouse)
      await frame()
    }
  }
  const mid = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] }
  const press = async (s = 0.08) => { await page.mouse.down(); await hold(s); await page.mouse.up() }
  /** Goes to something and clicks it, or touches it. */
  const click = async (l, s = 0.5) => {
    const p = await mid(l)
    if (touch) { mouse = p; on = true; await page.mouse.move(...p); await hold(0.06); await press(); on = false } else { await glide(...p, s); await press() }
  }
  const type = async (l, text, each = 2) => {
    await l.focus()
    for (const c of text) { await page.keyboard.type(c); for (let i = 0; i < each; i++) await frame() }
  }
  try {
    await page.clock.pauseAt(new Date(new Date(`2026-12-28T${time}Z`).getTime() + 5000))
    await play({ context, page, load, arm, roll, hold, glide, mid, press, click, type, at: (x, y) => (mouse = [x, y]) })
  } catch (e) { console.log(name, 'FAILED', e.message.slice(0, 500)) }
  await context.close()
}

const wide = { width: 1440, height: 900, dpr: 1.75 }
const phone = { width: 390, height: 844, dpr: 2.6, touch: true }
const open = async (t, path, brewer) => { await t.load(path); if (brewer) { await t.page.evaluate((b) => localStorage.setItem('coarse-and-fine:brewer', b), brewer); await t.load(path) } await t.page.waitForTimeout(900); await t.hold(2.4) }
const row = (page, id) => page.locator(`.hero-brewers .brewer:has([data-brewer="${id}"])`)

await Promise.all([
  set('home', wide, async (t) => {
    const { page, roll, hold, click, at } = t
    at(560, 640); await open(t, '', 6)
    await roll('pick', async () => { await hold(0.3); await click(row(page, 1), 0.6); await hold(2.2) })
    await roll('pour', async () => { await hold(0.15); await click(page.locator('.pick:not([hidden]) button'), 0.6); await hold(0.5); await page.waitForTimeout(150); await hold(2) })
    await roll('fix', async () => { await hold(0.2); const s = page.locator('#basket select'); await t.glide(...(await t.mid(s)), 0.45); await t.press(0.05); await s.selectOption('Moka pot, fairly fine'); await page.waitForTimeout(200); await hold(0.6); await click(page.locator('#basket [data-by="1"]'), 0.4); await page.waitForTimeout(200); await hold(1.2) })
  }),
  set('product', wide, async (t) => {
    const { page, roll, hold, click, at } = t
    at(1000, 460); await open(t, 'products/slow-sunday', 6)
    await roll('month', async () => { await hold(0.25); await click(page.locator('.way-more .way'), 0.55); await hold(0.7); await click(page.locator('.product .brewer:has([data-brewer="4"])'), 0.5); await hold(1.6) })
  }),
  set('cups', wide, async (t) => {
    const { page, roll, hold, click, at } = t
    at(300, 720); await open(t, '', 4); await page.locator('.monthly').evaluate((e) => scrollTo(0, e.offsetTop - 130)); await hold(0.8)
    const more = page.locator('.monthly [data-by="1"]')
    await roll('more', async () => { await hold(0.2); await click(more, 0.4); await hold(0.4); await click(more, 0.1); await hold(0.4); await click(more, 0.1); await hold(1.3) })
  }),
  set('brew', wide, async (t) => {
    const { page, roll, hold, click, at } = t
    at(520, 520); await open(t, 'pages/how-to-brew', 4)
    await roll('cup', async () => { for (const id of [6, 2, 1]) { await click(page.locator(`.brew .brewer:has([data-brewer="${id}"])`), 0.34); await hold(0.5) } await hold(0.6) })
  }),
  set('phone', phone, async (t) => {
    const { page, roll, hold, click } = t
    await open(t, '', 6)
    await roll('pick', async () => { await hold(0.25); await click(row(page, 4)); await hold(0.9); await click(row(page, 1)); await hold(1.8) })
    const slide = async (to, s) => { const a = await page.evaluate(() => scrollY), n = Math.round(s * 60); for (let i = 1; i <= n; i++) { const x = ease(i / n); await page.evaluate((y) => scrollTo(0, y), a + (to - a) * x); await hold(1 / 60) } }
    await roll('shelf', async () => { await slide(1850, 3); await hold(0.4) })
  }),
])
await browser.close(); await shop.close()
