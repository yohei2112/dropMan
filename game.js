(() => {
  "use strict";

  const WIDTH = 540;
  const HEIGHT = 888;
  const PLAYER_WIDTH = 64;
  const PLAYER_HEIGHT = 128;
  const PLAYER_SPEED = 600;
  const DROP_TIME = 1;
  const SCROLL_TIME = 1.5;
  const SAFETY_WIDTH = 192;
  const WALL_SCALE = 2;
  const DEATH_ANIMATION_TIME = 1.5;
  const canvas = document.getElementById("game");
  const context = canvas.getContext("2d");
  const images = {};
  const imageNames = [
    "background",
    "character",
    "deadAnime01",
    "deadAnime02",
    "kabe",
    "title",
    "toge"
  ];

  let loadedImages = 0;
  let state = "title";
  let playerX = WIDTH / 2;
  let playerY = PLAYER_HEIGHT / 2;
  let dropElapsed = 0;
  let scrollElapsed = 0;
  let score = 0;
  let highScore = Number(localStorage.getItem("dropManHighScore") || 0);
  let lastFrame = 0;
  let deathElapsed = 0;
  let deathParticles = [];
  let backgroundOffset = 0;
  let enemies = [];
  let walls = [];
  const keys = { left: false, right: false };

  for (const name of imageNames) {
    const image = new Image();
    image.src = `Resources/S/${name}.png`;
    image.onload = () => {
      loadedImages += 1;
      if (loadedImages === imageNames.length) {
        requestAnimationFrame(frame);
      }
    };
    image.onerror = () => {
      console.error(`Unable to load game image: ${image.src}`);
    };
    images[name] = image;
  }

  function startGame() {
    state = "playing";
    playerX = WIDTH / 2;
    playerY = PLAYER_HEIGHT / 2;
    dropElapsed = 0;
    scrollElapsed = 0;
    backgroundOffset = 0;
    deathElapsed = 0;
    deathParticles = [];
    score = 0;
    enemies = [];
    walls = [];
  }

  function beginScroll() {
    state = "scrolling";
    scrollElapsed = 0;
    score += 1;
    const count = 3 + Math.floor(Math.random() * 3);

    for (let i = 0; i < count; i += 1) {
      enemies.push({
        x: Math.random() * WIDTH,
        y: HEIGHT + HEIGHT * (0.2 + Math.random() * 0.6)
      });
    }

    const wallWidth = images.kabe.naturalWidth * WALL_SCALE;
    const gapLeft = Math.random() * Math.min(WIDTH - SAFETY_WIDTH, wallWidth);
    const gapRight = gapLeft + SAFETY_WIDTH;
    walls.push({ x: gapLeft - wallWidth, y: HEIGHT * 2 });
    walls.push({ x: gapRight, y: HEIGHT * 2 });
  }

  function gameOver() {
    if (state !== "playing") return;
    state = "gameover";
    deathElapsed = 0;
    deathParticles = Array.from({ length: 24 }, (_, index) => {
      const layer = Math.floor(index / 8) + 1;
      const angle = (index % 8) * Math.PI / 4;
      const distance = PLAYER_WIDTH * 2 * layer;
      return {
        x: Math.cos(angle) * distance,
        y: Math.sin(angle) * distance
      };
    });
    highScore = Math.max(highScore, score);
    localStorage.setItem("dropManHighScore", String(highScore));
  }

  function update(dt) {
    if (state === "playing") {
      const direction = Number(keys.right) - Number(keys.left);
      playerX = Math.max(PLAYER_WIDTH / 2, Math.min(WIDTH - PLAYER_WIDTH / 2, playerX + direction * PLAYER_SPEED * dt));
      dropElapsed += dt;
      const progress = Math.min(dropElapsed / DROP_TIME, 1);
      playerY = PLAYER_HEIGHT / 2 + (HEIGHT - PLAYER_HEIGHT) * progress * progress;

      if (checkCollision()) {
        gameOver();
      } else if (progress === 1) {
        beginScroll();
      }
    } else if (state === "scrolling") {
      const previousProgress = scrollElapsed / SCROLL_TIME;
      scrollElapsed += dt;
      const progress = Math.min(scrollElapsed / SCROLL_TIME, 1);
      const scrollDistance = HEIGHT * (progress - previousProgress);
      playerY = HEIGHT - PLAYER_HEIGHT / 2 - (HEIGHT - PLAYER_HEIGHT) * progress;
      backgroundOffset = HEIGHT * progress;
      for (const enemy of enemies) enemy.y -= scrollDistance;
      for (const wall of walls) wall.y -= scrollDistance;

      if (progress === 1) {
        enemies = enemies.filter((enemy) => enemy.y > -32);
        walls = walls.filter((wall) => wall.y > -HEIGHT);
        state = "playing";
        dropElapsed = 0;
        backgroundOffset = 0;
      }
    } else if (state === "gameover") {
      deathElapsed += dt;
    }
  }

  function checkCollision() {
    const halfWidth = PLAYER_WIDTH * (keys.left || keys.right ? 0.2 : 0.3);
    const halfHeight = PLAYER_HEIGHT * (keys.left || keys.right ? 0.2 : 0.3);
    const player = {
      left: playerX - halfWidth,
      right: playerX + halfWidth,
      top: playerY - halfHeight,
      bottom: playerY + halfHeight
    };

    for (const enemy of enemies) {
      if (rectsIntersect(player, {
        left: enemy.x - 16,
        right: enemy.x + 16,
        top: enemy.y - 16,
        bottom: enemy.y + 16
      })) return true;
    }

    for (const wall of walls) {
      if (wall.y < HEIGHT / 2) continue;
      const wallPlayer = {
        left: playerX - PLAYER_WIDTH * 0.3,
        right: playerX + PLAYER_WIDTH * 0.3,
        top: playerY - PLAYER_HEIGHT * 0.3,
        bottom: playerY + PLAYER_HEIGHT * 0.3
      };
      if (rectsIntersect(wallPlayer, {
        left: wall.x,
        right: wall.x + images.kabe.naturalWidth * WALL_SCALE,
        top: wall.y - images.kabe.naturalHeight * WALL_SCALE / 2,
        bottom: wall.y + images.kabe.naturalHeight * WALL_SCALE / 2
      })) return true;
    }
    return false;
  }

  function rectsIntersect(a, b) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }

  function drawBackground() {
    context.drawImage(images.background, 0, -backgroundOffset, WIDTH, HEIGHT);
    context.drawImage(images.background, 0, HEIGHT - backgroundOffset, WIDTH, HEIGHT);
  }

  function draw() {
    context.imageSmoothingEnabled = false;
    drawBackground();

    for (const wall of walls) {
      context.drawImage(
        images.kabe,
        wall.x,
        wall.y - images.kabe.naturalHeight * WALL_SCALE / 2,
        images.kabe.naturalWidth * WALL_SCALE,
        images.kabe.naturalHeight * WALL_SCALE
      );
    }
    for (const enemy of enemies) {
      context.drawImage(images.toge, enemy.x - 32, enemy.y - 32, 64, 64);
    }

    if (state !== "gameover") {
      context.drawImage(images.character, playerX - PLAYER_WIDTH / 2, playerY - PLAYER_HEIGHT / 2, PLAYER_WIDTH, PLAYER_HEIGHT);
    }

    if (state === "gameover" && deathElapsed < DEATH_ANIMATION_TIME) {
      drawDeathAnimation();
    }

    if (state === "title") {
      context.drawImage(images.title, (WIDTH - 512) / 2, HEIGHT * 0.15, 512, 256);
      drawCenteredText("PRESS ENTER OR SPACE", HEIGHT * 0.52, 32);
    } else if (state === "playing" || state === "scrolling") {
      context.fillStyle = "#fff";
      context.font = "bold 32px Arial, sans-serif";
      context.textAlign = "right";
      context.fillText(`stage:${String(score).padStart(2, "0")}`, WIDTH - 20, 42);
    } else if (state === "gameover") {
      if (deathElapsed >= DEATH_ANIMATION_TIME) {
        context.fillStyle = "rgba(0, 0, 0, 0.6)";
        context.fillRect(0, 0, WIDTH, HEIGHT);
        drawCenteredText(`GAME OVER`, HEIGHT * 0.42, 42);
        drawCenteredText(`SCORE: ${score}`, HEIGHT * 0.49, 32);
        drawCenteredText(`HIGH SCORE: ${highScore}`, HEIGHT * 0.55, 28);
        drawCenteredText("PRESS ENTER OR SPACE", HEIGHT * 0.63, 24);
      }
    }
  }

  function drawDeathAnimation() {
    const progress = deathElapsed / DEATH_ANIMATION_TIME;
    const frame = Math.floor(deathElapsed / 0.25) % 2 === 0
      ? images.deadAnime01
      : images.deadAnime02;

    for (const particle of deathParticles) {
      const x = playerX + particle.x * progress;
      const y = playerY + particle.y * progress;
      context.globalAlpha = 1 - progress;
      context.drawImage(frame, x - 32, y - 32, 64, 64);
    }
    context.globalAlpha = 1;
  }

  function drawCenteredText(text, y, size) {
    context.fillStyle = "#fff";
    context.font = `bold ${size}px Arial, sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.shadowColor = "#111827";
    context.shadowBlur = 5;
    context.fillText(text, WIDTH / 2, y);
    context.shadowBlur = 0;
  }

  function frame(timestamp) {
    const dt = lastFrame ? Math.min((timestamp - lastFrame) / 1000, 0.05) : 0;
    lastFrame = timestamp;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight" || event.key === " " || event.key === "Enter") {
      event.preventDefault();
    }
    if (event.key === "ArrowLeft") keys.left = true;
    if (event.key === "ArrowRight") keys.right = true;
    if ((event.key === "Enter" || event.key === " ") && (state === "title" || state === "gameover")) {
      startGame();
    }
  });

  document.addEventListener("keyup", (event) => {
    if (event.key === "ArrowLeft") keys.left = false;
    if (event.key === "ArrowRight") keys.right = false;
  });

  window.addEventListener("blur", () => {
    keys.left = false;
    keys.right = false;
  });
})();
