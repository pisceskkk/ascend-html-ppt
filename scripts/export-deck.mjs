#!/usr/bin/env node
/**
 * Zero-dependency HTML Presentation Export & Quality Check CLI.
 * Drives local Chrome/Chromium headless via Chrome DevTools Protocol (CDP)
 * using Node.js built-in fetch + WebSocket (Node 22+).
 *
 * Exports any 1280x720 (16:9) HTML slide deck (<section class="slide">) to:
 *   - Exact 16:9 PPT-sized PDF (13.3333in x 7.5in, zero margins, HUD hidden)
 *   - Individual PPT-sized 16:9 PNG slides (slide-01.png, slide-02.png, ...)
 *   - Automatic slide-by-slide quality checks (overflow, clipped boxes, broken images, console errors)
 *
 * Usage:
 *   node scripts/export-deck.mjs <input.html> [--pdf out.pdf] [--png-dir out_slides/] [--scale 2] [--check] [--chrome /path/to/chrome]
 */

import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

function printUsage() {
  console.log(`Usage:
  node scripts/export-deck.mjs <input.html> [options]

Options:
  --pdf <path>       Export exact 16:9 PPT-sized PDF (13.3333in x 7.5in, zero margins)
  --png-dir <dir>    Export each <section class="slide"> as slide-01.png, slide-02.png, ...
  --scale <1|2>      PNG pixel scale factor (default: 2 -> 2560x1440; 1 -> 1280x720)
  --check            Run overflow / broken-image / console-error checks (always runs automatically)
  --chrome <path>    Explicit path to Chrome/Chromium/Edge binary (or set CHROME_PATH env var)
  --json             Output verification and export summary as JSON
  -h, --help         Show this help message

Examples:
  node scripts/export-deck.mjs templates/executive-v2/index.html --pdf deck.pdf --png-dir slides/ --scale 2
  node scripts/export-deck.mjs templates/classic-tech/example.html --check
`);
}

function parseArgs(argv) {
  const opts = {
    input: null,
    pdf: null,
    pngDir: null,
    scale: 2,
    check: false,
    chrome: process.env.CHROME_PATH || null,
    json: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      printUsage();
      process.exit(0);
    } else if (arg === '--pdf') {
      opts.pdf = argv[++i];
    } else if (arg === '--png-dir') {
      opts.pngDir = argv[++i];
    } else if (arg === '--scale') {
      opts.scale = Number(argv[++i]);
      if (!Number.isFinite(opts.scale) || opts.scale <= 0 || opts.scale > 4) {
        throw new Error(`Invalid --scale value: ${opts.scale} (expected 1..4)`);
      }
    } else if (arg === '--check') {
      opts.check = true;
    } else if (arg === '--chrome') {
      opts.chrome = argv[++i];
    } else if (arg === '--json') {
      opts.json = true;
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown option: ${arg}`);
    } else if (!opts.input) {
      opts.input = arg;
    } else {
      throw new Error(`Unexpected argument: ${arg}`);
    }
  }

  if (!opts.input) {
    printUsage();
    process.exit(1);
  }
  return opts;
}

function whichBinary(name) {
  try {
    const cmd = process.platform === 'win32' ? 'where' : 'which';
    const out = execFileSync(cmd, [name], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const first = out.split(/\r?\n/).map(s => s.trim()).find(Boolean);
    return first && fs.existsSync(first) ? first : null;
  } catch {
    return null;
  }
}

function findChrome(explicitPath) {
  if (explicitPath) {
    if (fs.existsSync(explicitPath)) return explicitPath;
    throw new Error(`Specified Chrome binary not found: ${explicitPath}`);
  }

  const candidates = [];
  if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
    );
  } else if (process.platform === 'win32') {
    const pf = process.env.PROGRAMFILES || 'C:\\Program Files';
    const pf86 = process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)';
    const local = process.env.LOCALAPPDATA || '';
    candidates.push(
      path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe')
    );
  } else {
    candidates.push(
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/snap/bin/chromium'
    );
  }

  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  for (const bin of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome', 'msedge']) {
    const found = whichBinary(bin);
    if (found) return found;
  }
  throw new Error('Could not find Chrome/Chromium/Edge binary. Pass --chrome <path> or set CHROME_PATH.');
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitForDevTools(port, timeoutMs = 12000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const targets = await res.json();
        const page = targets.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch {}
    await new Promise(r => setTimeout(r, 120));
  }
  throw new Error('Timed out waiting for headless Chrome DevTools Protocol.');
}

class CDPClient {
  constructor(wsUrl) {
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.ws = new WebSocket(wsUrl);
  }
  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

async function main() {
  if (typeof WebSocket !== 'function' || typeof fetch !== 'function') {
    throw new Error('Node.js 22+ is required (built-in fetch & WebSocket).');
  }

  const opts = parseArgs(process.argv.slice(2));
  const inputAbs = path.resolve(opts.input);
  if (!fs.existsSync(inputAbs)) {
    throw new Error(`Input HTML file not found: ${inputAbs}`);
  }

  const chromeBin = findChrome(opts.chrome);
  const port = await getFreePort();
  const chrome = spawn(chromeBin, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    `--remote-debugging-port=${port}`,
    '--window-size=1400,900',
    '--hide-scrollbars',
    'about:blank',
  ], { stdio: 'ignore' });

  let cdp = null;
  try {
    const wsUrl = await waitForDevTools(port);
    cdp = new CDPClient(wsUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1360,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });

    const fileUrl = pathToFileURL(inputAbs).href;
    await cdp.send('Page.navigate', { url: fileUrl });

    // Wait for DOM ready + all images + fonts
    for (let i = 0; i < 100; i++) {
      const r = await cdp.send('Runtime.evaluate', {
        expression: `document.readyState === 'complete' && Array.from(document.images).every(img => img.complete)`,
        returnByValue: true,
      });
      if (r.result && r.result.value === true) break;
      await new Promise(res => setTimeout(res, 100));
    }
    await cdp.send('Runtime.evaluate', {
      expression: `document.fonts ? document.fonts.ready.then(() => true) : true`,
      awaitPromise: true,
      returnByValue: true,
    });
    await new Promise(res => setTimeout(res, 150));

    // Ensure Deck Scroll mode (no present-mode hiding/transforms) during audit & PNG capture
    await cdp.send('Runtime.evaluate', {
      expression: `(() => {
        if (document.body.classList.contains('mode-present')) {
          document.body.classList.remove('mode-present');
          document.body.classList.add('mode-deck');
          document.querySelectorAll('.slide').forEach(s => { s.style.transform = ''; });
        }
      })()`,
      returnByValue: true,
    });

    const consoleErrors = cdp.events
      .filter(e =>
        e.method === 'Runtime.exceptionThrown' ||
        (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') ||
        (e.method === 'Log.entryAdded' && e.params.entry.level === 'error')
      )
      .map(e => JSON.stringify(e.params).slice(0, 240));

    const evalRes = await cdp.send('Runtime.evaluate', {
      expression: `(() => {
        const slides = Array.from(document.querySelectorAll('.slide'));
        const totalImgs = document.images.length;
        const brokenGlobal = Array.from(document.images)
          .filter(i => !i.complete || i.naturalWidth === 0)
          .map(i => i.getAttribute('src') || i.alt || '(img)');

        const reports = slides.map((s, idx) => {
          const rect = s.getBoundingClientRect();
          const vOver = s.scrollHeight > s.clientHeight + 1;
          const hOver = s.scrollWidth > s.clientWidth + 1;
          const footer = s.querySelector('.slide-footer, .footer');
          const footerTop = footer ? footer.getBoundingClientRect().top : rect.bottom;
          const body = s.querySelector('.slide-body, .content-body');

          let bodyOver = false;
          let footerCollisions = 0;
          if (body) {
            if (body.scrollHeight > body.clientHeight + 2 || body.scrollWidth > body.clientWidth + 2) {
              bodyOver = { sh: body.scrollHeight, ch: body.clientHeight, sw: body.scrollWidth, cw: body.clientWidth };
            }
            body.querySelectorAll('*').forEach(el => {
              const st = getComputedStyle(el);
              if (st.position === 'absolute') return;
              const r = el.getBoundingClientRect();
              if (r.height === 0 || r.width === 0) return;
              if (r.bottom > footerTop + 1 && !el.classList.contains('slide-body')) {
                footerCollisions++;
              }
            });
          }

          let clippedCount = 0;
          s.querySelectorAll('div, p, li, h1, h2, h3, h4, td, th').forEach(el => {
            const st = getComputedStyle(el);
            if ((st.overflow === 'hidden' || st.overflowY === 'hidden') && el.scrollHeight > el.clientHeight + 2) {
              clippedCount++;
            }
          });

          const brokenImgs = Array.from(s.querySelectorAll('img'))
            .filter(i => !i.complete || i.naturalWidth === 0).length;

          return {
            index: idx + 1,
            slideId: s.dataset.slide || String(idx + 1).padStart(2, '0'),
            layout: s.dataset.layout || '',
            title: s.dataset.title || ('Slide ' + String(idx + 1).padStart(2, '0')),
            rect: {
              x: rect.left + window.scrollX,
              y: rect.top + window.scrollY,
              w: Math.round(rect.width),
              h: Math.round(rect.height),
            },
            vOver,
            hOver,
            bodyOver,
            footerCollisions,
            clippedCount,
            brokenImgs,
            ok: !vOver && !hOver && !bodyOver && footerCollisions === 0 && clippedCount === 0 && brokenImgs === 0,
          };
        });

        return { slideCount: slides.length, totalImgs, brokenGlobal, reports };
      })()`,
      returnByValue: true,
    });

    const audit = evalRes.result.value;
    if (audit.slideCount === 0) {
      throw new Error('No <section class="slide"> elements found in input HTML.');
    }

    const failedSlides = audit.reports.filter(r => !r.ok);
    const exportResult = {
      input: inputAbs,
      slideCount: audit.slideCount,
      totalImages: audit.totalImgs,
      brokenImages: audit.brokenGlobal.length,
      consoleErrors: consoleErrors.length,
      failedSlides: failedSlides.map(r => ({
        slide: r.slideId,
        layout: r.layout,
        vOver: r.vOver,
        hOver: r.hOver,
        bodyOver: r.bodyOver,
        footerCollisions: r.footerCollisions,
        clippedCount: r.clippedCount,
        brokenImgs: r.brokenImgs,
      })),
      pngFiles: [],
      pdfFile: null,
    };

    // Export individual 16:9 PNG slides
    if (opts.pngDir) {
      const outDir = path.resolve(opts.pngDir);
      fs.mkdirSync(outDir, { recursive: true });
      const padLen = Math.max(2, String(audit.slideCount).length);
      for (const r of audit.reports) {
        const shot = await cdp.send('Page.captureScreenshot', {
          format: 'png',
          captureBeyondViewport: true,
          clip: {
            x: r.rect.x,
            y: r.rect.y,
            width: r.rect.w,
            height: r.rect.h,
            scale: opts.scale,
          },
        });
        const fname = `slide-${String(r.index).padStart(padLen, '0')}.png`;
        const full = path.join(outDir, fname);
        fs.writeFileSync(full, Buffer.from(shot.data, 'base64'));
        exportResult.pngFiles.push(full);
      }
    }

    // Export exact 16:9 PPT-sized PDF (13.3333in x 7.5in, zero margins, HUD hidden via @media print)
    if (opts.pdf) {
      const pdfAbs = path.resolve(opts.pdf);
      fs.mkdirSync(path.dirname(pdfAbs), { recursive: true });
      const pdfRes = await cdp.send('Page.printToPDF', {
        landscape: false,
        displayHeaderFooter: false,
        printBackground: true,
        preferCSSPageSize: true,
        paperWidth: 1280 / 96,   // 13.333333 in (exact 16:9 PPT widescreen)
        paperHeight: 720 / 96,   // 7.5 in
        marginTop: 0,
        marginBottom: 0,
        marginLeft: 0,
        marginRight: 0,
      });
      const pdfBuf = Buffer.from(pdfRes.data, 'base64');
      fs.writeFileSync(pdfAbs, pdfBuf);
      const pageMatches = pdfBuf.toString('latin1').match(/\/Type\s*\/Page\b/g);
      exportResult.pdfFile = {
        path: pdfAbs,
        bytes: pdfBuf.length,
        pages: pageMatches ? pageMatches.length : null,
      };
    }

    const passed = failedSlides.length === 0 && audit.brokenGlobal.length === 0 && consoleErrors.length === 0;
    exportResult.passed = passed;

    if (opts.json) {
      console.log(JSON.stringify(exportResult, null, 2));
    } else {
      console.log(`Deck: ${path.basename(inputAbs)} (${audit.slideCount} slides, ${audit.totalImgs} images)`);
      if (passed) {
        console.log(`Check: PASS — 0 overflow, 0 clipped boxes, 0 broken images, 0 console errors`);
      } else {
        console.error(`Check: FAIL — ${failedSlides.length} slide(s) with layout issues, ${audit.brokenGlobal.length} broken image(s), ${consoleErrors.length} console error(s)`);
        for (const f of exportResult.failedSlides) {
          console.error(`  - Slide ${f.slide} (${f.layout || 'unnamed'}):`, JSON.stringify(f));
        }
        for (const e of consoleErrors) {
          console.error(`  - Console error: ${e}`);
        }
      }
      if (exportResult.pngFiles.length > 0) {
        const w = Math.round(1280 * opts.scale);
        const h = Math.round(720 * opts.scale);
        console.log(`PNGs:  ${exportResult.pngFiles.length} slides exported (${w}x${h}, scale=${opts.scale}) -> ${path.resolve(opts.pngDir)}`);
      }
      if (exportResult.pdfFile) {
        console.log(`PDF:   ${exportResult.pdfFile.pages} pages (${exportResult.pdfFile.bytes.toLocaleString()} bytes, 13.333x7.5in 16:9) -> ${exportResult.pdfFile.path}`);
      }
    }

    if (!passed) process.exitCode = 1;
  } finally {
    if (cdp) cdp.close();
    try { chrome.kill(); } catch {}
  }
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
