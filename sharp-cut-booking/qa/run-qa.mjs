import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import os from 'node:os'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const DIST = path.join(ROOT, 'dist')
const OUT = path.join(ROOT, 'qa', 'dual-theme')

fs.mkdirSync(OUT, { recursive: true })

const CHROME_CANDIDATES = [
  'C:\\Users\\hamza\\AppData\\Local\\ms-playwright\\chromium-1260\\chrome-win64\\chrome.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
]

const CHROME_PATH = CHROME_CANDIDATES.find((p) => fs.existsSync(p))
if (!CHROME_PATH) throw new Error('No Chromium/Chrome/Edge executable found.')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0]
      let filePath = path.join(DIST, urlPath === '/' ? 'index.html' : urlPath)
      if (!filePath.startsWith(DIST)) {
        res.writeHead(403); res.end('Forbidden'); return
      }
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST, 'index.html')
      }
      const ext = path.extname(filePath).toLowerCase()
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' })
      fs.createReadStream(filePath).pipe(res)
    })
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, url: `http://127.0.0.1:${server.address().port}` })
    })
  })
}

async function launchChrome() {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sharpcut-qa2-'))
  const proc = spawn(
    CHROME_PATH,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--disable-extensions',
      '--no-first-run',
      '--no-default-browser-check',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  )

  const wsUrl = await new Promise((resolve, reject) => {
    let buffer = ''
    const timer = setTimeout(() => reject(new Error(`Chrome startup timeout: ${buffer}`)), 15000)
    const onData = (chunk) => {
      buffer += chunk.toString()
      const m = buffer.match(/DevTools listening on (ws:\/\/[^\s\r\n]+)/)
      if (m) { clearTimeout(timer); resolve(m[1]) }
    }
    proc.stderr.on('data', onData)
    proc.stdout.on('data', onData)
    proc.on('exit', (code) => { clearTimeout(timer); reject(new Error(`Chrome exit ${code}: ${buffer}`)) })
  })

  return {
    proc,
    wsUrl,
    close: async () => {
      try { proc.kill() } catch {}
      try { fs.rmSync(userDataDir, { recursive: true, force: true }) } catch {}
    },
  }
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl)
    this.id = 0
    this.pending = new Map()
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id)
        this.pending.delete(msg.id)
        if (msg.error) reject(new Error(msg.error.message))
        else resolve(msg.result)
      }
    })
  }
  ready() {
    if (this.ws.readyState === WebSocket.OPEN) return Promise.resolve()
    return new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true })
      this.ws.addEventListener('error', reject, { once: true })
    })
  }
  send(method, params = {}, sessionId = undefined) {
    const id = ++this.id
    const payload = { id, method, params }
    if (sessionId) payload.sessionId = sessionId
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.ws.send(JSON.stringify(payload))
    })
  }
  close() { try { this.ws.close() } catch {} }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function run() {
  const { server, url: baseUrl } = await startStaticServer()
  const chrome = await launchChrome()
  const cdp = new CDPClient(chrome.wsUrl)
  await cdp.ready()

  const consoleErrors = []
  const pageErrors = []
  const report = { defaultTheme: null, persistedDarkAfterReload: null, checks: {}, screenshots: [], consoleErrors, pageErrors }

  try {
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true })
    await cdp.send('Page.enable', {}, sessionId)
    await cdp.send('Runtime.enable', {}, sessionId)

    cdp.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.sessionId !== sessionId) return
      if (msg.method === 'Runtime.exceptionThrown') pageErrors.push(msg.params?.exceptionDetails?.text || 'Exception')
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
        consoleErrors.push(msg.params.args?.map((a) => a.value ?? a.description).join(' '))
      }
    })

    const setViewport = (width, height, isMobile = false) =>
      cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: isMobile ? 2 : 1, mobile: isMobile }, sessionId)

    const evalJS = async (expression) => {
      const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId)
      if (res.exceptionDetails) throw new Error(`Eval: ${res.exceptionDetails.text} ${res.exceptionDetails.exception?.description || ''}`)
      return res.result?.value
    }

    const waitImages = () =>
      evalJS(`Promise.all(Array.from(document.images).map(i => i.complete ? true : new Promise(r => { i.onload = i.onerror = r })))`)

    const navigate = async (route) => {
      await cdp.send('Page.navigate', { url: `${baseUrl}${route}` }, sessionId)
      await sleep(650)
      await evalJS(`document.fonts ? document.fonts.ready : Promise.resolve()`)
      await waitImages()
      await sleep(250)
    }

    const screenshot = async (filename, { fullPage = false } = {}) => {
      let clip
      if (fullPage) {
        const m = await cdp.send('Page.getLayoutMetrics', {}, sessionId)
        const cs = m.cssContentSize || m.contentSize
        clip = { x: 0, y: 0, width: Math.ceil(cs.width), height: Math.ceil(cs.height), scale: 1 }
      }
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: fullPage, ...(clip ? { clip } : {}) }, sessionId)
      fs.writeFileSync(path.join(OUT, filename), Buffer.from(data, 'base64'))
      report.screenshots.push(filename)
    }

    const checkLayout = async (label) => {
      const info = await evalJS(`(() => ({
        theme: document.documentElement.getAttribute('data-theme'),
        overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
        brokenImages: Array.from(document.images).filter(i => !i.complete || i.naturalWidth === 0).map(i => i.src),
        bg: getComputedStyle(document.body).backgroundColor,
        color: getComputedStyle(document.body).color,
      }))()`)
      report.checks[label] = info
      return info
    }

    const captureSuite = async (theme) => {
      const isDark = theme === 'dark'
      await evalJS(`localStorage.clear(); localStorage.setItem('sharpcut_theme', '${theme}')`)

      // Home Desktop & Mobile (scroll down to trigger whileInView reveals, then back to top)
      await setViewport(1440, 900, false)
      await navigate('/')
      await evalJS(`(async () => {
        const step = 650;
        for (let y = 0; y <= document.body.scrollHeight; y += step) {
          window.scrollTo({ top: y, behavior: 'instant' });
          await new Promise(r => setTimeout(r, 150));
        }
        window.scrollTo({ top: 0, behavior: 'instant' });
        await new Promise(r => setTimeout(r, 420));
      })()`)
      await checkLayout(`home_desktop_${theme}`)
      await screenshot(`home-desktop-${theme}.png`, { fullPage: true })

      await setViewport(390, 844, true)
      await navigate('/')
      await checkLayout(`home_mobile_${theme}`)
      await screenshot(`home-mobile-hero-${theme}.png`)

      // Booking Step 1 -> select Haircut + Beard
      await setViewport(1440, 900, false)
      await navigate('/book')
      await evalJS(`Array.from(document.querySelectorAll('main button')).find(b => b.textContent.includes('Haircut + Beard')).click()`)
      await sleep(250)
      await checkLayout(`booking_step1_desktop_${theme}`)
      await screenshot(`booking-step1-desktop-${theme}.png`)

      // Step 2 -> Barbers Desktop
      await evalJS(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Continue')).click()`)
      await sleep(350)
      await waitImages()
      await screenshot(`booking-step2-desktop-${theme}.png`)

      // Step 3 -> pick Friday
      await evalJS(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Continue')).click()`)
      await sleep(300)
      await evalJS(`Array.from(document.querySelectorAll('main button')).find(b => b.textContent.includes('Fri')).click()`)
      await sleep(200)
      await evalJS(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Continue')).click()`)
      await sleep(350)

      // Pick first open Friday slot so selected coral slot shows clearly!
      const slotCheck = await evalJS(`(() => {
        const btns = Array.from(document.querySelectorAll('main button')).filter(b => /AM|PM/.test(b.textContent))
        const labels = btns.map(b => (b.querySelector('span')?.textContent || '').trim())
        const leaked = ['1:00 PM','1:30 PM','2:00 PM','2:30 PM'].filter(x => labels.includes(x))
        const openBtn = btns.find(b => !b.disabled)
        if (openBtn) openBtn.click()
        return { total: btns.length, leakedFridaySlots: leaked, bookedCount: btns.filter(b => b.textContent.includes('Booked')).length }
      })()`)
      report.checks[`friday_slots_${theme}`] = slotCheck
      await sleep(200)
      await checkLayout(`booking_step4_friday_desktop_${theme}`)
      await screenshot(`booking-step4-desktop-${theme}.png`, { fullPage: true })

      // Step 4 Mobile
      await setViewport(390, 844, true)
      await sleep(250)
      await screenshot(`booking-step4-mobile-${theme}.png`)

      // Step 5 -> fill & confirm -> Confirmation Ticket!
      await evalJS(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim().startsWith('Next')).click()`)
      await sleep(300)
      await evalJS(`(() => {
        const setVal = (el, val) => {
          Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, val)
          el.dispatchEvent(new Event('input', { bubbles: true }))
        }
        setVal(document.querySelector('#customer-name'), 'Hamza Qadri')
        setVal(document.querySelector('#customer-phone'), '0300-1234567')
      })()`)
      await sleep(150)
      await evalJS(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Confirm')).click()`)
      await sleep(750)
      await waitImages()
      await checkLayout(`confirmation_mobile_${theme}`)
      await screenshot(`confirmation-mobile-${theme}.png`, { fullPage: true })

      await setViewport(1440, 900, false)
      await sleep(250)
      await screenshot(`confirmation-desktop-${theme}.png`, { fullPage: true })

      // Admin Login (also test loading spinner -> notice banner)
      await navigate('/admin')
      await checkLayout(`admin_desktop_${theme}`)
      await screenshot(`admin-desktop-${theme}.png`)

      await evalJS(`(() => {
        const setVal = (el, val) => {
          Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, val)
          el.dispatchEvent(new Event('input', { bubbles: true }))
        }
        setVal(document.querySelector('#admin-email'), 'admin@sharpcutstudio.pk')
        setVal(document.querySelector('#admin-password'), 'demo1234')
        document.querySelector('button[type="submit"]').click()
      })()`)
      await sleep(180)
      const sawSpinner = await evalJS(`document.body.textContent.includes('Signing In')`)
      await sleep(650)
      const sawNotice = await evalJS(`document.body.textContent.includes('Demo mode')`)
      report.checks[`admin_submit_${theme}`] = { sawSpinner, sawNotice }

      await setViewport(390, 844, true)
      await navigate('/admin')
      await screenshot(`admin-mobile-${theme}.png`)

      // Suppress unused warning
      void isDark
    }

    // 1. Verify DEFAULT theme is light when localStorage is empty
    await setViewport(1440, 900, false)
    await navigate('/')
    await evalJS(`localStorage.clear()`)
    await navigate('/')
    report.defaultTheme = await evalJS(`document.documentElement.getAttribute('data-theme')`)

    // 2. Capture full Light theme suite
    await captureSuite('light')

    // 3. Test toggle button click persists dark in localStorage across reload
    await setViewport(1440, 900, false)
    await evalJS(`localStorage.clear()`)
    await navigate('/')
    await evalJS(`document.querySelector('button[aria-label="Switch to dark theme"]').click()`)
    await sleep(250)
    await navigate('/')
    report.persistedDarkAfterReload = await evalJS(`({ attr: document.documentElement.getAttribute('data-theme'), saved: localStorage.getItem('sharpcut_theme') })`)

    // 4. Capture full Dark theme suite
    await captureSuite('dark')

    console.log(JSON.stringify(report, null, 2))
  } finally {
    cdp.close()
    await chrome.close()
    server.close()
  }
}

run().catch((err) => {
  console.error('DUAL-THEME QA FAILED:', err)
  process.exit(1)
})
