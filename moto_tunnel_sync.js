const { spawn, execSync } = require('child_process');
const https = require('https');

const GATEWAY_URL = process.env.CF_GATEWAY_URL || 'https://ktvw.pages.dev/_hub/register';
const HUB_SECRET = process.env.CF_HUB_SECRET || 'w1ll-motog60-k1ck-tv-2026';
const LOCAL_PORT = process.env.LOCAL_PORT || '8080';

let currentTunnelUrl = '';
let cloudflaredBin = process.env.CLOUDFLARED_BIN || 'cloudflared';
try {
  const sys = execSync('which cloudflared 2>/dev/null || where cloudflared 2>nul').toString().trim().split(/\r?\n/)[0];
  if (sys) cloudflaredBin = sys;
} catch (_) {}

function getLanIp() {
  try {
    const out = execSync("ip -4 addr show wlan0 2>/dev/null | grep -oE 'inet [0-9.]+' | awk '{print $2}' | head -n1").toString().trim();
    return out || '';
  } catch (_) {
    return '';
  }
}

function registerTunnel(tunnelUrl) {
  return new Promise((resolve) => {
    const u = new URL(GATEWAY_URL);
    const payload = JSON.stringify({
      url: tunnelUrl,
      lanIp: getLanIp()
    });
    const req = https.request({
      hostname: u.hostname,
      port: 443,
      path: u.pathname + u.search,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        'X-Hub-Key': HUB_SECRET
      },
      timeout: 10000
    }, res => {
      let body = '';
      res.on('data', c => body += c);
      res.on('end', () => {
        console.log(`[TUNNEL-SYNC] Registered ${tunnelUrl} -> HTTP ${res.statusCode}: ${body}`);
        resolve(res.statusCode === 200);
      });
    });
    req.on('error', err => {
      console.error('[TUNNEL-SYNC] Register error:', err.message);
      resolve(false);
    });
    req.on('timeout', () => { req.destroy(); resolve(false); });
    req.write(payload);
    req.end();
  });
}

function startTunnel() {
  console.log(`[TUNNEL-SYNC] Starting ${cloudflaredBin} -> http://127.0.0.1:${LOCAL_PORT}`);
  const proc = spawn(cloudflaredBin, [
    'tunnel',
    '--config', '/dev/null',
    '--protocol', 'http2',
    '--url', `http://127.0.0.1:${LOCAL_PORT}`,
    '--no-autoupdate'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  const handleOutput = (chunk) => {
    const txt = chunk.toString('utf8');
    const m = txt.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
    if (m && m[0] && m[0] !== currentTunnelUrl) {
      currentTunnelUrl = m[0];
      console.log(`[TUNNEL-SYNC] Tunnel URL detected: ${currentTunnelUrl}`);
      registerTunnel(currentTunnelUrl);
    }
  };

  proc.stdout.on('data', handleOutput);
  proc.stderr.on('data', handleOutput);

  proc.on('exit', (code) => {
    console.log(`[TUNNEL-SYNC] cloudflared exited (${code}), restarting in 4s...`);
    currentTunnelUrl = '';
    setTimeout(startTunnel, 4000);
  });
}

// Heartbeat every 5 min to keep KV fresh
setInterval(() => {
  if (currentTunnelUrl) registerTunnel(currentTunnelUrl);
}, 5 * 60 * 1000);

startTunnel();
