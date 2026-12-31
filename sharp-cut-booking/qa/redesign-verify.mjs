import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import os from 'node:os'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const DIST = path.join(ROOT, 'dist')
const OUT = path.join(ROOT, 'qa', 'redesign')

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

const MOCK_SERVICES = [
  { id: 1, name: 'Haircut', price: 800, durationMinutes: 30 },
  { id: 2, name: 'Beard Trim', price: 450, durationMinutes: 20 },
  { id: 3, name: 'Haircut + Beard', price: 1100, durationMinutes: 45 },
  { id: 4, name: 'Facial', price: 1800, durationMinutes: 60 },
  { id: 5, name: 'Hair Color', price: 2200, durationMinutes: 90 },
  { id: 6, name: 'Head Massage', price: 600, durationMinutes: 20 },
]

const MOCK_BARBERS = [
  { id: 1, name: 'Ahmed', title: 'Master Barber', isActive: true },
  { id: 2, name: 'Bilal', title: 'Senior Stylist', isActive: true },
  { id: 3, name: 'Usman', title: 'Grooming Specialist', isActive: true },
]

function buildMockAvailability(dateStr) {
  return [
    { id: 101, barberId: 1, startTime: `${dateStr}T12:00:00+05:00`, endTime: `${dateStr}T12:30:00+05:00`, status: 'Confirmed' },
    { id: 102, barberId: 2, startTime: `${dateStr}T12:00:00+05:00`, endTime: `${dateStr}T12:30:00+05:00`, status: 'Confirmed' },
    { id: 103, barberId: 3, startTime: `${dateStr}T12:00:00+05:00`, endTime: `${dateStr}T12:30:00+05:00`, status: 'Confirmed' },
    { id: 104, barberId: 1, startTime: `${dateStr}T16:30:00+05:00`, endTime: `${dateStr}T17:15:00+05:00`, status: 'Confirmed' },
    { id: 105, barberId: 2, startTime: `${dateStr}T16:30:00+05:00`, endTime: `${dateStr}T17:15:00+05:00`, status: 'Confirmed' },
    { id: 106, barberId: 3, startTime: `${dateStr}T16:30:00+05:00`, endTime: `${dateStr}T17:15:00+05:00`, status: 'Confirmed' },
  ]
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
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sharpcut-redesign-'))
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
  const checks = {}
  const screenshots = []
  let mockMode = 'ok' // 'ok' | '503'

  try {
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true })
    await cdp.send('Page.enable', {}, sessionId)
    await cdp.send('Runtime.enable', {}, sessionId)
    await cdp.send('Fetch.enable', {
      patterns: [{ urlPattern: '*/api/*', requestStage: 'Request' }],
    }, sessionId)

    cdp.ws.addEventListener('message', async (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.sessionId !== sessionId) return

      if (msg.method === 'Runtime.exceptionThrown') {
        pageErrors.push(msg.params?.exceptionDetails?.text || 'Exception')
      }
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
        consoleErrors.push(msg.params.args?.map((a) => a.value ?? a.description).join(' '))
      }
      if (msg.method === 'Fetch.requestPaused') {
        const { requestId, request } = msg.params
        const headers = [
          { name: 'Content-Type', value: 'application/json' },
          { name: 'Access-Control-Allow-Origin', value: '*' },
          { name: 'Access-Control-Allow-Headers', value: 'Content-Type, Authorization' },
          { name: 'Access-Control-Allow-Methods', value: 'GET, POST, PATCH, OPTIONS' },
        ]
        if (request.method === 'OPTIONS') {
          await cdp.send('Fetch.fulfillRequest', { requestId, responseCode: 204, responseHeaders: headers }, sessionId)
          return
        }
        if (mockMode === '503') {
          await cdp.send('Fetch.fulfillRequest', {
            requestId,
            responseCode: 503,
            responseHeaders: headers,
            body: Buffer.from(JSON.stringify({ message: 'Service temporarily unavailable (503). Please try again shortly.' })).toString('base64'),
          }, sessionId)
          return
        }

        const u = new URL(request.url)
        let bodyObj = {}
        let status = 200
        if (u.pathname === '/api/services') bodyObj = MOCK_SERVICES
        else if (u.pathname === '/api/barbers') bodyObj = MOCK_BARBERS
        else if (u.pathname === '/api/availability') bodyObj = buildMockAvailability(u.searchParams.get('date') || '2027-01-02')
        else if (u.pathname === '/api/bookings' && request.method === 'POST') {
          const payload = JSON.parse(request.postData || '{}')
          const svc = MOCK_SERVICES.find((s) => s.id === payload.serviceId) || MOCK_SERVICES[2]
          const brb = MOCK_BARBERS.find((b) => b.id === payload.barberId) || MOCK_BARBERS[0]
          const [datePart, timePart] = payload.startTime.split('T')
          const [hh, mm] = timePart.split(':').map(Number)
          const endMin = hh * 60 + mm + svc.durationMinutes
          const endStr = `${String(Math.floor(endMin / 60)).padStart(2, '0')}:${String(endMin % 60).padStart(2, '0')}:00`
          status = 201
          bodyObj = {
            id: 9001,
            referenceCode: 'SC-OLV842',
            serviceId: svc.id,
            serviceName: svc.name,
            barberId: brb.id,
            barberName: brb.name,
            customerName: payload.customerName,
            customerPhone: payload.customerPhone,
            startTime: `${payload.startTime}+05:00`,
            endTime: `${datePart}T${endStr}+05:00`,
            status: 'Confirmed',
            notes: payload.notes || '',
          }
        } else if (u.pathname === '/api/bookings' && request.method === 'GET') {
          const d = u.searchParams.get('date') || '2027-01-01'
          bodyObj = [
            { id: 1, referenceCode: 'SC-KHI204', serviceId: 3, serviceName: 'Haircut + Beard', barberName: 'Ahmed', customerName: 'Tariq Mahmood', customerPhone: '0300-4455667', startTime: `${d}T12:00:00+05:00`, endTime: `${d}T12:45:00+05:00`, status: 'Confirmed', notes: 'Low fade' },
            { id: 2, referenceCode: 'SC-KHI209', serviceId: 1, serviceName: 'Haircut', barberName: 'Bilal', customerName: 'Saad Farooqui', customerPhone: '0321-8899001', startTime: `${d}T14:00:00+05:00`, endTime: `${d}T14:30:00+05:00`, status: 'Pending', notes: '' },
            { id: 3, referenceCode: 'SC-KHI215', serviceId: 2, serviceName: 'Beard Trim', barberName: 'Usman', customerName: 'Danish Siddiqui', customerPhone: '0333-1122334', startTime: `${d}T17:30:00+05:00`, endTime: `${d}T17:50:00+05:00`, status: 'Cancelled', notes: 'Rescheduling' },
          ]
        } else if (u.pathname === '/api/auth/login') {
          bodyObj = { token: 'demo-qa-token' }
        }

        await cdp.send('Fetch.fulfillRequest', {
          requestId,
          responseCode: status,
          responseHeaders: headers,
          body: Buffer.from(JSON.stringify(bodyObj)).toString('base64'),
        }, sessionId)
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
      await sleep(900)
      await evalJS(`document.fonts ? document.fonts.ready : Promise.resolve()`)
      await waitImages()
      await sleep(300)
    }

    const scrollRevealAll = async () => {
      await evalJS(`(async () => {
        const step = 620;
        for (let y = 0; y <= document.body.scrollHeight; y += step) {
          window.scrollTo({ top: y, behavior: 'instant' });
          await new Promise(r => setTimeout(r, 180));
        }
        window.scrollTo({ top: 0, behavior: 'instant' });
        await new Promise(r => setTimeout(r, 450));
      })()`)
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
      screenshots.push(filename)
    }

    const checkLayout = async (label) => {
      const info = await evalJS(`(() => ({
        theme: document.documentElement.getAttribute('data-theme'),
        overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
        brokenImages: Array.from(document.images).filter(i => !i.complete || i.naturalWidth === 0).map(i => i.getAttribute('src')),
        imageCount: document.images.length,
        fontsLoaded: Array.from(document.fonts).filter(f => f.status === 'loaded').map(f => f.family).filter((v, i, a) => a.indexOf(v) === i),
      }))()`)
      checks[label] = info
    }

    // 1. Home Light (full page desktop)
    mockMode = 'ok'
    await setViewport(1440, 900, false)
    await navigate('/')
    await evalJS(`localStorage.setItem('sharpcut_theme', 'light')`)
    await navigate('/')
    await scrollRevealAll()
    await checkLayout('home_light')
    await screenshot('home-light.png', { fullPage: true })
    await screenshot('home-light-hero.png')

    // 2. Home Mobile 390x844
    await setViewport(390, 844, true)
    await navigate('/')
    await checkLayout('home_mobile')
    await screenshot('home-mobile-390x844.png')

    // 3. Home Dark (full page desktop)
    await setViewport(1440, 900, false)
    await evalJS(`localStorage.setItem('sharpcut_theme', 'dark')`)
    await navigate('/')
    await scrollRevealAll()
    await checkLayout('home_dark')
    await screenshot('home-dark.png', { fullPage: true })

    // 4. Switch back to light for Booking flow screenshots
    await evalJS(`localStorage.setItem('sharpcut_theme', 'light')`)
    await navigate('/book')
    await evalJS(`Array.from(document.querySelectorAll('main button')).find(b => b.textContent.includes('Haircut + Beard')).click()`)
    await sleep(250)
    await evalJS(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Continue')).click()`)
    await sleep(450)
    await evalJS(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Continue')).click()`)
    await sleep(550)

    // Pick tomorrow (guaranteed open all day) in the calendar
    await evalJS(`(() => {
      const enabledDates = Array.from(document.querySelectorAll('main button[aria-pressed]')).filter(b => !b.disabled);
      if (enabledDates[1]) enabledDates[1].click();
    })()`)
    await sleep(550)
    await checkLayout('booking_calendar')
    await screenshot('booking-calendar-step.png')

    // Scroll to time slots and select first available slot
    await evalJS(`(() => {
      const heading = Array.from(document.querySelectorAll('h2')).find(h => h.textContent.includes('Available'));
      if (heading) heading.scrollIntoView({ behavior: 'instant', block: 'start' });
      const slotBtns = Array.from(document.querySelectorAll('main button')).filter(b => /AM|PM/.test(b.textContent) && !b.disabled);
      if (slotBtns[1]) slotBtns[1].click();
    })()`)
    await sleep(450)
    await screenshot('booking-time-step.png')

    // Step 4 -> Details -> Confirm -> Confirmation
    await evalJS(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Continue')).click()`)
    await sleep(450)
    await evalJS(`(() => {
      const setVal = (el, val) => {
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, val)
        el.dispatchEvent(new Event('input', { bubbles: true }))
      }
      setVal(document.querySelector('#customer-name'), 'Hamza Qadri')
      setVal(document.querySelector('#customer-phone'), '0300-1234567')
    })()`)
    await sleep(150)
    await evalJS(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Confirm appointment')).click()`)
    await sleep(900)
    await checkLayout('confirmation')
    await screenshot('confirmation.png', { fullPage: true })

    // 5. Admin Dashboard screenshot (bonus verification)
    await evalJS(`localStorage.setItem('sharpcut_admin_token', 'demo-qa-token')`)
    await navigate('/admin/dashboard')
    await sleep(400)
    await screenshot('admin-dashboard.png')

    // 6. 503 Error state screenshot on Home & Booking
    mockMode = '503'
    await navigate('/book')
    await sleep(400)
    await screenshot('booking-503-error.png')

    console.log(JSON.stringify({ screenshots, checks, consoleErrors, pageErrors }, null, 2))
  } finally {
    cdp.close()
    await chrome.close()
    server.close()
  }
}

run().catch((err) => {
  console.error('REDESIGN VERIFY FAILED:', err)
  process.exit(1)
})
