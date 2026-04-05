import { WindowDB } from "../db/WindowDB";
import { ConfigDB } from "../db/ConfigDB";
import { app } from "electron";
import WSService from "./WSService";
import fs from "fs";
import path from "path";
import { execSync, spawn } from "child_process";
import logger from "../../logger/logger";

import SocksServer from "./SocksServer";
import * as ProxyChain from "proxy-chain";
import { ProxyService } from "./ProxyService";
import { ProxyDB } from "../db/ProxyDB";

import puppeteer from "puppeteer";
import { install, Browser } from "@puppeteer/browsers"; // Added for Standalone Chrome
import { EventType, uIOhook, UiohookKey } from "uiohook-napi";
import { Mutex } from "async-mutex";
import { dbDao } from "../db/DbDao";

let windowApi;
if (app.isPackaged) {
  windowApi = require("../../window-api/build/Release/window_api.node");
} else {
  const devPath = path.resolve(
    __dirname,
    "../../",
    "window-api/build/Release/window_api.node"
  );
  windowApi = require(devPath);
}
import { linuxToWindowsMap } from "../constants/index";
import generateFingerprint from "../utlis/getFingerprint";
import getPort, { portNumbers, clearLockedPorts } from "../utlis/getPort";

const WM_LBUTTONDOWN = 513;
const WM_LBUTTONUP = 514;
const WM_RBUTTONDOWN = 516;
const WM_RBUTTONUP = 517;
const WM_KEYDOWN = 256;
const WM_KEYUP = 257;
const VK_CONTROL = 17;
const SW_RESTORE = 9;
const SM_CXFULLSCREEN = 16;
const SM_CYFULLSCREEN = 17;
const VK_UP = 38;
const VK_DOWN = 40;
const WM_CHAR = 258;

class WindowService {

  constructor() {
    this.windows = new Map();
    this.masterHwnd = null;
    this.masterDipWindow = null;
    this.syncWindows = [];
    this.isSyncing = false;
    this.lastMasterId = 0;
    this.lastMouseClick = { x: 0, y: 0 };
    this.lastChromePort = 9222;
    this.lastProxyPort = 30000;
    this.windowRects = new Map();

    this.winDB = new WindowDB();
    this.configDB = new ConfigDB();
    this.proxyDB = new ProxyDB();
    this.proxyService = new ProxyService();
    this.lastDiyWH = null;
    
    this.mutex = new Mutex();
    this.portMutex = new Mutex();

    this.appPath = app.getAppPath();
    
    // Core property to hold the singleton download promise
    this.browserDownloadPromise = null;
    this.chromePath = null; 

    this.HOST = "127.0.0.1";

    this.linuxFunctionKeys = {
      14: UiohookKey.Backspace, 28: UiohookKey.Enter, 1: UiohookKey.Escape,
      15: UiohookKey.Tab, 57: UiohookKey.Space, 3657: UiohookKey.PageUp,
      3665: UiohookKey.PageDown, 3663: UiohookKey.End, 3655: UiohookKey.Home,
      57419: UiohookKey.ArrowLeft, 57416: UiohookKey.ArrowUp,
      57421: UiohookKey.ArrowRight, 57424: UiohookKey.ArrowDown,
      3666: UiohookKey.Insert, 3667: UiohookKey.Delete
    };
    this.combination = {
      30: UiohookKey.A, 46: UiohookKey.C, 47: UiohookKey.V, 45: UiohookKey.X
    };
  }

  /**
   * Ensures the standalone Chrome for Testing binary is downloaded and ready.
   * Uses a singleton promise so concurrent environments don't download it multiple times.
   */
  async ensureBrowser() {
    if (this.chromePath && fs.existsSync(this.chromePath)) {
      return this.chromePath;
    }
    
    if (!this.browserDownloadPromise) {
      this.browserDownloadPromise = (async () => {
        try {
          const cacheDir = path.join(app.getPath('userData'), 'browser-core');
          logger.info('Checking for Standalone Chrome for Testing. Downloading if missing...');
          
          WSService.broadcast({ type: "notification", data: { msg: "Checking browser core files... Please wait." } });

          const browserInfo = await install({
            cacheDir,
            browser: Browser.CHROME,
            buildId: '123.0.6312.122', 
          });
          
          logger.info(`Standalone browser ready at: ${browserInfo.executablePath}`);
          return browserInfo.executablePath;
        } catch (err) {
          logger.error(`Browser download failed: ${err.message}`);
          this.browserDownloadPromise = null; 
          throw err;
        }
      })();
    }
    
    this.chromePath = await this.browserDownloadPromise;
    return this.chromePath;
  }

  async batchOpen(ids) {
    ids.sort((a, b) => b - a);
    for (const id of ids) {
      await this._openWindow(id);
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  async batchClose(ids) {
    if (this.windows.size === 0) return;
    const release = await this.mutex.acquire();
    try {
      if (ids) {
        for (const id of ids) {
          const item = this.windows.get(id);
          if (item) {
            try {
              const browserURL = `http://${this.HOST}:${item.chromePort}`;
              const browser = await puppeteer.connect({ browserURL, defaultViewport: null });
              await browser?.close();
            } catch (error) {
              logger.error(`Batch close --- Browser Exception ${error.message}`);
            }
            try { process.kill(item.pid); } catch (e) {}

            if (this.isSyncing) {
              if (item.isMaster) {
                await this._stopSync();
              } else {
                this.syncWindows = this.syncWindows.filter(hwnd => hwnd !== item.hwnd);
              }
            }
            this.windows.delete(id);
            WSService.broadcast({ type: "windowCloseResult", data: { id: id, code: 200, status: 0 } });
          }
        }
        if (this.windows.size === 0) {
          this.windows.clear();
          await this._stopSync();
          clearLockedPorts();
        }
      } else {
        await this.closeAll();
      }
    } finally {
      release();
    }
  }

  async sortWindow(ids = null, screen = null) {
    if (this.windows.size < 1) return;
    let winHwnds = [];
    if (ids) {
      ids.sort((a, b) => b - a);
      for (const id of ids) {
        const item = this.windows.get(id);
        if (item) winHwnds.push(item.hwnd);
      }
    } else {
      const keys = Array.from(this.windows.keys());
      keys.sort((a, b) => b - a);
      keys.forEach(key => { winHwnds.push(this.windows.get(key).hwnd); });
    }
    await this._autoArrangeWindows(winHwnds, screen);
  }

  async startWinSync(data) {
    if (this.windows.size < 1 || this.isSyncing) return;
    let masterHwnd = null;
    let salveHwnds = [];
    if (data && data.masterId) {
      const master = this.windows.get(data.masterId);
      if (master) {
        masterHwnd = master.hwnd;
        this.lastMasterId = master.id;
      }
    }
    if (data && data.ids) {
      data.ids.sort((a, b) => b - a);
      for (const id of data.ids) {
        const item = this.windows.get(id);
        if (item) {
          if (!masterHwnd) {
            masterHwnd = item.hwnd;
            this.lastMasterId = id;
          }
          salveHwnds.push(item.hwnd);
        }
      }
    } else {
      const keys = Array.from(this.windows.keys());
      keys.sort((a, b) => b - a);
      for (const id of keys) {
        const item = this.windows.get(id);
        if (!masterHwnd) {
          masterHwnd = item.hwnd;
          this.lastMasterId = id;
        }
        salveHwnds.push(item.hwnd);
      }
    }

    if (salveHwnds.length < 1) return;

    await this._autoArrangeWindows(salveHwnds, this.lastDiyWH);
    new Promise(resolve => setTimeout(resolve, 3000));
    WSService.broadcast({ type: "syncResult", data: { id: this.lastMasterId, status: true } });
    await this._startSync(masterHwnd, salveHwnds);
  }

  async stopWinSync() {
    await this._stopSync();
    return this.isSyncing;
  }

  getSyncStatus() {
    return this.isSyncing;
  }

  async getOpenList() {
    if (this.windows.size > 0) {
      let data = [];
      const keys = Array.from(this.windows.keys());
      keys.sort((a, b) => b - a);
      for (const id of keys) {
        const item = this.windows.get(id);
        data.push({
          id: id,
          hwnd: item.hwnd,
          name: item.name,
          chromePort: item.chromePort,
          master: id === this.lastMasterId
        });
      }
      return data;
    } else {
      return [];
    }
  }

  async closeAll() {
    try {
      for (const [, data] of this.windows) {
        try {
          const browserURL = `http://${this.HOST}:${data.chromePort}`;
          const browser = await puppeteer.connect({ browserURL, defaultViewport: null });
          await browser?.close();
        } catch (error) {}
        try { process.kill(data.pid); } catch (e) {}
        WSService.broadcast({ type: "windowCloseResult", data: { id: data.id, code: 200, status: 0 } });
      }
      this.windows.clear();
      this.lastMasterId = 0;
      await this._stopSync();
      clearLockedPorts();
    } catch (err) {
      logger.error(`Exception occurred during Close All: ${err.message}`)
    }
  }

  async _openWindow(id) {
    const release = await this.mutex.acquire();
    
    if (this.windows.get(id)) {
      release();
      return null;
    }
    
    let winData;
    let profileDir;
    
    try {
      winData = await this.winDB.getById(id);
      if (!winData) {
        WSService.broadcast({ type: "windowOpenResult", data: { id: id, code: 400, status: 0, msg: "Environment ID does not exist" } });
        release();
        return null;
      }
      
      const config = await this.configDB.getConfig();
      const cachePathDir = config.cachePath ? config.cachePath : this.appPath;
      if (!fs.existsSync(cachePathDir)) fs.mkdirSync(cachePathDir, { recursive: true });

      if (!winData.dir || winData.dir === "") {
        profileDir = path.join(cachePathDir, "chrome_data", winData.profile);
      } else {
        profileDir = winData.dir;
      }
      
      if (!fs.existsSync(profileDir)) {
        fs.mkdirSync(profileDir, { recursive: true });
        await this.winDB.update(id, { dir: profileDir });
      }

      // Scaffold JSON files to bypass setup.exe collision and first-run screens
      try {
        const firstRunPath = path.join(profileDir, "First Run");
        if (!fs.existsSync(firstRunPath)) {
          fs.writeFileSync(firstRunPath, ""); 
        }

        const localStatePath = path.join(profileDir, "Local State");
        if (!fs.existsSync(localStatePath)) {
          fs.writeFileSync(localStatePath, JSON.stringify({
            browser: { has_seen_welcome_page: true }
          }));
        }

        const defaultDirPath = path.join(profileDir, "Default");
        if (!fs.existsSync(defaultDirPath)) {
          fs.mkdirSync(defaultDirPath, { recursive: true });
        }
        
        const preferencesPath = path.join(defaultDirPath, "Preferences");
        if (!fs.existsSync(preferencesPath)) {
          fs.writeFileSync(preferencesPath, JSON.stringify({
            browser: { has_seen_welcome_page: true, custom_chrome_frame: true },
            distribution: { skip_first_run_ui: true, show_welcome_page: false, make_chrome_default_for_user: false }
          }));
        }
      } catch (e) {
        logger.error(`Failed to scaffold Chrome preferences JSON: ${e.message}`);
      }

      const isMac = process.platform === "darwin";
      if (isMac) {
        try {
          execSync(`chmod -R 755 "${cachePathDir}"`);
        } catch (error) {
          logger.error(`Failed to set permissions: ${error}`);
          release();
          return null;
        }
      }

      await this.winDB.update(id, { status: 100 });
      
    } catch (err) {
      logger.error(`Pre-launch validation failed, ${err.message}`);
      await this.winDB.update(id, { status: -1 });
      WSService.broadcast({ type: "windowOpenResult", data: { id: id, code: 400, status: -1, msg: `Pre-launch validation failed err: ${err.message}` } });
      release();
      return null;
    }
    
    release();

    this._startChrome(winData, profileDir).catch(async (err) => {
      logger.error(`Failed to open window asynchronously, ${err.message}`);
      await this.winDB.update(id, { status: -1 });
      WSService.broadcast({ type: "windowOpenResult", data: { id: id, code: 400, status: -1, msg: `Launch failed err: ${err.message}` } });
    });
  }

  async _startChrome(winData, profileDir) {
    const chromePort = await this.getAvailablePort();
    let wid = winData.id;
    let finalProxy;
    let proxyServer;
    let ipInfo;
    
    let chromeEXE;
    try {
      chromeEXE = await this.ensureBrowser();
    } catch (err) {
      WSService.broadcast({ type: "windowOpenResult", data: { id: wid, code: 400, status: -1, msg: `Failed to acquire browser core` } });
      return;
    }

    if (winData.proxyId && winData.ip) {
      ipInfo = await this.proxyService.getIpInfo(winData.ip);
      if (ipInfo) await this.proxyDB.update(winData.proxyId, ipInfo);
      
      try {
        if (winData.type.toLowerCase() === "socks5") {
          const proxyInstance = await this.createSocksProxy(winData);
          finalProxy = proxyInstance.proxyUrl;
          proxyServer = proxyInstance.proxyServer;
        } else if (winData.type.toLowerCase() === "http") {
          const proxyInstance = await this.createHttpProxy(winData);
          finalProxy = proxyInstance.proxyUrl;
          proxyServer = proxyInstance.proxyServer;
        }
      } catch (error) {
        logger.error(`Failed to configure proxy ${error.message}`);
      }
    }

    let fingerprint = JSON.parse(winData.fingerprint);
    if (!fingerprint || !fingerprint.screen) {
      fingerprint = generateFingerprint("window", "");
      await this.winDB.update(wid, { fingerprint: fingerprint });
    }

    // Dynamic Welcome Tab Generation
    const welcomeHtmlPath = path.join(profileDir, "welcome.html");
    const welcomeHtmlContent = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <title>[${winData.name}]</title>
        <style>
            body {
                display: flex;
                justify-content: center;
                align-items: center;
                height: 100vh;
                margin: 0;
                background-color: #f8f9fa;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            }
            .container {
                text-align: center;
                padding: 50px;
                background: white;
                border-radius: 16px;
                box-shadow: 0 10px 30px rgba(0,0,0,0.05);
                border: 1px solid #edf2f7;
            }
            h1 {
                color: #2b6cb0;
                margin: 0;
                font-size: 3.5rem;
                letter-spacing: -1px;
            }
            p {
                color: #718096;
                font-size: 1.2rem;
                margin-top: 15px;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <h1>${winData.name}</h1>
            <p>Environment isolated and ready.</p>
        </div>
    </body>
    </html>
    `;
    
    try {
        fs.writeFileSync(welcomeHtmlPath, welcomeHtmlContent);
    } catch (e) {
        logger.error(`Failed to write welcome tab HTML: ${e.message}`);
    }

    const launchParamter = [
      `--remote-debugging-port=${chromePort}`,
      `--user-data-dir=${profileDir}`,
      "--no-default-browser-check",
      "--no-first-run",
      "--restore-last-session",
      "--disable-background-networking",
      "--disable-sync",
      "--disable-default-apps",
      "--disable-webrtc-hw-decoding",
      "--disable-webrtc-hw-encoding", 
      "--enforce-webrtc-ip-permission-check",
      "--force-webrtc-ip-handling-policy=disable-non-proxied-udp"
    ];

    if (finalProxy) {
      launchParamter.push(`--proxy-server=${finalProxy}`);
      launchParamter.push(`--lang=${ipInfo.language}`);
      launchParamter.push(`--accept-lang=${ipInfo.language}`);
      launchParamter.push(`--timezone=${ipInfo.timezone}`);
    }

    // Pass the welcome HTML file directly as the startup URL
    launchParamter.push(`file:///${welcomeHtmlPath.replace(/\\/g, '/')}`);

    let chromeInstance;
    try {
      chromeInstance = spawn(chromeEXE, launchParamter);
    } catch (error) {
      logger.error(`spawn failed to start Chrome instance ${error.message}`);
    }
    if (!chromeInstance) {
      WSService.broadcast({ type: "windowOpenResult", data: { id: wid, code: 400, status: -1, msg: `Failed to start Chrome instance` } });
      return;
    }

    await new Promise(resolve => setTimeout(resolve, 3000));
    const pid = chromeInstance.pid;
    let hwnd = null;
    
    // Polling handle with 25 attempts & Phantom Window Validator
    for (let attempt = 0; attempt < 25; attempt++) {
      let tempHwnd = await this._getWindowHandleFromPid(pid);
      
      if (tempHwnd) {
        // Verify it is the actual graphical browser window and not a hidden Chrome background window
        const rect = this._getWindowRect(tempHwnd);
        
        // A real window will have dimensions. Phantom windows are usually 0x0 or very small.
        if (rect && (rect.right - rect.left) > 100 && (rect.bottom - rect.top) > 100) {
          hwnd = tempHwnd;
          break; // Found the REAL window, exit the loop
        }
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    if (hwnd) {
      const launchChromeInstanc = {
        id: wid, hwnd: hwnd, pid: pid, name: winData.name,
        chromePort: chromePort, master: false, isMaster: false
      };

      this.windows.set(wid, launchChromeInstanc);
      await this.winDB.update(wid, { status: 1, openedAt: dbDao.raw("(strftime('%Y-%m-%d %H:%M:%S', 'now', 'localtime'))") });

      WSService.broadcast({
        type: "windowOpenResult", data: {
          id: wid, hwnd: hwnd, pid: pid, name: winData.name,
          chromePort: chromePort, code: 200, status: 1, master: false
        }
      });

      chromeInstance.on("close", async (code) => {
        logger.info(`Detected Chrome process exited, code: ${code}`);
        if (proxyServer) {
          if (winData.type.toLowerCase() === "socks5") proxyServer.close(() => {});
          else if (winData.type.toLowerCase() === "http") proxyServer.close(true, () => {});
        }
        WSService.broadcast({ type: "windowCloseResult", data: { id: wid, code: 200, status: 0 } });
        await this.winDB.update(wid, { status: 0, closedAt: dbDao.raw("(strftime('%Y-%m-%d %H:%M:%S', 'now', 'localtime'))") });
      });
    } else {
      WSService.broadcast({ type: "windowOpenResult", data: { id: wid, code: 400, status: -1, msg: `Launch failed, failed to get window handle (Timeout after 25s)` } });
      try { execSync(`taskkill /PID ${chromeInstance.pid} /F`); } catch (err) {}
    }
  }

  async _getWindowHandleFromPid(pid) {
    const win = windowApi.enumMainWindows(pid);
    if (win != null) return win.hwnd;
    return null;
  }

  _getWindowRect(hwnd) {
    try {
      return windowApi.getWindowRect(hwnd);
    } catch (err) {
      return null;
    }
  }

  async _autoArrangeWindows(windowHandles, screen = null) {
    const workArea = this._getWorkArea();
    const screenWidth = workArea.width;
    const screenHeight = workArea.height + 20;
    const count = windowHandles.length;
    let cols = Math.ceil(Math.sqrt(count));
    let rows = Math.ceil(count / cols);
    let width = Math.floor(screenWidth / cols);
    let height = Math.floor(screenHeight / rows);
    
    if (screen != null && screen !== "") {
      this.lastDiyWH = screen;
      width = Math.max(516, screen.width);
      height = Math.max(516, screen.height);
      cols = Math.floor(screenWidth / width);
      rows = Math.floor(workArea.height / height);
    } else {
      this.lastDiyWH = null;
    }

    for (const [i, hwnd] of windowHandles.entries()) {
      if (!hwnd) continue;
      const row = Math.floor(i / cols);
      const col = i % cols;
      const x = workArea.left + col * width;
      const y = workArea.top + row * height;
      windowApi.showWindow(hwnd, SW_RESTORE);
      windowApi.moveWindow(hwnd, x, y, width, height, true);
      const rect = this._getWindowRect(hwnd);

      if (rect) {
        this.windowRects.set(hwnd, { x: rect.left, y: rect.top, width: rect.right - rect.left, height: rect.bottom - rect.top, left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom });
      } else {
        this.windowRects.set(hwnd, { x: x, y: y, width: width, height: height, left: x, top: y, right: x + width, bottom: y + height });
      }
    }
  }

  _getWorkArea() {
    const width = windowApi.getSystemMetrics(SM_CXFULLSCREEN);
    const height = windowApi.getSystemMetrics(SM_CYFULLSCREEN);
    return { width, height, left: 0, top: 0 };
  }

  async _stopSync() {
    if (!this.isSyncing) return;
    try {
      this.isSyncing = false;
      uIOhook.stop();
      this.syncWindows = [];
      this.windowRects.clear();
      this.masterHwnd = null;
    } catch (error) {}
  }

  async _startSync(masterHwnd, syncHwnds) {
    if (this.isSyncing) return;
    this.masterHwnd = masterHwnd;
    const dipScale = 1;
    const m = this.windowRects.get(masterHwnd);
    this.masterDipWindow = {
      left: Math.floor(m.left * dipScale), top: Math.floor(m.top * dipScale),
      right: Math.floor(m.right * dipScale), bottom: Math.floor(m.bottom * dipScale)
    };
    this.syncWindows = syncHwnds.filter(hwnd => hwnd !== masterHwnd && hwnd !== null);
    this.isSyncing = true;
    this._startEventListeners();
  }

  _startEventListeners() {
    uIOhook.on("input", (event) => {
      if (event.type === EventType.EVENT_MOUSE_WHEEL || event.type === EventType.EVENT_MOUSE_CLICKED) {
        this._handleMouseEvent(event);
      } else if (event.type === EventType.EVENT_KEY_PRESSED || event.type === EventType.EVENT_KEY_RELEASED) {
        this._handleKeyBoardEvent(event);
      }
    });
    uIOhook.start();
  }

  _makeLong(low, high) {
    low = low & 0xFFFF;
    high = high & 0xFFFF;
    return low | (high << 16);
  }

  async _handleMouseEvent(event) {
    if (!this.isSyncing) return;
    const x = event.x;
    const y = event.y;

    if (!this.masterDipWindow || (x < this.masterDipWindow.left || x > this.masterDipWindow.right || y < this.masterDipWindow.top || y > this.masterDipWindow.bottom)) return;
    if (x <= this.lastMouseClick.x - 5 && y <= this.lastMouseClick.y - 5) return;
    
    const dipScale = 1;
    let currentInfo = windowApi.getForegroundInfo();
    if (currentInfo.hwnd !== this.masterHwnd && currentInfo.parentHwnd !== this.masterHwnd) return;

    const isMaster = currentInfo.hwnd === this.masterHwnd;
    const masterPos = this.windowRects.get(this.masterHwnd);

    let relX = (x - currentInfo.left * dipScale) / (currentInfo.right * dipScale - currentInfo.left * dipScale);
    let relY = (y - currentInfo.top * dipScale) / (currentInfo.bottom * dipScale - currentInfo.top * dipScale);
    let posX = currentInfo.left - masterPos.left;
    let posY = currentInfo.top - masterPos.top;

    for (const hwnd of this.syncWindows) {
      let lparam;
      let targetHwnd;
      if (isMaster) {
        const salvePos = this.windowRects.get(hwnd);
        const clientX = Math.floor((salvePos.right - salvePos.left) * relX);
        const clientY = Math.floor((salvePos.bottom - salvePos.top) * relY);
        lparam = this._makeLong(clientX, clientY);
        targetHwnd = hwnd;
      } else {
        const targetResult = windowApi.findTargetWindow(hwnd, posX, posY, dipScale);
        if (!targetResult) continue;
        const clientX = Math.floor((targetResult.right - targetResult.left) * relX);
        const clientY = Math.floor((targetResult.bottom - targetResult.top) * relY);
        lparam = this._makeLong(clientX, clientY);
        targetHwnd = targetResult.hwnd;
      }

      switch (event.type) {
        case EventType.EVENT_MOUSE_CLICKED:
          if (event.button === 1) {
            this.lastMouseClick = { x: x, y: y };
            windowApi.postMessage(targetHwnd, WM_LBUTTONDOWN, 1, lparam);
            windowApi.postMessage(targetHwnd, WM_LBUTTONUP, 0, lparam);
          } else if (event.button === 2) {
            windowApi.postMessage(targetHwnd, WM_RBUTTONDOWN, 2, lparam);
            windowApi.postMessage(targetHwnd, WM_RBUTTONUP, 0, lparam);
          }
          break;
        case EventType.EVENT_MOUSE_WHEEL:
          if (event.ctrlKey) {
            if (event.rotation > 0) {
              windowApi.postMessage(targetHwnd, WM_KEYDOWN, VK_CONTROL, 0);
              windowApi.postMessage(targetHwnd, WM_KEYDOWN, 0xBD, 0);
              windowApi.postMessage(targetHwnd, WM_KEYUP, 0xBD, 0);
              windowApi.postMessage(targetHwnd, WM_KEYUP, VK_CONTROL, 0);
            } else {
              windowApi.postMessage(targetHwnd, WM_KEYDOWN, VK_CONTROL, 0);
              windowApi.postMessage(targetHwnd, WM_KEYDOWN, 0xBB, 0);
              windowApi.postMessage(targetHwnd, WM_KEYUP, 0xBB, 0);
              windowApi.postMessage(targetHwnd, WM_KEYUP, VK_CONTROL, 0);
            }
          } else {
            const vkCode = event.rotation > 0 ? VK_DOWN : VK_UP;
            const repeatCount = Math.min(event.amount, 6);
            for (let i = 0; i < repeatCount; i++) {
              windowApi.postMessage(targetHwnd, WM_KEYDOWN, vkCode, 0);
              windowApi.postMessage(targetHwnd, WM_KEYUP, vkCode, 0);
            }
          }
          break;
      }
    }
  }

  async _handleKeyBoardEvent(event) {
    if (!this.isSyncing) return;
    if (event.type !== EventType.EVENT_KEY_PRESSED) return;
    
    const winCode = this._convertLinuxToWindowsKeycode(event.keycode);
    if (!winCode) return;
    
    if (
      this.lastMouseClick.x < this.masterDipWindow.left ||
      this.lastMouseClick.x > this.masterDipWindow.right ||
      this.lastMouseClick.y < this.masterDipWindow.top ||
      this.lastMouseClick.y > this.masterDipWindow.bottom) {
      return;
    }

    const currentInfo = windowApi.getForegroundInfo();
    if (currentInfo.hwnd !== this.masterHwnd && currentInfo.parentHwnd !== this.masterHwnd) return;

    const isMaster = currentInfo.hwnd === this.masterHwnd;
    const masterPos = this.windowRects.get(this.masterHwnd);
    let posX = currentInfo.left - masterPos.left;
    let posY = currentInfo.top - masterPos.top;

    const dipScale = 1;
    const isFastKey = this.linuxFunctionKeys[event.keycode];

    let charCode = -1;
    if (!isFastKey) {
      let finalChar = this._getCharFromKeycode(winCode, event.shiftKey);
      if (finalChar) charCode = finalChar.charCodeAt(0);
    }

    for (const hwnd of this.syncWindows) {
      let targetHwnd;
      if (isMaster) {
        targetHwnd = hwnd;
      } else {
        const targetResult = windowApi.findTargetWindow(hwnd, posX, posY, dipScale);
        if (!targetResult) continue;
        targetHwnd = targetResult.hwnd;
      }

      if (event.ctrlKey) {
        windowApi.postKeyMessage(targetHwnd, WM_KEYDOWN, VK_CONTROL, 0, event.shiftKey);
        if (event.type === EventType.EVENT_KEY_PRESSED) {
          if (this.combination[event.keycode]) {
            windowApi.postKeyMessage(targetHwnd, WM_KEYDOWN, winCode, 0, event.shiftKey);
            windowApi.postKeyMessage(targetHwnd, WM_KEYUP, winCode, 0, event.shiftKey);
          }
        }
        windowApi.postKeyMessage(targetHwnd, WM_KEYUP, VK_CONTROL, 0, event.shiftKey);
        continue;
      }

      if (isFastKey) {
        windowApi.postKeyMessage(targetHwnd, WM_KEYDOWN, winCode, 0, event.shiftKey);
        if (event.type === EventType.EVENT_KEY_PRESSED) {
          windowApi.postKeyMessage(targetHwnd, WM_CHAR, winCode, 0, event.shiftKey);
        }
      } else {
        if (event.type === EventType.EVENT_KEY_PRESSED) {
          if (charCode >= 0 && charCode <= 0xFFFF) {
            windowApi.postKeyMessage(targetHwnd, WM_CHAR, charCode, 0, event.shiftKey);
          }
        }
      }
    }
  }

  _convertLinuxToWindowsKeycode(linuxKeycode) {
    return linuxToWindowsMap[linuxKeycode] || null;
  }

  _getCharFromKeycode(winVkCode, isShift) {
    if (winVkCode >= 0x30 && winVkCode <= 0x39) {
      const baseChars = "0123456789";
      const shiftChars = ")!@#$%^&*(";
      return isShift ? shiftChars[winVkCode - 0x30] : baseChars[winVkCode - 0x30];
    } else if (winVkCode >= 0x41 && winVkCode <= 0x5A) {
      const char = String.fromCharCode(winVkCode);
      return isShift ? char : char.toLowerCase();
    } else if (winVkCode >= 0xBA && winVkCode <= 0xC0) {
      const baseChars = ";=,-./`";
      const shiftChars = ":+<>_?~";
      return isShift ? shiftChars[winVkCode - 0xBA] : baseChars[winVkCode - 0xBA];
    } else if (winVkCode >= 0xDB && winVkCode <= 0xDE) {
      const baseChars = "[\\],`";
      const shiftChars = "{|}\"~";
      return isShift ? shiftChars[winVkCode - 0xDB] : baseChars[winVkCode - 0xDB];
    }
    return null;
  }

  async createHttpProxy(winData) {
    const listenPort = await getPort({ port: portNumbers(this.lastProxyPort, 40000) });
    const oldProxyUrl = `http://${winData.account}:${winData.password}@${winData.ip}:${winData.port}`;
    const newProxyUrl = await ProxyChain.anonymizeProxy({ url: oldProxyUrl, port: listenPort });
    const proxyServer = new ProxyChain.Server({ port: listenPort });
    proxyServer.on("error", (error) => {});
    this.lastProxyPort = listenPort + 1;
    return { proxyServer, proxyUrl: newProxyUrl };
  }

  async createSocksProxy(winData) {
    const listenPort = await getPort({ port: portNumbers(this.lastProxyPort, 40000) });
    const listenHost = this.HOST;
    const proxyServer = SocksServer({
      listenHost: listenHost, listenPort: listenPort,
      socksHost: winData.ip, socksPort: +winData.port,
      socksUsername: winData.account, socksPassword: winData.password
    });
    proxyServer.on("connect:error", err => {});
    this.lastProxyPort = listenPort + 1;
    return { proxyServer, proxyUrl: `http://${listenHost}:${listenPort}` };
  }

  async getAvailablePort() {
    const release = await this.portMutex.acquire();
    try {
      for (let attempts = 0; attempts < 10; attempts++) {
        try {
          const p = await getPort({ port: portNumbers(this.lastChromePort, 20000) });
          this.lastChromePort = p + 1;
          return p;
        } catch (error) {}
      }
      this.lastChromePort = this.lastChromePort + 1;
      return this.lastChromePort;
    } finally {
      release();
    }
  };

}

export default new WindowService();