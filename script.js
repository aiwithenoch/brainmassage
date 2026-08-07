(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const gameWrap = document.getElementById("gameWrap");
  const startOverlay = document.getElementById("startOverlay");
  const gameOverOverlay = document.getElementById("gameOverOverlay");
  const startButton = document.getElementById("startButton");
  const restartButton = document.getElementById("restartButton");
  const soundButton = document.getElementById("soundButton");
  const scoreValue = document.getElementById("scoreValue");
  const waveValue = document.getElementById("waveValue");
  const livesValue = document.getElementById("livesValue");
  const bestValue = document.getElementById("bestValue");
  const finalScore = document.getElementById("finalScore");
  const gameOverMessage = document.getElementById("gameOverMessage");

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;
  const keys = new Set();
  const pointer = { x: WIDTH / 2, y: HEIGHT / 3, active: false };

  const state = {
    running: false,
    score: 0,
    lives: 3,
    wave: 1,
    elapsed: 0,
    spawnTimer: 0,
    shotCooldown: 0,
    shake: 0,
    sound: true,
    lastTime: 0,
    best: Number(localStorage.getItem("brainBlasterBest") || 0),
  };

  const player = {
    x: WIDTH / 2,
    y: HEIGHT - 58,
    width: 56,
    height: 28,
    speed: 430,
  };

  let bullets = [];
  let enemies = [];
  let particles = [];
  let stars = [];
  let audioContext = null;

  function createStars() {
    stars = Array.from({ length: 90 }, () => ({
      x: Math.random() * WIDTH,
      y: Math.random() * HEIGHT,
      size: Math.random() * 1.8 + 0.4,
      speed: Math.random() * 24 + 12,
      alpha: Math.random() * 0.65 + 0.2,
    }));
  }

  function updateHud() {
    scoreValue.textContent = state.score.toString();
    waveValue.textContent = state.wave.toString();
    livesValue.textContent = state.lives.toString();
    bestValue.textContent = state.best.toString();
  }

  function resetGame() {
    state.score = 0;
    state.lives = 3;
    state.wave = 1;
    state.elapsed = 0;
    state.spawnTimer = 0;
    state.shotCooldown = 0;
    state.shake = 0;
    player.x = WIDTH / 2;
    pointer.x = WIDTH / 2;
    pointer.y = HEIGHT / 3;
    bullets = [];
    enemies = [];
    particles = [];
    updateHud();
  }

  function startGame() {
    resetGame();
    state.running = true;
    state.lastTime = performance.now();
    startOverlay.classList.add("hidden");
    gameOverOverlay.classList.add("hidden");
    canvas.focus();
    requestAnimationFrame(loop);
  }

  function endGame() {
    state.running = false;
    finalScore.textContent = state.score.toString();

    if (state.score > state.best) {
      state.best = state.score;
      localStorage.setItem("brainBlasterBest", String(state.best));
      gameOverMessage.textContent = "New high score! Your reflexes are locked in.";
    } else {
      gameOverMessage.textContent = "The drones slipped through. Run it back.";
    }

    updateHud();
    gameOverOverlay.classList.remove("hidden");
    playTone(110, 0.22, "sawtooth", 0.08);
  }

  function getAudioContext() {
    if (!audioContext) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) audioContext = new AudioCtor();
    }
    return audioContext;
  }

  function playTone(frequency, duration, type = "sine", volume = 0.04) {
    if (!state.sound) return;
    const audio = getAudioContext();
    if (!audio) return;

    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const now = audio.currentTime;

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(45, frequency * 0.72), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  function spawnEnemy() {
    const radius = Math.random() * 12 + 18;
    const speedBoost = Math.min(150, (state.wave - 1) * 17);
    const colors = ["#57efff", "#9d6cff", "#ff5fd2", "#ffe66d"];

    enemies.push({
      x: radius + Math.random() * (WIDTH - radius * 2),
      y: -radius - 12,
      radius,
      speed: 65 + Math.random() * 55 + speedBoost,
      drift: (Math.random() - 0.5) * 55,
      phase: Math.random() * Math.PI * 2,
      color: colors[Math.floor(Math.random() * colors.length)],
      health: radius > 26 && state.wave > 2 ? 2 : 1,
      rotation: Math.random() * Math.PI,
    });
  }

  function shoot(targetX = pointer.x, targetY = pointer.y) {
    if (!state.running || state.shotCooldown > 0) return;

    const originX = player.x;
    const originY = player.y - player.height / 2;
    const angle = Math.atan2(targetY - originY, targetX - originX);
    const speed = 650;

    bullets.push({
      x: originX,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 4.2,
      life: 1.25,
    });

    state.shotCooldown = 0.17;
    playTone(520, 0.055, "square", 0.026);
  }

  function createBurst(x, y, color, amount = 14) {
    for (let i = 0; i < amount; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 210 + 45;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: Math.random() * 0.45 + 0.35,
        maxLife: 0.8,
        size: Math.random() * 4 + 1.5,
        color,
      });
    }
  }

  function update(dt) {
    state.elapsed += dt;
    state.spawnTimer -= dt;
    state.shotCooldown = Math.max(0, state.shotCooldown - dt);
    state.shake = Math.max(0, state.shake - dt * 18);

    const newWave = Math.floor(state.elapsed / 18) + 1;
    if (newWave !== state.wave) {
      state.wave = newWave;
      updateHud();
      playTone(780, 0.16, "triangle", 0.035);
    }

    const spawnInterval = Math.max(0.34, 1.1 - (state.wave - 1) * 0.08);
    if (state.spawnTimer <= 0) {
      spawnEnemy();
      if (state.wave >= 4 && Math.random() < 0.18) spawnEnemy();
      state.spawnTimer = spawnInterval;
    }

    let moveDirection = 0;
    if (keys.has("ArrowLeft") || keys.has("a")) moveDirection -= 1;
    if (keys.has("ArrowRight") || keys.has("d")) moveDirection += 1;
    player.x += moveDirection * player.speed * dt;
    player.x = Math.max(player.width / 2 + 8, Math.min(WIDTH - player.width / 2 - 8, player.x));

    if (keys.has(" ")) shoot();

    stars.forEach((star) => {
      star.y += star.speed * dt * (1 + state.wave * 0.03);
      if (star.y > HEIGHT + 3) {
        star.y = -3;
        star.x = Math.random() * WIDTH;
      }
    });

    bullets.forEach((bullet) => {
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
    });
    bullets = bullets.filter((bullet) => bullet.life > 0 && bullet.x > -20 && bullet.x < WIDTH + 20 && bullet.y > -20 && bullet.y < HEIGHT + 20);

    enemies.forEach((enemy) => {
      enemy.phase += dt * 2.4;
      enemy.y += enemy.speed * dt;
      enemy.x += (enemy.drift + Math.sin(enemy.phase) * 34) * dt;
      enemy.rotation += dt * 1.7;
      enemy.x = Math.max(enemy.radius, Math.min(WIDTH - enemy.radius, enemy.x));
    });

    for (let enemyIndex = enemies.length - 1; enemyIndex >= 0; enemyIndex -= 1) {
      const enemy = enemies[enemyIndex];

      for (let bulletIndex = bullets.length - 1; bulletIndex >= 0; bulletIndex -= 1) {
        const bullet = bullets[bulletIndex];
        const dx = bullet.x - enemy.x;
        const dy = bullet.y - enemy.y;
        const hitDistance = bullet.radius + enemy.radius;

        if (dx * dx + dy * dy <= hitDistance * hitDistance) {
          bullets.splice(bulletIndex, 1);
          enemy.health -= 1;
          createBurst(bullet.x, bullet.y, enemy.color, 7);

          if (enemy.health <= 0) {
            const points = Math.round(100 + (32 - enemy.radius) * 4 + state.wave * 10);
            state.score += Math.max(60, points);
            enemies.splice(enemyIndex, 1);
            createBurst(enemy.x, enemy.y, enemy.color, 18);
            state.shake = 4.5;
            playTone(230 + Math.random() * 130, 0.09, "triangle", 0.04);
            updateHud();
          } else {
            enemy.radius *= 0.88;
            playTone(160, 0.06, "square", 0.025);
          }
          break;
        }
      }
    }

    for (let i = enemies.length - 1; i >= 0; i -= 1) {
      const enemy = enemies[i];
      if (enemy.y - enemy.radius > HEIGHT) {
        enemies.splice(i, 1);
        state.lives -= 1;
        state.shake = 8;
        createBurst(enemy.x, HEIGHT - 10, "#ff5f78", 20);
        playTone(120, 0.14, "sawtooth", 0.06);
        updateHud();

        if (state.lives <= 0) {
          endGame();
          return;
        }
      }
    }

    particles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.985;
      particle.vy *= 0.985;
      particle.life -= dt;
    });
    particles = particles.filter((particle) => particle.life > 0);
  }

  function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    gradient.addColorStop(0, "#080b22");
    gradient.addColorStop(1, "#03040c");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.strokeStyle = "#57efff";
    ctx.lineWidth = 1;

    const horizon = HEIGHT * 0.62;
    for (let x = -WIDTH; x < WIDTH * 2; x += 70) {
      ctx.beginPath();
      ctx.moveTo(WIDTH / 2, horizon);
      ctx.lineTo(x, HEIGHT);
      ctx.stroke();
    }

    for (let y = horizon; y < HEIGHT; y += 24) {
      const progress = (y - horizon) / (HEIGHT - horizon);
      ctx.beginPath();
      ctx.moveTo(0, y + progress * progress * 15);
      ctx.lineTo(WIDTH, y + progress * progress * 15);
      ctx.stroke();
    }
    ctx.restore();

    stars.forEach((star) => {
      ctx.globalAlpha = star.alpha;
      ctx.fillStyle = "#d9fbff";
      ctx.fillRect(star.x, star.y, star.size, star.size);
    });
    ctx.globalAlpha = 1;
  }

  function drawPlayer() {
    const aimAngle = Math.atan2(pointer.y - player.y, pointer.x - player.x);

    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.shadowColor = "#57efff";
    ctx.shadowBlur = 18;

    ctx.fillStyle = "#57efff";
    ctx.beginPath();
    ctx.moveTo(-player.width / 2, player.height / 2);
    ctx.lineTo(-18, -player.height / 2);
    ctx.lineTo(18, -player.height / 2);
    ctx.lineTo(player.width / 2, player.height / 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#9d6cff";
    ctx.fillRect(-15, -3, 30, 13);

    ctx.rotate(aimAngle + Math.PI / 2);
    ctx.fillStyle = "#f4f7ff";
    ctx.fillRect(-4, -37, 8, 35);
    ctx.restore();
  }

  function drawEnemy(enemy) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(enemy.rotation);
    ctx.shadowColor = enemy.color;
    ctx.shadowBlur = 22;
    ctx.strokeStyle = enemy.color;
    ctx.fillStyle = `${enemy.color}24`;
    ctx.lineWidth = 4;

    ctx.beginPath();
    for (let point = 0; point < 6; point += 1) {
      const angle = (Math.PI * 2 * point) / 6;
      const x = Math.cos(angle) * enemy.radius;
      const y = Math.sin(angle) * enemy.radius;
      if (point === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.rotate(-enemy.rotation * 1.7);
    ctx.fillStyle = enemy.color;
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius * 0.28, 0, Math.PI * 2);
    ctx.fill();

    if (enemy.health > 1) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, enemy.radius * 0.55, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBullet(bullet) {
    ctx.save();
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 15;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawParticle(particle) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
    ctx.restore();
  }

  function drawCrosshair() {
    ctx.save();
    ctx.translate(pointer.x, pointer.y);
    ctx.strokeStyle = "rgba(255,255,255,0.72)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.moveTo(-19, 0);
    ctx.lineTo(-7, 0);
    ctx.moveTo(19, 0);
    ctx.lineTo(7, 0);
    ctx.moveTo(0, -19);
    ctx.lineTo(0, -7);
    ctx.moveTo(0, 19);
    ctx.lineTo(0, 7);
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    const shakeX = state.shake ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake ? (Math.random() - 0.5) * state.shake : 0;

    ctx.save();
    ctx.translate(shakeX, shakeY);
    drawBackground();
    enemies.forEach(drawEnemy);
    bullets.forEach(drawBullet);
    particles.forEach(drawParticle);
    drawPlayer();
    drawCrosshair();
    ctx.restore();
  }

  function loop(timestamp) {
    if (!state.running) return;
    const dt = Math.min(0.033, (timestamp - state.lastTime) / 1000 || 0);
    state.lastTime = timestamp;
    update(dt);
    draw();
    if (state.running) requestAnimationFrame(loop);
  }

  function eventToCanvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
    };
  }

  window.addEventListener("keydown", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (["ArrowLeft", "ArrowRight", " "].includes(key)) event.preventDefault();
    keys.add(key);
  });

  window.addEventListener("keyup", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    keys.delete(key);
  });

  gameWrap.addEventListener("pointermove", (event) => {
    const point = eventToCanvasPoint(event);
    pointer.x = point.x;
    pointer.y = point.y;

    if (event.pointerType !== "mouse" && pointer.active && state.running) {
      player.x = Math.max(player.width / 2 + 8, Math.min(WIDTH - player.width / 2 - 8, point.x));
    }
  });

  gameWrap.addEventListener("pointerdown", (event) => {
    const point = eventToCanvasPoint(event);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.active = true;
    gameWrap.setPointerCapture?.(event.pointerId);

    if (event.pointerType !== "mouse" && state.running) {
      player.x = Math.max(player.width / 2 + 8, Math.min(WIDTH - player.width / 2 - 8, point.x));
    }
    shoot(point.x, point.y);
  });

  gameWrap.addEventListener("pointerup", (event) => {
    pointer.active = false;
    gameWrap.releasePointerCapture?.(event.pointerId);
  });

  gameWrap.addEventListener("pointercancel", () => {
    pointer.active = false;
  });

  startButton.addEventListener("click", startGame);
  restartButton.addEventListener("click", startGame);

  soundButton.addEventListener("click", () => {
    state.sound = !state.sound;
    soundButton.textContent = state.sound ? "🔊" : "🔇";
    soundButton.setAttribute("aria-pressed", String(state.sound));
  });

  createStars();
  updateHud();
  draw();
})();
