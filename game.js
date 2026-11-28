var FIREBASE_URL = "https://metin-kosu-default-rtdb.firebaseio.com/";

// RETRO SES MOTORU (Ek dosya gerektirmez)
var audioCtx = null;
function playSfx(type) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    var now = audioCtx.currentTime;

    if (type === 'jump') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(450, now + 0.12);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now); osc.stop(now + 0.12);
    } else if (type === 'sword') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.1);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now); osc.stop(now + 0.1);
    } else if (type === 'coin') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1320, now + 0.06);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now); osc.stop(now + 0.18);
    } else if (type === 'hit') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(45, now + 0.18);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now); osc.stop(now + 0.18);
    } else if (type === 'win') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(554, now + 0.08);
      osc.frequency.setValueAtTime(659, now + 0.16);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.start(now); osc.stop(now + 0.3);
    }
  } catch (e) {}
}

var canvas = document.getElementById('gameCanvas');
var ctx = canvas.getContext('2d');

function resize() {
  canvas.width = canvas.parentElement.clientWidth || window.innerWidth;
  canvas.height = canvas.parentElement.clientHeight || 300;
}
window.addEventListener('resize', resize);
resize();

var playerId = localStorage.getItem('m_pid') || ('usr_' + Math.floor(Math.random() * 999999));
localStorage.setItem('m_pid', playerId);
var playerName = localStorage.getItem('m_pname') || ('Savasci_' + playerId.slice(-3));

var yang = parseInt(localStorage.getItem('m_yang')) || 250;
var ep = parseInt(localStorage.getItem('m_ep')) || 20;
var scrolls = parseInt(localStorage.getItem('m_scrolls')) || 1;
var bestDist = parseInt(localStorage.getItem('m_best')) || 0;
var swordLevel = parseInt(localStorage.getItem('m_sword')) || 0;
var guildName = localStorage.getItem('m_gname') || '';
var guildBank = parseInt(localStorage.getItem('m_gbank')) || 0;
var guildLvl = parseInt(localStorage.getItem('m_glvl')) || 1;
var onlineScores = [];

var hp = 100, dist = 0, speed = 4.5, baseDmg = 15;
var gameOver = false, isPaused = false, groundHeight = 52, bgOffset = 0, helpCooldown = 0;

var player = { x: 48, y: 0, w: 30, h: 48, vy: 0, gravity: 0.65, jumpPower: -12.0, jumpsLeft: 2, attacking: false, attackTimer: 0, runFrame: 0 };
var entities = [], platforms = [], items = [], particles = [];
var spawnTimer = 0, platTimer = 40;
var bgProps = [{ x: 60, type: 'house' }, { x: 220, type: 'tree' }, { x: 380, type: 'torch' }, { x: 520, type: 'house' }];
var clouds = [{ x: 50, y: 45, w: 90 }, { x: 240, y: 75, w: 120 }];

function saveData() {
  localStorage.setItem('m_pname', playerName); localStorage.setItem('m_yang', yang);
  localStorage.setItem('m_ep', ep); localStorage.setItem('m_scrolls', scrolls);
  localStorage.setItem('m_best', bestDist); localStorage.setItem('m_sword', swordLevel);
  localStorage.setItem('m_gname', guildName); localStorage.setItem('m_gbank', guildBank);
  localStorage.setItem('m_glvl', guildLvl);
}
function changePlayerName() {
  var newName = prompt('Yeni Savasci Adinizi Girin:', playerName);
  if (newName && newName.trim().length >= 2) {
    playerName = newName.trim().slice(0, 12);
    saveData(); updateUI(); syncFirebase();
    showMsg('Ismin ' + playerName + ' oldu!', '#00ff00');
  }
}

function syncFirebase() {
  if (!FIREBASE_URL) return;
  var cleanUrl = FIREBASE_URL.replace(/\/$/, '');
  fetch(cleanUrl + '/players/' + playerId + '.json', {
    method: 'PUT',
    body: JSON.stringify({ name: playerName, best: bestDist, guild: guildName || 'Yok', sword: swordLevel })
  }).then(function() { return fetch(cleanUrl + '/players.json'); })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (!data) return;
      var arr = [];
      for (var k in data) arr.push(data[k]);
      arr.sort(function(a, b) { return b.best - a.best; });
      onlineScores = arr.slice(0, 3);
      updateUI();
    }).catch(function() {});

  if (guildName) {
    fetch(cleanUrl + '/guilds/' + encodeURIComponent(guildName) + '.json')
      .then(function(r) { return r.json(); })
      .then(function(gData) {
        if (gData && typeof gData.bank === 'number') {
          guildBank = gData.bank;
          guildLvl = Math.max(1, Math.floor(guildBank / 300) + 1);
          saveData(); updateUI();
        }
      }).catch(function() {});
  }
}

function updateCloudGuildBank(delta) {
  guildBank = Math.max(0, guildBank + delta);
  guildLvl = Math.max(1, Math.floor(guildBank / 300) + 1);
  saveData();
  if (!FIREBASE_URL || !guildName) return;
  var cleanUrl = FIREBASE_URL.replace(/\/$/, '');
  fetch(cleanUrl + '/guilds/' + encodeURIComponent(guildName) + '.json', {
    method: 'PUT',
    body: JSON.stringify({ bank: guildBank, lastBy: playerName })
  }).then(function() { syncFirebase(); }).catch(function() {});
}

function switchTab(tabId, el) {
  var tabs = document.querySelectorAll('.tab');
  var contents = document.querySelectorAll('.tab-content');
  for (var i = 0; i < tabs.length; i++) tabs[i].style.color = '#a89070';
  for (var j = 0; j < contents.length; j++) contents[j].style.display = 'none';
  el.style.color = '#ffd700';
  document.getElementById('tab-' + tabId).style.display = 'flex';
  syncFirebase(); updateUI();
}
function watchRewardedAd() {
  isPaused = true;
  var modal = document.getElementById('ad-modal'), timerEl = document.getElementById('ad-timer'), sec = 5;
  modal.style.display = 'flex'; timerEl.innerText = sec;
  var iv = setInterval(function() {
    sec--; timerEl.innerText = sec;
    if (sec <= 0) {
      clearInterval(iv); modal.style.display = 'none'; isPaused = false;
      yang += 150; ep += 10; saveData(); updateUI(); playSfx('win');
      showMsg('Reklam Sandigi Acildi! +150 Yang ve +10 EP!', '#00ff00');
    }
  }, 1000);
}

function buyScroll() {
  if (ep < 30) return showMsg('Yetersiz EP! (30 EP gerekli)', '#ff4444');
  ep -= 30; scrolls++; saveData(); updateUI(); playSfx('coin');
  showMsg('1 adet Kutsama Kagidi alindi!', '#00e5ff');
}

function buyEPPack() {
  ep += 100; saveData(); updateUI(); playSfx('win');
  showMsg('+100 EP hesabiniza yuklendi!', '#00e5ff');
}

function createGuild() {
  var inp = document.getElementById('guild-input').value.trim();
  if (inp.length < 3) return showMsg('En az 3 harf gir!', '#ff4444');
  if (yang < 200) return showMsg('200 Yang gerekli!', '#ff4444');
  yang -= 200; guildName = inp;
  updateCloudGuildBank(200); playSfx('win');
  showMsg('[' + guildName + '] loncasina katildin!', '#00ff00'); updateUI();
}

function donateGuild(amount) {
  if (yang < amount) return showMsg('Yeterli Yang yok!', '#ff4444');
  yang -= amount; updateCloudGuildBank(amount); playSfx('coin');
  showMsg('Lonca kasasina +' + amount + ' Yang atildi!', '#ffd700'); updateUI();
}

function requestHelp() {
  if (helpCooldown > 0) return showMsg(Math.ceil(helpCooldown / 60) + ' sn bekle!', '#ff8800');
  if (guildBank < 100) return showMsg('Lonca kasasinda yeterli Yang yok!', '#ff4444');
  yang += 100; hp = Math.min(100, hp + 25); helpCooldown = 1800;
  updateCloudGuildBank(-100); playSfx('win');
  showMsg('Lonca kasasindan 100 Yang destek alindi!', '#00ff00'); updateUI();
}

function getTotalDmg() { return baseDmg + (swordLevel * 15) + (guildName ? guildLvl * 5 : 0); }

function jump() {
  if (gameOver) return restartGame();
  if (!isPaused && player.jumpsLeft > 0) {
    player.vy = player.jumpPower; player.jumpsLeft--;
    playSfx('jump');
    addParticles(player.x + 15, player.y + player.h, '#d4af37');
  }
}

function attack() {
  if (!gameOver && !isPaused && !player.attacking) {
    player.attacking = true; player.attackTimer = 14;
    playSfx('sword');
  }
}

document.getElementById('btnJump').addEventListener('pointerdown', function(e) { e.preventDefault(); jump(); });
document.getElementById('btnAtk').addEventListener('pointerdown', function(e) { e.preventDefault(); attack(); });
document.getElementById('btnUp').addEventListener('click', upgradeSword);

function spawnEntity() {
  var r = Math.random(), groundY = canvas.height - groundHeight;
  if (r < 0.45) entities.push({ type: 'mob', x: canvas.width + 20, y: groundY - 38, w: 34, h: 38, hp: 15 + Math.floor(dist / 100) * 5 });
  else if (r < 0.75) entities.push({ type: 'metin', x: canvas.width + 20, y: groundY - 46, w: 40, h: 46, hp: 30 + swordLevel * 10 });
  else entities.push({ type: 'trap', x: canvas.width + 20, y: groundY - 22, w: 28, h: 22 });
}

function spawnPlatformAndItems() {
  var groundY = canvas.height - groundHeight, py = groundY - (Math.random() < 0.65 ? 85 : 155);
  var pw = 110 + Math.floor(Math.random() * 50), px = canvas.width + 30;
  platforms.push({ x: px, y: py, w: pw, h: 16 });
  if (Math.random() < 0.35) items.push({ type: 'potion', x: px + pw / 2 - 10, y: py - 24, w: 20, h: 22 });
  else { items.push({ type: 'bag', x: px + 20, y: py - 22, w: 20, h: 20 }); items.push({ type: 'bag', x: px + pw - 40, y: py - 22, w: 20, h: 20 }); }
}

function addParticles(x, y, color) {
  for (var i = 0; i < 8; i++) particles.push({ x: x, y: y, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 1) * 6, life: 20, color: color });
}
function update() {
  if (helpCooldown > 0) helpCooldown--;
  if (gameOver || isPaused) return;
  var groundY = canvas.height - groundHeight;
  dist += 0.1; if (Math.floor(dist) > bestDist) bestDist = Math.floor(dist);
  speed = 4.5 + Math.min(4, dist / 250); bgOffset += speed; player.runFrame += 0.25;

  for (var b = 0; b < bgProps.length; b++) { bgProps[b].x -= speed * 0.45; if (bgProps[b].x < -120) bgProps[b].x = canvas.width + 80; }
  for (var c = 0; c < clouds.length; c++) { clouds[c].x -= speed * 0.15; if (clouds[c].x < -150) clouds[c].x = canvas.width + 50; }

  var prevY = player.y; player.vy += player.gravity; player.y += player.vy;
  for (var p = 0; p < platforms.length; p++) {
    var pl = platforms[p];
    if (player.vy >= 0 && prevY + player.h <= pl.y + 10 && player.y + player.h >= pl.y && player.x + player.w - 6 > pl.x && player.x + 6 < pl.x + pl.w) {
      player.y = pl.y - player.h; player.vy = 0; player.jumpsLeft = 2;
    }
  }
  if (player.y + player.h >= groundY) { player.y = groundY - player.h; player.vy = 0; player.jumpsLeft = 2; }
  if (player.attackTimer > 0) player.attackTimer--; else player.attacking = false;

  platTimer--; if (platTimer <= 0) { spawnPlatformAndItems(); platTimer = 105; }
  for (var pIdx = platforms.length - 1; pIdx >= 0; pIdx--) { platforms[pIdx].x -= speed; if (platforms[pIdx].x + platforms[pIdx].w < 0) platforms.splice(pIdx, 1); }

  for (var it = items.length - 1; it >= 0; it--) {
    var item = items[it]; item.x -= speed;
    if (player.x < item.x + item.w && player.x + player.w > item.x && player.y < item.y + item.h && player.y + player.h > item.y) {
      playSfx('coin');
      if (item.type === 'potion') { hp = Math.min(100, hp + 30); addParticles(item.x + 10, item.y + 10, '#ff2244'); showMsg('+30 Can!', '#ff5577'); }
      else { var bonus = 35 + swordLevel * 10; yang += bonus; saveData(); addParticles(item.x + 10, item.y + 10, '#ffd700'); showMsg('+' + bonus + ' Yang!', '#ffd700'); }
      items.splice(it, 1); continue;
    }
    if (item.x + item.w < 0) items.splice(it, 1);
  }

  spawnTimer--; if (spawnTimer <= 0) { spawnEntity(); spawnTimer = Math.max(48, 115 - Math.floor(dist / 20)); }
  var dmg = getTotalDmg();
  for (var i = entities.length - 1; i >= 0; i--) {
    var e = entities[i]; e.x -= speed;
    if (player.attacking && player.attackTimer === 10 && e.x < player.x + player.w + 48 && e.x + e.w > player.x && Math.abs(e.y - player.y) < 50) {
      if (e.type === 'mob' || e.type === 'metin') {
        e.hp -= dmg; addParticles(e.x + e.w / 2, e.y + e.h / 2, '#ffd700');
        if (e.hp <= 0) {
          playSfx('coin');
          var rwd = e.type === 'metin' ? 60 + swordLevel * 15 : 25 + swordLevel * 5;
          yang += rwd; saveData(); showMsg('+' + rwd + ' Yang!', '#ffd700'); entities.splice(i, 1); continue;
        }
      }
    }
    if (player.x < e.x + e.w - 6 && player.x + player.w - 6 > e.x && player.y < e.y + e.h - 4 && player.y + player.h > e.y) {
      hp = Math.max(0, hp - 20); playSfx('hit'); addParticles(player.x, player.y, '#ff0000'); showMsg('-20 Can!', '#ff4444'); entities.splice(i, 1);
      if (hp <= 0) { gameOver = true; saveData(); syncFirebase(); showMsg('Bayildin! Tekrar icin ZIPLA bas.', '#ff0000'); }
      continue;
    }
    if (e.x + e.w < 0) entities.splice(i, 1);
  }
  for (var j = particles.length - 1; j >= 0; j--) { particles[j].x += particles[j].vx; particles[j].y += particles[j].vy; particles[j].life--; if (particles[j].life <= 0) particles.splice(j, 1); }
  updateUI();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  var groundY = canvas.height - groundHeight;
  var skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
  skyGrad.addColorStop(0, '#120c1c'); skyGrad.addColorStop(0.5, '#2b1824'); skyGrad.addColorStop(1, '#4a2518');
  ctx.fillStyle = skyGrad; ctx.fillRect(0, 0, canvas.width, groundY);

  ctx.fillStyle = '#ffe8a3'; ctx.beginPath(); ctx.arc(canvas.width - 70, 65, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255, 200, 180, 0.08)';
  for (var c = 0; c < clouds.length; c++) ctx.fillRect(clouds[c].x, clouds[c].y, clouds[c].w, 16);

  ctx.fillStyle = '#241418'; ctx.beginPath(); ctx.moveTo(0, groundY);
  for (var x = 0; x <= canvas.width + 100; x += 100) ctx.lineTo(x, groundY - (70 + Math.sin((x + bgOffset * 0.1) * 0.01) * 45));
  ctx.lineTo(canvas.width, groundY); ctx.fill();

  for (var b = 0; b < bgProps.length; b++) {
    var p = bgProps[b];
    if (p.type === 'house') {
      ctx.fillStyle = '#2d1c14'; ctx.fillRect(p.x, groundY - 58, 76, 58);
      ctx.fillStyle = '#1c100b'; ctx.beginPath(); ctx.moveTo(p.x - 10, groundY - 58); ctx.lineTo(p.x + 38, groundY - 88); ctx.lineTo(p.x + 86, groundY - 58); ctx.fill();
      ctx.fillStyle = '#ff9d00'; ctx.fillRect(p.x + 16, groundY - 40, 14, 14); ctx.fillRect(p.x + 46, groundY - 40, 14, 14);
    } else if (p.type === 'tree') {
      ctx.fillStyle = '#24150e'; ctx.fillRect(p.x + 14, groundY - 45, 10, 45);
      ctx.fillStyle = '#1f3318'; ctx.beginPath(); ctx.arc(p.x + 19, groundY - 52, 24, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#3b2416'; ctx.fillRect(p.x, groundY - 36, 5, 36);
      ctx.fillStyle = '#ff6600'; ctx.beginPath(); ctx.arc(p.x + 2.5, groundY - 40, 6, 0, Math.PI * 2); ctx.fill();
    }
  }

  ctx.fillStyle = '#293818'; ctx.fillRect(0, groundY, canvas.width, 8);
  ctx.fillStyle = '#332014'; ctx.fillRect(0, groundY + 8, canvas.width, groundHeight - 8);

  for (var plIdx = 0; plIdx < platforms.length; plIdx++) {
    var pl = platforms[plIdx]; ctx.fillStyle = '#4e3b2c'; ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
    ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 2; ctx.strokeRect(pl.x, pl.y, pl.w, pl.h);
  }
  for (var it = 0; it < items.length; it++) {
    var item = items[it]; ctx.fillStyle = item.type === 'potion' ? '#ff1e42' : '#d4af37';
    ctx.beginPath(); ctx.arc(item.x + 10, item.y + 12, 8, 0, Math.PI * 2); ctx.fill();
  }

  ctx.fillStyle = '#9e2a2b'; ctx.fillRect(player.x + 3, player.y + 14, player.w - 6, 22);
  ctx.fillStyle = '#222222'; ctx.fillRect(player.x + 6, player.y + 34, 7, 14); ctx.fillRect(player.x + 17, player.y + 34, 7, 14);
  ctx.fillStyle = '#e5c29f'; ctx.fillRect(player.x + 7, player.y, 16, 14);
  ctx.fillStyle = '#d4af37'; ctx.fillRect(player.x + 6, player.y + 3, 18, 3);
  ctx.fillStyle = swordLevel === 9 ? '#00ffff' : '#e0e0e0';
  if (player.attacking) ctx.fillRect(player.x + player.w - 2, player.y + 18, 46, 7);
  else ctx.fillRect(player.x + player.w - 4, player.y + 4, 5, 26);

  for (var i = 0; i < entities.length; i++) {
    var e = entities[i]; ctx.fillStyle = e.type === 'mob' ? '#4a7023' : (e.type === 'metin' ? '#2b190e' : '#a31621');
    ctx.fillRect(e.x, e.y, e.w, e.h);
    if (e.type === 'metin') { ctx.strokeStyle = '#ffd700'; ctx.strokeRect(e.x, e.y, e.w, e.h); }
  }
  for (var k = 0; k < particles.length; k++) { ctx.fillStyle = particles[k].color; ctx.fillRect(particles[k].x, particles[k].y, 4, 4); }
}

function loop() { update(); draw(); requestAnimationFrame(loop); }

function updateUI() {
  document.getElementById('p-name').innerText = playerName;
  document.getElementById('yang').innerText = yang; document.getElementById('ep').innerText = ep;
  document.getElementById('hp').innerText = hp; document.getElementById('dist').innerText = Math.floor(dist);
  document.getElementById('best-dist').innerText = bestDist; document.getElementById('scroll-cnt').innerText = scrolls;
  var swordEl = document.getElementById('sword-name');
  swordEl.innerText = 'Dolunay +' + swordLevel;
  swordEl.style.color = swordLevel === 9 ? '#00ffff' : '#e5d3b3';
  document.getElementById('dmg').innerText = getTotalDmg(); document.getElementById('cost').innerText = (swordLevel + 1) * 100;

  if (guildName) {
    document.getElementById('guild-create-view').style.display = 'none'; document.getElementById('guild-manage-view').style.display = 'flex';
    document.getElementById('guild-title').innerText = '[' + guildName + ']'; document.getElementById('guild-lvl').innerText = guildLvl;
    document.getElementById('guild-bank').innerText = guildBank; document.getElementById('guild-bonus').innerText = guildLvl * 5;
  }
  if (onlineScores.length > 0) {
    var html = '';
    for (var s = 0; s < onlineScores.length; s++) html += (s + 1) + '. [' + onlineScores[s].guild + '] ' + onlineScores[s].name + ' - ' + onlineScores[s].best + 'm<br>';
    document.getElementById('rank-list').innerHTML = html;
  } else {
    document.getElementById('rank-list').innerHTML = '1. ' + playerName + ' (' + (guildName || 'Loncasiz') + ') - ' + bestDist + 'm<br><span style="color:#a89070;">(Canli tablo icin Firebase URL girin)</span>';
  }
}

function upgradeSword() {
  if (swordLevel >= 9) return showMsg('Zaten +9!', '#00ffff');
  var cost = (swordLevel + 1) * 100;
  if (yang < cost) return showMsg('Yeterli Yang yok!', '#ff4444');
  var useScroll = document.getElementById('use-scroll').checked;
  if (useScroll && scrolls <= 0) return showMsg('Kutsama Kagidin kalmadi!', '#ff4444');
  yang -= cost; if (useScroll) scrolls--;
  if (Math.random() <= Math.max(0.25, 0.95 - swordLevel * 0.08)) { swordLevel++; playSfx('win'); showMsg('Basarili! Dolunay +' + swordLevel + ' oldu!', '#00ff00'); }
  else if (useScroll) { playSfx('coin'); showMsg('Basarisiz ama Kutsama Kagidi esyayi korudu!', '#00e5ff'); }
  else { swordLevel = Math.max(0, swordLevel - 1); playSfx('hit'); showMsg('Demirci esyayi yakti! Seviye dustu.', '#ff4444'); }
  saveData(); syncFirebase(); updateUI();
}

function showMsg(text, color) { var m = document.getElementById('global-msg'); m.innerText = text; m.style.color = color; }
function restartGame() { hp = 100; dist = 0; entities = []; platforms = []; items = []; gameOver = false; showMsg('Yeni kosu basladi!', '#ffd700'); }
resize(); updateUI(); syncFirebase(); loop();
