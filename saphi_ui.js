function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatViewers(n) {
  const num = Number(n) || 0;
  if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(num);
}

function renderSaphiPage(opts) {
  const {
    tab,
    sectionTitle,
    channels,
    watchInfo,
    hostHeader,
    favorites,
    isMotoG60,
    queryText
  } = opts;

  const favSet = new Set((favorites || []).map(f => `${f.platform}:${String(f.login).toLowerCase()}`));

  let cardsHtml = '';
  if (!channels || channels.length === 0) {
    cardsHtml = '<div style="padding:36px 20px;color:#94a3b8;font-size:18px;">Nenhum canal encontrado nesta aba agora. Use a busca acima ou aperte Atualizar.</div>';
  } else {
    for (let i = 0; i < channels.length; i++) {
      const ch = channels[i];
      const isKick = ch.platform === 'kick';
      const isTv = ch.platform === 'direct' || ch.platform === 'partidas';
      const badgeStyle = isKick
        ? 'background:#53fc18;color:#05080b;'
        : (isTv ? 'background:#0ea5e9;color:#fff;' : 'background:#9146ff;color:#fff;');
      const badgeLabel = isKick ? 'KICK' : (isTv ? 'AO VIVO HD' : 'TWITCH');
      const isFav = favSet.has(`${ch.platform}:${String(ch.login).toLowerCase()}`);
      const offlineBadge = ch.isLive === false
        ? '<span class="pill-off">OFFLINE</span>'
        : `<span class="pill-live">● ${ch.viewers > 0 ? formatViewers(ch.viewers) : 'AO VIVO'}</span>`;

      const watchHref = `/?tab=${encodeURIComponent(tab)}&watch=${encodeURIComponent(ch.login)}&plat=${encodeURIComponent(ch.platform)}&name=${encodeURIComponent(ch.displayName)}&mode=hls`;
      const thumbImg = ch.thumb
        ? `<img src="${escapeHtml(ch.thumb)}" style="width:100%;height:146px;display:block;object-fit:cover;background:#090b10;" alt="" />`
        : `<div style="width:100%;height:146px;background:#111420;line-height:146px;text-align:center;color:${isKick ? '#53fc18' : '#a78bfa'};font-weight:bold;font-size:24px;">${badgeLabel}</div>`;

      cardsHtml += `
        <a class="card tv-nav-card" data-card-idx="${i}" tabindex="0" href="${watchHref}">
          <div class="thumb-box">
            ${thumbImg}
            <span class="pill-plat" style="${badgeStyle}">${badgeLabel}</span>
            ${isFav ? '<span class="pill-fav">★</span>' : ''}
            ${offlineBadge}
          </div>
          <div class="card-info">
            <div class="c-name">${escapeHtml(ch.displayName)}</div>
            <div class="c-game" style="color:${isKick ? '#53fc18' : (isTv ? '#38bdf8' : '#c084fc')};">${escapeHtml(ch.game || 'Ao Vivo')}</div>
            <div class="c-title">${escapeHtml(ch.title || 'Clique em OK para assistir')}</div>
          </div>
        </a>`;
    }
  }

  let playerModalHtml = '';
  if (watchInfo && watchInfo.login) {
    const mode = watchInfo.mode || 'hls';
    const baseWatchUrl = `/?tab=${encodeURIComponent(tab)}&watch=${encodeURIComponent(watchInfo.login)}&plat=${encodeURIComponent(watchInfo.platform)}&name=${encodeURIComponent(watchInfo.name)}`;
    const pureHostname = (hostHeader || 'ktvw.pages.dev').split(':')[0];
    const ts = Date.now();
    const isCurrentFav = favSet.has(`${watchInfo.platform}:${String(watchInfo.login).toLowerCase()}`);
    const favActionHref = `/api/saphi-fav?action=${isCurrentFav ? 'remove' : 'add'}&plat=${encodeURIComponent(watchInfo.platform)}&login=${encodeURIComponent(watchInfo.login)}&name=${encodeURIComponent(watchInfo.name)}&returnTo=${encodeURIComponent(baseWatchUrl + '&mode=' + mode)}`;

    let playerBody = '';
    if (mode === 'mp4') {
      playerBody = `
        <video id="tvVideo" src="/stream.mp4?t=${ts}" type="video/mp4" controls autoplay playsinline style="width:100%;height:100%;background:#000;display:block;"></video>
        <script>
          (function(){ var v=document.getElementById('tvVideo'); if(v&&v.play){ try{v.play();}catch(e){} } })();
        </script>`;
    } else if (mode === 'mjpeg') {
      playerBody = `
        <div style="width:100%;height:100%;background:#000;text-align:center;position:relative;">
          <img src="/stream.mjpeg?t=${ts}" style="width:100%;height:92%;object-fit:contain;background:#000;display:block;" alt="Transmissao Ao Vivo" />
          <audio id="tvAudio" src="/stream.mp3?t=${ts}" controls autoplay style="width:76%;height:38px;margin-top:4px;"></audio>
        </div>
        <script>
          (function(){ var a=document.getElementById('tvAudio'); if(a&&a.play){ try{a.play();}catch(e){} } })();
        </script>`;
    } else if (mode === 'embed') {
      const embedUrl = watchInfo.embedUrl || (watchInfo.platform === 'kick'
        ? `https://player.kick.com/${encodeURIComponent(watchInfo.login)}?autoplay=true`
        : `https://player.twitch.tv/?channel=${encodeURIComponent(watchInfo.login)}&parent=${encodeURIComponent(pureHostname)}&autoplay=true`);
      playerBody = `<iframe src="${escapeHtml(embedUrl)}" style="width:100%;height:100%;border:0;background:#000;" allowfullscreen allow="autoplay; fullscreen; encrypted-media"></iframe>`;
    } else {
      // HLS Turbo (720p), Copy (1080p Direto), or Low (480p)
      playerBody = `
        <div id="videoLoader" style="position:absolute;top:44%;left:0;width:100%;text-align:center;z-index:20;pointer-events:none;">
          <span style="display:inline-block;background:rgba(10,12,18,0.9);border:2px solid #53fc18;color:#fff;padding:14px 28px;border-radius:10px;font-size:18px;font-weight:bold;">
            ⚡ Sintonizando ${escapeHtml(watchInfo.name)} (${mode === 'copy' ? '1080p Direto' : (mode === 'low' ? '480p Leve' : '720p Turbo')})...
          </span>
        </div>
        <video id="tvVideo" controls autoplay playsinline style="width:100%;height:100%;background:#000;display:block;"></video>
        <script src="https://cdn.jsdelivr.net/npm/hls.js@1.4.12/dist/hls.min.js"></script>
        <script>
          (function() {
            var v = document.getElementById('tvVideo');
            var loader = document.getElementById('videoLoader');
            var hlsUrl = "/live_hls/index.m3u8?t=${ts}";
            var mp4Url = "/stream.mp4?t=${ts}";
            var triedMp4 = false;
            if (!v) return;

            function hideLoader() { if (loader) loader.style.display = 'none'; }
            v.onplaying = hideLoader;
            v.oncanplay = hideLoader;

            function fallbackMp4() {
              if (triedMp4) {
                window.location.href = "${baseWatchUrl}&mode=mjpeg";
                return;
              }
              triedMp4 = true;
              v.src = mp4Url;
              v.load();
              try { v.play(); } catch (e) {}
            }

            v.onerror = function() { fallbackMp4(); };

            if (v.canPlayType('application/vnd.apple.mpegurl')) {
              v.src = hlsUrl;
              try { v.play(); } catch (e) {}
            } else if (window.Hls && Hls.isSupported()) {
              var hls = new Hls({ enableWorker: false, lowLatencyMode: false, maxBufferLength: 12, liveSyncDurationCount: 3 });
              hls.on(Hls.Events.ERROR, function(event, data) {
                if (data && data.fatal) {
                  if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
                    try { hls.startLoad(); } catch (e) {}
                    return;
                  }
                  try { hls.destroy(); } catch (e) {}
                  fallbackMp4();
                }
              });
              hls.loadSource(hlsUrl);
              hls.attachMedia(v);
              hls.on(Hls.Events.MANIFEST_PARSED, function() {
                try { v.play(); } catch (e) {}
              });
            } else {
              fallbackMp4();
            }
          })();
        </script>`;
    }

    let zapPrevHref = '';
    let zapNextHref = '';
    if (channels && channels.length > 1) {
      let cIdx = channels.findIndex(c => c.login === watchInfo.login);
      if (cIdx === -1) cIdx = 0;
      const pCh = channels[(cIdx - 1 + channels.length) % channels.length];
      const nCh = channels[(cIdx + 1) % channels.length];
      zapPrevHref = `/?tab=${encodeURIComponent(tab)}&watch=${encodeURIComponent(pCh.login)}&plat=${encodeURIComponent(pCh.platform)}&name=${encodeURIComponent(pCh.displayName)}&mode=${encodeURIComponent(mode)}`;
      zapNextHref = `/?tab=${encodeURIComponent(tab)}&watch=${encodeURIComponent(nCh.login)}&plat=${encodeURIComponent(nCh.platform)}&name=${encodeURIComponent(nCh.displayName)}&mode=${encodeURIComponent(mode)}`;
    }

    const zapButtonsHtml = (zapPrevHref && zapNextHref)
      ? `<a class="top-btn tv-nav-modal" tabindex="0" href="${zapPrevHref}" id="prevChBtn" style="background:#f59e0b;color:#000;">▲ Ant.</a>
         <a class="top-btn tv-nav-modal" tabindex="0" href="${zapNextHref}" id="nextChBtn" style="background:#f59e0b;color:#000;">▼ Próx.</a>`
      : '';

    const activeMark = (m) => mode === m ? 'border-color:#ffffff;box-shadow:0 0 10px rgba(255,255,255,0.6);' : '';

    playerModalHtml = `
      <div class="player-modal" id="playerModal">
        <div class="player-bar" id="playerBar">
          <div style="float:left;line-height:52px;font-size:16px;font-weight:bold;color:#fff;max-width:34%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            <span style="color:#53fc18;">●</span> ${escapeHtml(watchInfo.name)}
          </div>
          <div style="float:right;line-height:52px;">
            <a class="top-btn tv-nav-modal" tabindex="0" href="/?tab=${encodeURIComponent(tab)}&stop=1" id="closeBtn" style="background:#dc2626;color:#fff;">✖ Voltar</a>
            ${zapButtonsHtml}
            <a class="top-btn tv-nav-modal" tabindex="0" href="${favActionHref}" style="background:${isCurrentFav ? '#facc15;color:#000;' : '#27272a;color:#fff;'}">${isCurrentFav ? '★ Salvo' : '☆ Favoritar'}</a>
            <a class="top-btn tv-nav-modal" tabindex="0" href="${baseWatchUrl}&mode=hls" style="background:#53fc18;color:#000;${activeMark('hls')}">[1] 720p Turbo</a>
            <a class="top-btn tv-nav-modal" tabindex="0" href="${baseWatchUrl}&mode=copy" style="background:#10b981;color:#fff;${activeMark('copy')}">[2] 1080p Direto</a>
            <a class="top-btn tv-nav-modal" tabindex="0" href="${baseWatchUrl}&mode=low" style="background:#0284c7;color:#fff;${activeMark('low')}">[3] 480p Leve</a>
            <a class="top-btn tv-nav-modal" tabindex="0" href="${baseWatchUrl}&mode=mp4" style="background:#6366f1;color:#fff;${activeMark('mp4')}">[4] MP4</a>
            <a class="top-btn tv-nav-modal" tabindex="0" href="${baseWatchUrl}&mode=mjpeg" style="background:#eab308;color:#000;${activeMark('mjpeg')}">[5] Anti-Falha</a>
          </div>
        </div>
        <div class="player-stage">
          ${playerBody}
        </div>
      </div>`;
  }

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Kick TV Pro • Sala</title>
  <style>
    *, html, body, a, button, input, div {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      padding: 0;
      background-color: #090b10;
      color: #f1f5f9;
      font-family: Arial, Helvetica, sans-serif;
      overflow-x: hidden;
    }
    .header {
      background-color: #10131c;
      border-bottom: 3px solid #53fc18;
      padding: 12px 22px;
      overflow: hidden;
    }
    .brand {
      float: left;
      font-size: 21px;
      font-weight: bold;
      color: #ffffff;
      letter-spacing: 0.3px;
    }
    .logo-k {
      display: inline-block;
      background-color: #53fc18;
      color: #05080b;
      padding: 2px 10px;
      border-radius: 5px;
      margin-right: 8px;
      font-weight: 900;
    }
    .srv-pill {
      float: right;
      background-color: #161b28;
      border: 1px solid ${isMotoG60 ? '#22c55e' : '#38bdf8'};
      color: ${isMotoG60 ? '#4ade80' : '#38bdf8'};
      padding: 5px 12px;
      border-radius: 20px;
      font-size: 13px;
      font-weight: bold;
      margin-top: 2px;
    }
    .menu-bar {
      background-color: #0e1118;
      padding: 10px 18px;
      border-bottom: 1px solid #1e2433;
    }
    .nav-link {
      display: inline-block;
      background-color: #181d2a;
      color: #cbd5e1;
      text-decoration: none;
      font-size: 15px;
      font-weight: bold;
      padding: 9px 15px;
      margin: 3px 4px;
      border-radius: 7px;
      border: 3px solid transparent;
    }
    .nav-link.active {
      background-color: #143311;
      border-color: #53fc18;
      color: #ffffff;
    }
    .nav-link.tw.active {
      background-color: #2c1654;
      border-color: #9146ff;
      color: #ffffff;
    }
    .nav-link.tv.active {
      background-color: #0c2f4a;
      border-color: #38bdf8;
      color: #ffffff;
    }
    .search-box {
      padding: 10px 22px;
      background-color: #111520;
      border-bottom: 1px solid #1e2433;
      overflow: hidden;
    }
    .search-input {
      background-color: #090b10;
      color: #ffffff;
      border: 3px solid #334155;
      padding: 8px 14px;
      font-size: 15px;
      width: 300px;
      border-radius: 6px;
    }
    .search-btn {
      background-color: #53fc18;
      color: #05080b;
      border: 3px solid transparent;
      padding: 8px 16px;
      font-size: 15px;
      font-weight: bold;
      border-radius: 6px;
      margin-left: 6px;
      cursor: pointer;
    }
    .search-btn.tw-btn {
      background-color: #9146ff;
      color: #ffffff;
    }
    .hint-bar {
      float: right;
      color: #94a3b8;
      font-size: 13px;
      line-height: 38px;
    }
    .content {
      padding: 16px 20px 70px 20px;
    }
    .sec-title {
      font-size: 19px;
      font-weight: bold;
      margin-bottom: 12px;
      color: #f8fafc;
    }
    .card {
      display: inline-block;
      vertical-align: top;
      width: 23.2%;
      min-width: 240px;
      margin: 0.75%;
      background-color: #131722;
      border: 3px solid #22293b;
      border-radius: 10px;
      text-decoration: none;
      color: #ffffff;
      overflow: hidden;
    }
    .tv-focused, .card:focus, .nav-link:focus, .top-btn:focus, .search-input:focus, .search-btn:focus {
      border-color: #53fc18 !important;
      background-color: #1e2536 !important;
      box-shadow: 0 0 22px rgba(83, 252, 24, 0.85) !important;
      transform: scale(1.03);
      outline: none !important;
      z-index: 50;
      position: relative;
    }
    .thumb-box {
      position: relative;
      width: 100%;
      height: 146px;
      background-color: #090b10;
    }
    .pill-plat {
      position: absolute;
      top: 7px;
      left: 7px;
      padding: 2px 8px;
      font-size: 11px;
      font-weight: bold;
      border-radius: 4px;
    }
    .pill-fav {
      position: absolute;
      top: 7px;
      right: 7px;
      background: rgba(9, 11, 16, 0.85);
      color: #facc15;
      padding: 2px 7px;
      font-size: 13px;
      font-weight: bold;
      border-radius: 4px;
    }
    .pill-live {
      position: absolute;
      bottom: 7px;
      left: 7px;
      background-color: rgba(9, 11, 16, 0.88);
      color: #53fc18;
      padding: 2px 8px;
      font-size: 12px;
      font-weight: bold;
      border-radius: 4px;
    }
    .pill-off {
      position: absolute;
      bottom: 7px;
      left: 7px;
      background-color: rgba(39, 39, 42, 0.9);
      color: #a1a1aa;
      padding: 2px 8px;
      font-size: 12px;
      font-weight: bold;
      border-radius: 4px;
    }
    .card-info {
      padding: 10px 12px;
    }
    .c-name {
      font-size: 16px;
      font-weight: bold;
      color: #ffffff;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .c-game {
      font-size: 13px;
      font-weight: bold;
      margin-top: 3px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .c-title {
      font-size: 12px;
      color: #94a3b8;
      margin-top: 3px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .player-modal {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background-color: #000000;
      z-index: 9999;
    }
    .player-bar {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 54px;
      background-color: rgba(14, 17, 24, 0.94);
      padding: 0 14px;
      border-bottom: 2px solid #53fc18;
      z-index: 100;
      overflow: hidden;
    }
    .player-stage {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: #000;
    }
    .top-btn {
      display: inline-block;
      line-height: normal;
      padding: 6px 10px;
      margin-left: 4px;
      text-decoration: none;
      font-weight: bold;
      font-size: 12px;
      border-radius: 5px;
      border: 2px solid transparent;
      vertical-align: middle;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">
      <span class="logo-k">KICK</span> STREAM TV PRO • SALA
    </div>
    <div class="srv-pill">● ${isMotoG60 ? 'MOTO G60 TURBO 24H' : 'CLOUD 24H'}</div>
  </div>

  <div class="menu-bar">
    <a class="nav-link tv-nav-menu ${tab === 'kick_pt' ? 'active' : ''}" tabindex="0" href="/?tab=kick_pt">🟢 Kick Brasil</a>
    <a class="nav-link tv-nav-menu ${tab === 'kick_en' ? 'active' : ''}" tabindex="0" href="/?tab=kick_en">🌎 Kick Global</a>
    <a class="nav-link tv-nav-menu ${tab === 'favorites' ? 'active' : ''}" tabindex="0" href="/?tab=favorites">⭐ Favoritos</a>
    <a class="nav-link tw tv-nav-menu ${tab === 'twitch_pt' ? 'active' : ''}" tabindex="0" href="/?tab=twitch_pt">🟣 Twitch Brasil</a>
    <a class="nav-link tv tv-nav-menu ${tab === 'tv_esportes' ? 'active' : ''}" tabindex="0" href="/?tab=tv_esportes">📺 TV &amp; Esportes</a>
    <a class="nav-link tv-nav-menu" tabindex="0" href="/?tab=${encodeURIComponent(tab)}">🔄 Atualizar</a>
  </div>

  <div class="search-box">
    <form method="GET" action="/" style="display:inline;">
      <input type="hidden" name="tab" value="search" />
      <input type="text" name="q" id="searchInput" tabindex="0" value="${escapeHtml(queryText || '')}" class="search-input tv-nav-search" placeholder="Streamer na Kick (ex: coringa, cerol)..." />
      <button type="submit" name="plat" value="kick" tabindex="0" class="search-btn tv-nav-search">Buscar na Kick</button>
      <button type="submit" name="plat" value="twitch" tabindex="0" class="search-btn tw-btn tv-nav-search">Buscar Twitch</button>
    </form>
    <div class="hint-bar">Setas + OK ou Números: [2]▲ [8]▼ [4]◀ [6]▶ [5]OK [0]Voltar</div>
  </div>

  <div class="content">
    <div class="sec-title">${escapeHtml(sectionTitle)} <span style="color:#64748b;font-size:15px;">(${channels ? channels.length : 0} canais)</span></div>
    <div id="cardsGrid">
      ${cardsHtml}
    </div>
  </div>

  ${playerModalHtml}

  <script>
    (function() {
      var modal = document.getElementById('playerModal');
      var playerBar = document.getElementById('playerBar');
      var modalBtns = Array.prototype.slice.call(document.querySelectorAll('.tv-nav-modal'));
      var menuItems = Array.prototype.slice.call(document.querySelectorAll('.tv-nav-menu'));
      var searchItems = Array.prototype.slice.call(document.querySelectorAll('.tv-nav-search'));
      var cardItems = Array.prototype.slice.call(document.querySelectorAll('.tv-nav-card'));

      var currentZone = modal ? 'modal' : (cardItems.length > 0 ? 'cards' : 'menu');
      var currentIdx = 0;
      var barHideTimer = null;

      function wakePlayerBar() {
        if (!playerBar) return;
        playerBar.style.display = 'block';
        if (barHideTimer) clearTimeout(barHideTimer);
        barHideTimer = setTimeout(function() {
          if (playerBar) playerBar.style.display = 'none';
        }, 6000);
      }

      if (modal) {
        wakePlayerBar();
        modal.addEventListener('mousemove', wakePlayerBar);
      }

      if (currentZone === 'menu') {
        for (var m = 0; m < menuItems.length; m++) {
          if (menuItems[m].className.indexOf('active') !== -1) { currentIdx = m; break; }
        }
      }

      function getColumnsCount() {
        if (cardItems.length < 2) return 1;
        var top0 = cardItems[0].getBoundingClientRect().top;
        var cols = 0;
        for (var i = 0; i < cardItems.length; i++) {
          if (Math.abs(cardItems[i].getBoundingClientRect().top - top0) < 30) cols++;
          else break;
        }
        return cols > 0 ? cols : 4;
      }

      function clearAllFocus() {
        var all = document.querySelectorAll('.tv-focused');
        for (var i = 0; i < all.length; i++) {
          all[i].className = all[i].className.replace(/\\btv-focused\\b/g, '').trim();
        }
      }

      function applyFocus() {
        clearAllFocus();
        var list = currentZone === 'modal' ? modalBtns : (currentZone === 'menu' ? menuItems : (currentZone === 'search' ? searchItems : cardItems));
        if (!list || list.length === 0) return;
        if (currentIdx < 0) currentIdx = 0;
        if (currentIdx >= list.length) currentIdx = list.length - 1;
        var el = list[currentIdx];
        if (!el) return;
        if (el.className.indexOf('tv-focused') === -1) el.className += ' tv-focused';
        try { el.focus(); } catch (e) {}
        if (currentZone !== 'modal') {
          try {
            var rect = el.getBoundingClientRect();
            var viewH = window.innerHeight || document.documentElement.clientHeight || 720;
            if (rect.bottom > viewH - 60 || rect.top < 80) {
              window.scrollBy(0, rect.top - (viewH / 2) + (rect.height / 2));
            }
          } catch (e) {}
        }
      }

      function activateFocused() {
        var list = currentZone === 'modal' ? modalBtns : (currentZone === 'menu' ? menuItems : (currentZone === 'search' ? searchItems : cardItems));
        var el = list && list[currentIdx];
        if (!el) return;
        var href = el.getAttribute('href');
        if (href) window.location.href = href;
        else if (el.click) el.click();
      }

      function moveFocus(dir) {
        if (currentZone === 'modal') {
          wakePlayerBar();
          if (dir === 'left') currentIdx = Math.max(0, currentIdx - 1);
          if (dir === 'right') currentIdx = Math.min(modalBtns.length - 1, currentIdx + 1);
          if (dir === 'up') {
            var prevEl = document.getElementById('prevChBtn');
            if (prevEl) { window.location.href = prevEl.getAttribute('href'); return; }
          }
          if (dir === 'down') {
            var nextEl = document.getElementById('nextChBtn');
            if (nextEl) { window.location.href = nextEl.getAttribute('href'); return; }
          }
          applyFocus();
          return;
        }
        if (currentZone === 'menu') {
          if (dir === 'left') currentIdx = Math.max(0, currentIdx - 1);
          else if (dir === 'right') currentIdx = Math.min(menuItems.length - 1, currentIdx + 1);
          else if (dir === 'down') { currentZone = 'search'; currentIdx = 0; }
          applyFocus();
          return;
        }
        if (currentZone === 'search') {
          if (dir === 'left') currentIdx = Math.max(0, currentIdx - 1);
          else if (dir === 'right') currentIdx = Math.min(searchItems.length - 1, currentIdx + 1);
          else if (dir === 'up') { currentZone = 'menu'; currentIdx = 0; }
          else if (dir === 'down' && cardItems.length > 0) { currentZone = 'cards'; currentIdx = 0; }
          applyFocus();
          return;
        }
        if (currentZone === 'cards') {
          var cols = getColumnsCount();
          if (dir === 'left' && currentIdx > 0) currentIdx--;
          else if (dir === 'right' && currentIdx < cardItems.length - 1) currentIdx++;
          else if (dir === 'up') {
            if (currentIdx - cols >= 0) currentIdx -= cols;
            else { currentZone = 'search'; currentIdx = 0; }
          } else if (dir === 'down') {
            if (currentIdx + cols < cardItems.length) currentIdx += cols;
            else currentIdx = cardItems.length - 1;
          }
          applyFocus();
        }
      }

      document.addEventListener('keydown', function(e) {
        var activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
        var isTyping = (activeTag === 'input' && document.activeElement.type === 'text');
        var k = e.keyCode || e.which;

        if (modal) wakePlayerBar();

        if (k === 27 || k === 461 || k === 10009 || (!isTyping && (k === 8 || k === 48 || k === 96))) {
          if (modal) {
            e.preventDefault();
            var closeEl = document.getElementById('closeBtn');
            if (closeEl) window.location.href = closeEl.getAttribute('href');
            return;
          }
        }
        if (isTyping) {
          if (k === 40) {
            e.preventDefault();
            document.activeElement.blur();
            currentZone = cardItems.length > 0 ? 'cards' : 'menu';
            currentIdx = 0;
            applyFocus();
          }
          return;
        }

        if (k === 37 || k === 52 || k === 100) { e.preventDefault(); moveFocus('left'); }
        else if (k === 39 || k === 54 || k === 102) { e.preventDefault(); moveFocus('right'); }
        else if (k === 38 || k === 50 || k === 98) { e.preventDefault(); moveFocus('up'); }
        else if (k === 40 || k === 56 || k === 104) { e.preventDefault(); moveFocus('down'); }
        else if (k === 13 || k === 53 || k === 101) { e.preventDefault(); activateFocused(); }
        else if (k === 403) { window.location.href = '/?tab=kick_pt'; }
        else if (k === 404) { window.location.href = '/?tab=favorites'; }
        else if (k === 405) { window.location.href = '/?tab=tv_esportes'; }
        else if (k === 406) { window.location.reload(); }
      }, true);

      setTimeout(applyFocus, 100);
    })();
  </script>
</body>
</html>`;
}

module.exports = { renderSaphiPage };
