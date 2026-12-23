#!/data/data/com.termux/files/usr/bin/bash
set -e
export PREFIX="/data/data/com.termux/files/usr"
export HOME="/data/data/com.termux/files/home"
export PATH="$PREFIX/bin:$PATH"
export LD_LIBRARY_PATH="$PREFIX/lib"
export TERMUX_VERSION="0.118"

echo "============================================================"
echo "   KICK STREAM TV PRO - ATUALIZADOR MOTO G60 + CLOUDFLARE"
echo "============================================================"

# 1. Garantir ffmpeg e cloudflared instalados
if ! command -v ffmpeg >/dev/null 2>&1; then
  pkg update -y && pkg install -y ffmpeg
fi
if ! command -v cloudflared >/dev/null 2>&1; then
  pkg install -y cloudflared
fi

# 2. Clonar ou atualizar aoc-saphi-hub
APP_DIR="$HOME/aoc-saphi-hub"
if [ -d "$APP_DIR/.git" ]; then
  cd "$APP_DIR"
  git fetch origin
  git reset --hard origin/main
else
  git clone https://github.com/Willian12700/aoc-saphi-hub.git "$APP_DIR"
  cd "$APP_DIR"
fi

# 3. Configurar PM2 com o servidor + tunel automatico para https://ktvw.pages.dev
cat << 'EOF' > "$APP_DIR/ecosystem.config.js"
module.exports = {
  apps: [
    {
      name: 'stream-hub-pro',
      script: './server.js',
      cwd: '/data/data/com.termux/files/home/aoc-saphi-hub',
      autorestart: true,
      max_restarts: 50,
      restart_delay: 2000,
      env: {
        PORT: '8080',
        TERMUX_VERSION: '0.118',
        TV_WILLIAN_IP: '192.168.1.6',
        TV_MAE_IP: '192.168.1.11'
      }
    },
    {
      name: 'stream-hub-tunnel',
      script: './moto_tunnel_sync.js',
      cwd: '/data/data/com.termux/files/home/aoc-saphi-hub',
      autorestart: true,
      max_restarts: 50,
      restart_delay: 3000,
      env: {
        LOCAL_PORT: '8080',
        CF_GATEWAY_URL: 'https://ktvw.pages.dev/_hub/register',
        CF_HUB_SECRET: 'w1ll-motog60-k1ck-tv-2026'
      }
    }
  ]
};
EOF

if command -v pm2 >/dev/null 2>&1; then
  pm2 delete stream-hub-pro 2>/dev/null || true
  pm2 delete stream-hub-tunnel 2>/dev/null || true
  pm2 start "$APP_DIR/ecosystem.config.js"
  pm2 save
else
  pkill -f "node server.js" 2>/dev/null || true
  pkill -f "moto_tunnel_sync.js" 2>/dev/null || true
  nohup node "$APP_DIR/server.js" >> "$HOME/stream_hub.log" 2>&1 &
  nohup node "$APP_DIR/moto_tunnel_sync.js" >> "$HOME/stream_hub_tunnel.log" 2>&1 &
fi

sleep 5
echo ""
echo "============================================================"
echo "  [OK] KICK STREAM TV PRO RODANDO 24H NO MOTO G60!"
echo "  URL CURTA PRA TV DA SALA:  https://ktvw.pages.dev"
echo "  Status da Ponte:           https://ktvw.pages.dev/_hub/status"
echo "============================================================"
curl -s https://ktvw.pages.dev/_hub/status
echo ""
