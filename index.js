const mineflayer = require('mineflayer');
const { Movements, pathfinder, goals } = require('mineflayer-pathfinder');
const { GoalBlock, GoalFollow, GoalNear } = goals;
const pvp = require('mineflayer-pvp').plugin;
const collectBlock = require('mineflayer-collectblock').plugin;
const tool = require('mineflayer-tool').plugin;
const armorManager = require('mineflayer-armor-manager');
const config = require('./settings.json');
const express = require('express');
const http = require('http');
const https = require('https');

// ============================================================
// EXPRESS SERVER - Keep Render/Aternos alive
// ============================================================
const app = express();
const PORT = process.env.PORT || 5000;

let botState = {
  connected: false,
  lastActivity: Date.now(),
  reconnectAttempts: 0,
  startTime: Date.now(),
  errors: []
};

app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${config.name} Status</title>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #0f172a; color: #f8fafc; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; overflow: hidden; }
          .container { background: #1e293b; padding: 40px; border-radius: 20px; box-shadow: 0 0 50px rgba(45, 212, 191, 0.2); text-align: center; width: 400px; border: 1px solid #334155; transition: box-shadow 0.3s ease; }
          h1 { margin-bottom: 30px; font-size: 24px; color: #ccfbf1; display: flex; align-items: center; justify-content: center; gap: 10px; }
          .stat-card { background: #0f172a; padding: 15px; margin: 15px 0; border-radius: 12px; border-left: 5px solid #2dd4bf; text-align: left; box-shadow: 5px 5px 15px rgba(0, 0, 0, 0.3); position: relative; overflow: hidden; }
          .label { font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: 1px; }
          .value { font-size: 18px; font-weight: bold; color: #2dd4bf; text-shadow: 0 0 10px rgba(45, 212, 191, 0.5); margin-top: 5px; }
          .status-dot { height: 12px; width: 12px; border-radius: 50%; display: inline-block; margin-right: 8px; box-shadow: 0 0 10px currentColor; transition: color 0.3s ease, box-shadow 0.3s ease; background-color: currentColor; }
          #live-indicator { background-color: currentColor; }
          .pulse { animation: pulse 2s infinite; }
          @keyframes pulse { 0% { opacity: 1; transform: scale(1); } 50% { opacity: 0.5; transform: scale(1.1); } 100% { opacity: 1; transform: scale(1); } }
          .btn-guide { display: inline-block; margin-top: 20px; padding: 12px 24px; background: #2dd4bf; color: #0f172a; text-decoration: none; border-radius: 8px; font-weight: bold; box-shadow: 0 0 15px rgba(45, 212, 191, 0.4); transition: transform 0.2s; }
          .btn-guide:hover { transform: translateY(-2px); }
          .connection-bar { height: 4px; background: #334155; width: 100%; margin-top: 20px; border-radius: 2px; overflow: hidden; }
          .connection-fill { height: 100%; width: 100%; background: #2dd4bf; animation: loading 2s infinite linear; transform-origin: 0% 50%; }
          @keyframes loading { 0% { transform: translateX(-100%); } 100% { transform: translateX(100%); } }
        </style>
      </head>
      <body>
        <div class="container" id="main-container">
          <h1><span id="live-indicator" class="status-dot pulse" style="color: #ef4444;"></span> ${config.name}</h1>
          <div class="stat-card"><div class="label">Status</div><div class="value" id="status-text">Connecting...</div></div>
          <div class="stat-card"><div class="label">Uptime</div><div class="value" id="uptime-text">0h 0m 0s</div></div>
          <div class="stat-card"><div class="label">Coordinates</div><div class="value" id="coords-text">Waiting...</div></div>
          <div class="stat-card"><div class="label">Server</div><div class="value">${config.server.ip}</div></div>
          <a href="/tutorial" class="btn-guide">View Setup Guide</a>
          <div class="connection-bar"><div class="connection-fill" id="activity-bar"></div></div>
          <p style="color: #64748b; font-size: 12px; margin-top: 15px;">Live connection to Bot Process</p>
        </div>
        <script>
          const formatUptime = (seconds) => { const h = Math.floor(seconds / 3600); const m = Math.floor((seconds % 3600) / 60); const s = seconds % 60; return \`\${h}h \${m}m \${s}s\`; };
          const updateStats = async () => {
            try {
              const res = await fetch('/health');
              const data = await res.json();
              const statusText = document.getElementById('status-text');
              const uptimeText = document.getElementById('uptime-text');
              const coordsText = document.getElementById('coords-text');
              const liveDot = document.getElementById('live-indicator');
              const container = document.getElementById('main-container');
              if (data.status === 'connected') { statusText.innerHTML = '<span class="status-dot" style="color: #4ade80;"></span> Online & Running'; statusText.style.color = '#2dd4bf'; liveDot.style.color = '#4ade80'; container.style.boxShadow = '0 0 50px rgba(45, 212, 191, 0.2)'; }
              else { statusText.innerHTML = '<span class="status-dot" style="color: #f87171;"></span> Reconnecting...'; statusText.style.color = '#f87171'; liveDot.style.color = '#f87171'; container.style.boxShadow = '0 0 50px rgba(248, 113, 113, 0.2)'; }
              uptimeText.innerText = formatUptime(data.uptime);
              if (data.coords) { coordsText.innerText = \`Coords: \${Math.floor(data.coords.x)}, \${Math.floor(data.coords.y)}, \${Math.floor(data.coords.z)}\`; }
              else { coordsText.innerText = 'Unknown Location'; }
            } catch (e) {
              document.getElementById('status-text').innerText = 'System Offline';
              document.getElementById('live-indicator').style.color = '#64748b';
            }
          };
          setInterval(updateStats, 1000);
          updateStats();
        </script>
      </body>
    </html>
  `);
});

app.get('/tutorial', (req, res) => {
  res.send(`
    <html><head><title>${config.name} - Setup Guide</title>
    <style>
      body { font-family: 'Segoe UI', sans-serif; background: #0f172a; color: #cbd5e1; padding: 40px; max-width: 800px; margin: 0 auto; line-height: 1.6; }
      h1, h2 { color: #2dd4bf; } h1 { border-bottom: 2px solid #334155; padding-bottom: 10px; }
      .card { background: #1e293b; padding: 25px; border-radius: 12px; margin-bottom: 20px; border: 1px solid #334155; }
      a { color: #38bdf8; text-decoration: none; }
      code { background: #334155; padding: 2px 6px; border-radius: 4px; color: #e2e8f0; font-family: monospace; }
      .btn-home { display: inline-block; margin-bottom: 20px; padding: 8px 16px; background: #334155; color: white; border-radius: 6px; text-decoration: none; }
    </style></head><body>
    <a href="/" class="btn-home">Back to Dashboard</a>
    <h1>Setup Guide</h1>
    <div class="card"><h2>Step 1: Aternos</h2><ol><li>Install <strong>Paper/Bukkit</strong>.</li><li>Enable <strong>Cracked</strong> mode.</li><li>Install <code>ViaVersion</code>, <code>ViaBackwards</code>, <code>ViaRewind</code>.</li></ol></div>
    <div class="card"><h2>Step 2: GitHub</h2><ol><li>Edit <code>settings.json</code>.</li><li>Upload to GitHub.</li></ol></div>
    <div class="card"><h2>Step 3: Render</h2><ol><li>Web Service from GitHub.</li><li>Build: <code>npm install</code></li><li>Start: <code>npm start</code></li><li>Set <code>NODE_VERSION=22</code> in environment.</li></ol></div>
    <p style="text-align:center;margin-top:40px;color:#64748b;">AFK Bot</p>
    </body></html>
  `);
});

app.get('/health', (req, res) => {
  res.json({
    status: botState.connected ? 'connected' : 'disconnected',
    uptime: Math.floor((Date.now() - botState.startTime) / 1000),
    coords: (bot && bot.entity) ? bot.entity.position : null,
    lastActivity: botState.lastActivity,
    reconnectAttempts: botState.reconnectAttempts,
    memoryUsage: process.memoryUsage().heapUsed / 1024 / 1024
  });
});

app.get('/ping', (req, res) => res.send('pong'));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[Server] HTTP server started on port ${PORT}`);
});

function formatUptime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h}h ${m}m ${s}s`;
}

// ============================================================
// SELF-PING - Prevent Render from sleeping
// ============================================================
const SELF_PING_INTERVAL = 10 * 60 * 1000;

function startSelfPing() {
  setInterval(() => {
    const url = process.env.RENDER_EXTERNAL_URL || `http://localhost:${PORT}`;
    const protocol = url.startsWith('https') ? https : http;
    protocol.get(`${url}/ping`, (res) => {}).on('error', (err) => {
      console.log(`[KeepAlive] Self-ping failed: ${err.message}`);
    });
  }, SELF_PING_INTERVAL);
  console.log('[KeepAlive] Self-ping system started (every 10 min)');
}
startSelfPing();

// ============================================================
// MEMORY MONITORING
// ============================================================
setInterval(() => {
  const mem = process.memoryUsage();
  const heapMB = (mem.heapUsed / 1024 / 1024).toFixed(2);
  console.log(`[Memory] Heap: ${heapMB} MB`);
}, 5 * 60 * 1000);

// ============================================================
// BOT CREATION WITH RECONNECTION LOGIC
// ============================================================
let bot = null;
let activeIntervals = [];
let reconnectTimeout = null;
let isReconnecting = false;

function clearAllIntervals() {
  console.log(`[Cleanup] Clearing ${activeIntervals.length} intervals`);
  activeIntervals.forEach(id => clearInterval(id));
  activeIntervals = [];
}

function addInterval(callback, delay) {
  const id = setInterval(callback, delay);
  activeIntervals.push(id);
  return id;
}

function getReconnectDelay() {
  const baseDelay = config.utils['auto-reconnect-delay'] || 2000;
  const maxDelay = config.utils['max-reconnect-delay'] || 15000;
  return Math.min(baseDelay + (botState.reconnectAttempts * 1000), maxDelay);
}

function createBot() {
  if (isReconnecting) {
    console.log('[Bot] Already reconnecting, skipping...');
    return;
  }

  if (bot) {
    clearAllIntervals();
    try { bot.removeAllListeners(); bot.end(); }
    catch (e) { console.log('[Cleanup] Error ending previous bot:', e.message); }
    bot = null;
  }

  console.log(`[Bot] Creating bot instance...`);
  console.log(`[Bot] Connecting to ${config.server.ip}:${config.server.port}`);

  try {
    bot = mineflayer.createBot({
      username: config['bot-account'].username,
      password: config['bot-account'].password || undefined,
      auth: config['bot-account'].type,
      host: config.server.ip,
      port: config.server.port,
      version: config.server.version,
      hideErrors: false,
      checkTimeoutInterval: 120000
    });

    // --- load all plugins ---
    bot.loadPlugin(pathfinder);
    bot.loadPlugin(pvp);
    bot.loadPlugin(collectBlock);
    bot.loadPlugin(tool);
    bot.loadPlugin(armorManager);

    const connectionTimeout = setTimeout(() => {
      if (!botState.connected) {
        console.log('[Bot] Connection timeout - no spawn received');
        scheduleReconnect();
      }
    }, 60000);

    bot.once('spawn', () => {
      clearTimeout(connectionTimeout);
      botState.connected = true;
      botState.lastActivity = Date.now();
      botState.reconnectAttempts = 0;
      isReconnecting = false;

      console.log(`[Bot] [+] Successfully spawned on server!`);
      if (config.discord && config.discord.events.connect) {
        sendDiscordWebhook(`[+] **Connected** to \`${config.server.ip}\``, 0x4ade80);
      }

      const mcData = require('minecraft-data')(config.server.version);
      const defaultMove = new Movements(bot, mcData);
      defaultMove.allowFreeMotion = false;
      defaultMove.canDig = true;          // allow mining paths
      defaultMove.liquidCost = 1000;
      defaultMove.fallDamageCost = 1000;

      initializeModules(bot, mcData, defaultMove);
      setupLeaveRejoin(bot, createBot);

      setTimeout(() => {
        if (bot && botState.connected) {
          bot.chat('/gamerule sendCommandFeedback false');
        }
      }, 3000);

      setTimeout(() => {
        if (bot && botState.connected) {
          bot.chat('/gamemode creative');
          console.log('[INFO] Attempted to set creative mode (requires OP)');
        }
      }, 3000);

      bot.on('messagestr', (message) => {
        if (message.includes('commands.gamemode.success.self') ||
            message.includes('Set own game mode to Creative Mode')) {
          console.log('[INFO] Bot is now in Creative Mode.');
          bot.chat('/gamerule sendCommandFeedback false');
        }
      });
    });

    bot.on('end', (reason) => {
      console.log(`[Bot] Disconnected: ${reason || 'Unknown reason'}`);
      botState.connected = false;
      clearAllIntervals();
      if (config.discord && config.discord.events.disconnect && reason !== 'Periodic Rejoin') {
        sendDiscordWebhook(`[-] **Disconnected**: ${reason || 'Unknown'}`, 0xf87171);
      }
      if (config.utils['auto-reconnect']) scheduleReconnect();
    });

    bot.on('kicked', (reason) => {
      console.log(`[Bot] Kicked: ${reason}`);
      botState.connected = false;
      botState.errors.push({ type: 'kicked', reason, time: Date.now() });
      clearAllIntervals();
      if (config.discord && config.discord.events.disconnect) {
        sendDiscordWebhook(`[!] **Kicked**: ${reason}`, 0xff0000);
      }
      if (config.utils['auto-reconnect']) scheduleReconnect();
    });

    bot.on('error', (err) => {
      console.log(`[Bot] Error: ${err.message}`);
      botState.errors.push({ type: 'error', message: err.message, time: Date.now() });
    });

  } catch (err) {
    console.log(`[Bot] Failed to create bot: ${err.message}`);
    scheduleReconnect();
  }
}

function scheduleReconnect() {
  if (reconnectTimeout) clearTimeout(reconnectTimeout);
  if (isReconnecting) return;
  isReconnecting = true;
  botState.reconnectAttempts++;
  const delay = getReconnectDelay();
  console.log(`[Bot] Reconnecting in ${delay / 1000}s (attempt #${botState.reconnectAttempts})`);
  reconnectTimeout = setTimeout(() => {
    isReconnecting = false;
    createBot();
  }, delay);
}

// ============================================================
// MODULE INITIALIZATION
// ============================================================
function initializeModules(bot, mcData, defaultMove) {
  console.log('[Modules] Initializing all modules...');

  // ---------- AUTO AUTH ----------
  if (config.utils['auto-auth'].enabled) {
    const password = config.utils['auto-auth'].password;
    setTimeout(() => {
      bot.chat(`/register ${password} ${password}`);
      bot.chat(`/login ${password}`);
      console.log('[Auth] Sent login commands');
    }, 1000);
  }

  // ---------- CHAT MESSAGES ----------
  if (config.utils['chat-messages'].enabled) {
    const messages = config.utils['chat-messages'].messages;
    if (config.utils['chat-messages'].repeat) {
      let i = 0;
      addInterval(() => {
        if (bot && botState.connected) {
          bot.chat(messages[i]);
          botState.lastActivity = Date.now();
          i = (i + 1) % messages.length;
        }
      }, config.utils['chat-messages']['repeat-delay'] * 1000);
    } else {
      messages.forEach((msg, idx) => setTimeout(() => bot.chat(msg), idx * 1000));
    }
  }

  // ---------- MOVE TO POSITION ----------
  if (config.position.enabled) {
    bot.pathfinder.setMovements(defaultMove);
    bot.pathfinder.setGoal(new GoalBlock(config.position.x, config.position.y, config.position.z));
  }

  // ---------- ANTI-AFK ----------
  if (config.utils['anti-afk'].enabled) {
    addInterval(() => {
      if (bot && botState.connected) {
        bot.setControlState('jump', true);
        setTimeout(() => { if (bot) bot.setControlState('jump', false); }, 100);
        botState.lastActivity = Date.now();
      }
    }, 3000);
    if (config.utils['anti-afk'].sneak) bot.setControlState('sneak', true);
  }

  // ---------- SMART BRAIN ----------
  startSmartBrain(bot, mcData, defaultMove);

  // ---------- BEDS ----------
  if (config.modules.beds) bedModule(bot, mcData);

  // ---------- CHAT RESPOND ----------
  if (config.modules.chat) chatModule(bot);

  // ---------- PERIODIC REJOIN ----------
  if (config.utils['periodic-rejoin'] && config.utils['periodic-rejoin'].enabled) {
    periodicRejoin(bot);
  }

  console.log('[Modules] All modules initialized!');
}

const setupLeaveRejoin = require('./leaveRejoin');

function periodicRejoin(bot) {
  console.log('[Rejoin] Using new leaveRejoin system.');
}

// ============================================================
// SMART BRAIN — mine, gear up, trade, hunt players
// ============================================================
let brainState = 'IDLE';
let brainTarget = null;

const SMART = {
  huntRange: 25,
  giveUpRange: 40,
  lowHealth: 10,
  eatFood: 14,
  villagerRange: 32,
  mineRange: 64,
  mineCount: 6
};

function startSmartBrain(bot, mcData, defaultMove) {
  console.log('[Brain] Smart brain starting');

  const dist = (a, b) => a.position.distanceTo(b.position);

  const nearestPlayer = (range) => {
    let best = null, bestDist = range;
    for (const p of Object.values(bot.players)) {
      if (!p.entity || p.username === bot.username) continue;
      const d = dist(p.entity, bot.entity);
      if (d < bestDist) { bestDist = d; best = p.entity; }
    }
    return best;
  };

  const nearestVillager = (range) => {
    return bot.nearestEntity(e => e.name === 'villager' && dist(e, bot.entity) < range);
  };

  const equipBestGear = async () => {
    try { await bot.armorManager.equipAll(); } catch (_) {}
    const items = bot.inventory.items();
    const sword = items.find(i => i.name.endsWith('_sword'));
    const axe   = items.find(i => i.name.endsWith('_axe'));
    const weapon = sword || axe;
    if (weapon) { try { await bot.equip(weapon, 'hand'); } catch (_) {} }
    const shield = items.find(i => i.name === 'shield');
    if (shield) { try { await bot.equip(shield, 'off-hand'); } catch (_) {} }
  };

  const eatIfHungry = async () => {
    if (bot.food > SMART.eatFood) return false;
    const food = bot.inventory.items().find(i => {
      const d = mcData.itemsByName[i.name];
      return d && d.food;
    });
    if (!food) return false;
    try {
      await bot.equip(food, 'hand');
      await bot.consume();
      console.log('[Brain] Ate', food.name);
      return true;
    } catch (e) {
      console.log('[Brain] Eat failed:', e.message);
      return false;
    }
  };

  const stopAllMovement = () => {
    try { bot.pvp.stop(); } catch (_) {}
    try { bot.pathfinder.setGoal(null); } catch (_) {}
  };

  const decide = async () => {
    if (!bot || !botState.connected) return;

    if (bot.health < SMART.lowHealth || bot.food < SMART.eatFood) {
      if (await eatIfHungry()) { brainState = 'EAT'; return; }
    }

    if (config.combat && config.combat['attack-players'] !== false) {
      const enemy = nearestPlayer(SMART.huntRange);
      if (enemy) { brainTarget = enemy; brainState = 'COMBAT'; return; }
    }

    if (config.trading && config.trading.enabled !== false) {
      const v = nearestVillager(SMART.villagerRange);
      const emeralds = bot.inventory.items().find(i => i.name === 'emerald');
      const hasLoot = bot.inventory.items().some(i =>
        ['wheat','coal','iron_ingot','raw_iron','paper','book'].includes(i.name)
      );
      if (v && (emeralds || hasLoot)) { brainTarget = v; brainState = 'TRADING'; return; }
    }

    brainState = 'MINING';
  };

  const mineDiamonds = async () => {
    const ore = bot.registry.blocksByName.diamond_ore;
    if (!ore) { brainState = 'IDLE'; return; }

    const blocks = bot.findBlocks({
      matching: ore.id,
      maxDistance: SMART.mineRange,
      count: SMART.mineCount
    });

    if (!blocks.length) {
      const p = bot.entity.position;
      bot.pathfinder.setMovements(defaultMove);
      bot.pathfinder.setGoal(new GoalNear(p.x + 16, p.y, p.z + 16, 3));
      await new Promise(r => setTimeout(r, 4000));
      brainState = 'IDLE';
      return;
    }

    console.log(`[Brain] Mining ${blocks.length} diamond ore(s)`);
    try {
      await bot.collectBlock.collect(blocks, { ignoreNoPath: true });
    } catch (e) {
      console.log('[Brain] Mine error:', e.message);
    }
    brainState = 'IDLE';
  };

  const fight = async () => {
    if (!brainTarget || !brainTarget.isValid) { brainState = 'IDLE'; return; }
    const d = dist(brainTarget, bot.entity);
    if (d > SMART.giveUpRange) { stopAllMovement(); brainTarget = null; brainState = 'IDLE'; return; }

    await eatIfHungry();
    await equipBestGear();

    bot.pathfinder.setMovements(defaultMove);
    bot.pathfinder.setGoal(new GoalFollow(brainTarget, 2), true);
    bot.pvp.attack(brainTarget);

    if (!brainTarget.isValid || dist(brainTarget, bot.entity) > SMART.giveUpRange) {
      stopAllMovement();
      brainTarget = null;
      brainState = 'IDLE';
    }
  };

  const trade = async () => {
    if (!brainTarget || !brainTarget.isValid) { brainState = 'IDLE'; return; }

    try {
      bot.pathfinder.setMovements(defaultMove);
      bot.pathfinder.setGoal(new GoalNear(
        brainTarget.position.x,
        brainTarget.position.y,
        brainTarget.position.z,
        2
      ));
      await new Promise(r => setTimeout(r, 2000));

      const villager = await bot.openVillager(brainTarget);

      const idx = villager.trades.findIndex(t => {
        const out = t.outputItem?.name || '';
        if (out === 'diamond') return true;
        if (out.endsWith('_sword') || out.endsWith('_pickaxe')) return true;
        if (out.endsWith('_chestplate') || out.endsWith('_helmet')) return true;
        if (out === 'emerald') return true;
        return false;
      });

      if (idx === -1) {
        console.log('[Brain] No useful villager trade');
      } else {
        const t = villager.trades[idx];
        const max = t.maximumNbTradeUses || 1;
        await bot.trade(villager, idx, Math.min(max, 3));
        console.log('[Brain] Traded', t.outputItem?.name);
      }
      villager.close();
    } catch (e) {
      console.log('[Brain] Trade error:', e.message);
    }

    brainTarget = null;
    brainState = 'IDLE';
  };

  const loop = async () => {
    if (!bot || !botState.connected) { brainState = 'IDLE'; return; }
    try {
      if (brainState === 'IDLE')    await decide();
      else if (brainState === 'MINING')  await mineDiamonds();
      else if (brainState === 'COMBAT')  await fight();
      else if (brainState === 'TRADING') await trade();
      else if (brainState === 'EAT')     { await eatIfHungry(); brainState = 'IDLE'; }
    } catch (e) {
      console.log('[Brain] Loop error:', e.message);
      stopAllMovement();
      brainState = 'IDLE';
    }
    botState.lastActivity = Date.now();
  };

  addInterval(loop, 1000);
  equipBestGear().catch(() => {});
  console.log('[Brain] Smart brain initialized');
}

// ============================================================
// BED MODULE
// ============================================================
function bedModule(bot, mcData) {
  addInterval(async () => {
    if (!bot || !botState.connected) return;
    try {
      const isNight = bot.time.timeOfDay >= 12500 && bot.time.timeOfDay <= 23500;
      if (config.beds['place-night'] && isNight && !bot.isSleeping) {
        const bedBlock = bot.findBlock({
          matching: block => block.name.includes('bed'),
          maxDistance: 8
        });
        if (bedBlock) {
          try { await bot.sleep(bedBlock); console.log('[Bed] Sleeping...'); }
          catch (e) {}
        }
      }
    } catch (e) {
      console.log('[Bed] Error:', e.message);
    }
  }, 10000);
}

// ============================================================
// CHAT MODULE
// ============================================================
function chatModule(bot) {
  bot.on('chat', (username, message) => {
    if (!bot || username === bot.username) return;
    try {
      if (config.chat.respond) {
        const lowerMsg = message.toLowerCase();
        if (lowerMsg.includes('hello') || lowerMsg.includes('hi')) {
          bot.chat(`Hello, ${username}!`);
        }
        if (message.startsWith('!tp ')) {
          const target = message.split(' ')[1];
          if (target) bot.chat(`/tp ${target}`);
        }
      }
    } catch (e) {
      console.log('[Chat] Error:', e.message);
    }
  });
}

// ============================================================
// CONSOLE COMMANDS
// ============================================================
const readline = require('readline');
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: false
});

rl.on('line', (line) => {
  if (!bot || !botState.connected) {
    console.log('[Console] Bot not connected');
    return;
  }
  const trimmed = line.trim();
  if (trimmed.startsWith('say ')) bot.chat(trimmed.slice(4));
  else if (trimmed.startsWith('cmd ')) bot.chat('/' + trimmed.slice(4));
  else if (trimmed === 'status') console.log(`Connected: ${botState.connected}, Uptime: ${formatUptime(Math.floor((Date.now() - botState.startTime) / 1000))}`);
  else if (trimmed === 'reconnect') { console.log('[Console] Manual reconnect'); bot.end(); }
  else bot.chat(trimmed);
});

// ============================================================
// DISCORD WEBHOOK
// ============================================================
function sendDiscordWebhook(content, color = 0x0099ff) {
  if (!config.discord || !config.discord.enabled || !config.discord.webhookUrl || config.discord.webhookUrl.includes('YOUR_DISCORD')) return;

  const protocol = config.discord.webhookUrl.startsWith('https') ? https : http;
  const urlParts = new URL(config.discord.webhookUrl);

  const payload = JSON.stringify({
    username: config.name,
    embeds: [{
      description: content,
      color: color,
      timestamp: new Date().toISOString(),
      footer: { text: 'Slobos AFK Bot' }
    }]
  });

  const options = {
    hostname: urlParts.hostname,
    port: 443,
    path: urlParts.pathname + urlParts.search,
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Content-Length': payload.length }
  };

  const req = protocol.request(options, (res) => {});
  req.on('error', (e) => console.log(`[Discord] Error sending webhook: ${e.message}`));
  req.write(payload);
  req.end();
}

// ============================================================
// CRASH RECOVERY
// ============================================================
process.on('uncaughtException', (err) => {
  console.log(`[FATAL] Uncaught Exception: ${err.message}`);
  botState.errors.push({ type: 'uncaught', message: err.message, time: Date.now() });
  if (config.utils['auto-reconnect']) {
    clearAllIntervals();
    setTimeout(() => scheduleReconnect(), 1000);
  }
});

process.on('unhandledRejection', (reason, promise) => {
  console.log(`[FATAL] Unhandled Rejection: ${reason}`);
  botState.errors.push({ type: 'rejection', message: String(reason), time: Date.now() });
});

process.on('SIGTERM', () => {
  console.log('[System] SIGTERM received.');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('[System] Manual stop requested. Exiting...');
  process.exit(0);
});

// ============================================================
// START
// ============================================================
console.log('='.repeat(50));
console.log('  Minecraft AFK Bot v3.0 - Smart Brain Edition');
console.log('='.repeat(50));
console.log(`Server: ${config.server.ip}:${config.server.port}`);
console.log(`Version: ${config.server.version}`);
console.log(`Auto-Reconnect: ${config.utils['auto-reconnect'] ? 'Enabled' : 'Disabled'}`);
console.log('='.repeat(50));

createBot();
