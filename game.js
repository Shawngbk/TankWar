const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const levelEl = document.getElementById('level');
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');

const GRID_SIZE = 30;
const CANVAS_WIDTH = canvas.width;
const CANVAS_HEIGHT = canvas.height;
const COLS = CANVAS_WIDTH / GRID_SIZE;
const ROWS = CANVAS_HEIGHT / GRID_SIZE;

let gameRunning = false;
let score = 0;
let lives = 3;
let level = 1;
let player;
let enemies = [];
let bullets = [];
let walls = [];
let powerUps = [];
let enemySpawnTimer = 0;
let keys = {};

class Tank {
    constructor(x, y, direction, isPlayer = false, color = '#4a90d9') {
        this.x = x;
        this.y = y;
        this.direction = direction;
        this.isPlayer = isPlayer;
        this.color = color;
        this.width = GRID_SIZE - 4;
        this.height = GRID_SIZE - 4;
        this.speed = isPlayer ? 3 : 1.5;
        this.cooldown = 0;
        this.maxCooldown = isPlayer ? 15 : 60;
    }

    draw() {
        ctx.save();
        ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
        ctx.rotate(this.direction * Math.PI / 2);

        ctx.fillStyle = this.color;
        ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);

        ctx.fillStyle = this.isPlayer ? '#2d6cb8' : '#8b0000';
        ctx.fillRect(-this.width / 2 + 2, -this.height / 2 + 2, this.width - 4, this.height - 4);

        ctx.fillStyle = this.isPlayer ? '#1a4d8c' : '#5c0000';
        ctx.fillRect(-3, -this.height / 2 - 5, 6, 8);

        ctx.restore();
    }

    move(newX, newY) {
        const oldX = this.x;
        const oldY = this.y;
        this.x = newX;
        this.y = newY;

        if (this.checkWallCollision() || this.checkBoundaryCollision()) {
            this.x = oldX;
            this.y = oldY;
            return false;
        }
        return true;
    }

    shoot() {
        if (this.cooldown > 0) return null;
        this.cooldown = this.maxCooldown;

        const bulletSpeed = 6;
        let bx = this.x + this.width / 2;
        let by = this.y + this.height / 2;

        switch (this.direction) {
            case 0: by -= this.height / 2; break;
            case 1: bx += this.width / 2; break;
            case 2: by += this.height / 2; break;
            case 3: bx -= this.width / 2; break;
        }

        return new Bullet(bx, by, this.direction, bulletSpeed, this.isPlayer);
    }

    checkWallCollision() {
        for (let wall of walls) {
            if (this.collidesWith(wall)) return true;
        }
        return false;
    }

    checkBoundaryCollision() {
        return this.x < 0 || this.x + this.width > CANVAS_WIDTH ||
               this.y < 0 || this.y + this.height > CANVAS_HEIGHT;
    }

    collidesWith(other) {
        return this.x < other.x + other.width &&
               this.x + this.width > other.x &&
               this.y < other.y + other.height &&
               this.y + this.height > other.y;
    }

    update() {
        if (this.cooldown > 0) this.cooldown--;
    }
}

class Enemy extends Tank {
    constructor(x, y) {
        super(x, y, Math.floor(Math.random() * 4), false, '#cc0000');
        this.moveTimer = 0;
        this.shootTimer = Math.random() * 60;
        this.changeDirectionTimer = Math.random() * 60;
    }

    update() {
        super.update();

        this.changeDirectionTimer--;
        if (this.changeDirectionTimer <= 0) {
            this.direction = Math.floor(Math.random() * 4);
            this.changeDirectionTimer = 30 + Math.random() * 60;
        }

        this.shootTimer--;
        if (this.shootTimer <= 0) {
            const bullet = this.shoot();
            if (bullet) bullets.push(bullet);
            this.shootTimer = 60 + Math.random() * 60;
        }

        let newX = this.x;
        let newY = this.y;

        switch (this.direction) {
            case 0: newY -= this.speed; break;
            case 1: newX += this.speed; break;
            case 2: newY += this.speed; break;
            case 3: newX -= this.speed; break;
        }

        this.move(newX, newY);

        if (player && this.collidesWith(player)) {
            playerHit();
        }
    }
}

class Bullet {
    constructor(x, y, direction, speed, isPlayerBullet) {
        this.x = x;
        this.y = y;
        this.direction = direction;
        this.speed = speed;
        this.isPlayerBullet = isPlayerBullet;
        this.width = 4;
        this.height = 4;
    }

    draw() {
        ctx.fillStyle = this.isPlayerBullet ? '#00ff00' : '#ff0000';
        ctx.beginPath();
        ctx.arc(this.x, this.y, 3, 0, Math.PI * 2);
        ctx.fill();
    }

    update() {
        switch (this.direction) {
            case 0: this.y -= this.speed; break;
            case 1: this.x += this.speed; break;
            case 2: this.y += this.speed; break;
            case 3: this.x -= this.speed; break;
        }
    }

    isOutOfBounds() {
        return this.x < 0 || this.x > CANVAS_WIDTH || this.y < 0 || this.y > CANVAS_HEIGHT;
    }
}

class Wall {
    constructor(x, y, isSteel = false) {
        this.x = x;
        this.y = y;
        this.width = GRID_SIZE;
        this.height = GRID_SIZE;
        this.isSteel = isSteel;
        this.health = isSteel ? 999 : 2;
    }

    draw() {
        if (this.isSteel) {
            ctx.fillStyle = '#888';
            ctx.fillRect(this.x, this.y, this.width, this.height);
            ctx.fillStyle = '#666';
            ctx.fillRect(this.x + 2, this.y + 2, this.width - 4, this.height - 4);
        } else {
            const alpha = this.health / 2;
            ctx.fillStyle = `rgba(139, 69, 19, ${0.5 + alpha * 0.5})`;
            ctx.fillRect(this.x, this.y, this.width, this.height);
            ctx.fillStyle = `rgba(160, 82, 45, ${0.3 + alpha * 0.7})`;
            ctx.fillRect(this.x + 1, this.y + 1, this.width - 2, this.height - 2);
        }
    }

    hit() {
        if (!this.isSteel) {
            this.health--;
            return this.health <= 0;
        }
        return false;
    }
}

function generateLevel() {
    walls = [];

    for (let i = 0; i < 8 + level * 2; i++) {
        const x = Math.floor(Math.random() * (COLS - 2) + 1) * GRID_SIZE;
        const y = Math.floor(Math.random() * (ROWS - 2) + 1) * GRID_SIZE;
        const isSteel = Math.random() < 0.2;
        walls.push(new Wall(x, y, isSteel));
    }

    for (let i = 0; i < 3 + level; i++) {
        let x, y;
        let valid = false;
        while (!valid) {
            x = Math.floor(Math.random() * (COLS - 4) + 2) * GRID_SIZE;
            y = Math.floor(Math.random() * (ROWS - 4) + 2) * GRID_SIZE;
            valid = true;
            for (let wall of walls) {
                if (Math.abs(x - wall.x) < GRID_SIZE * 2 && Math.abs(y - wall.y) < GRID_SIZE * 2) {
                    valid = false;
                    break;
                }
            }
            if (Math.abs(x - GRID_SIZE * 9.5) < GRID_SIZE * 3) valid = false;
        }
        enemies.push(new Enemy(x, y));
    }
}

function initGame() {
    player = new Tank(COLS / 2 * GRID_SIZE, (ROWS - 2) * GRID_SIZE, 0, true);
    enemies = [];
    bullets = [];
    walls = [];
    score = 0;
    lives = 3;
    level = 1;
    generateLevel();
    updateUI();
}

function updateUI() {
    scoreEl.textContent = score;
    livesEl.textContent = lives;
    levelEl.textContent = level;
}

function playerHit() {
    lives--;
    updateUI();

    if (lives <= 0) {
        gameOver();
    } else {
        player.x = COLS / 2 * GRID_SIZE;
        player.y = (ROWS - 2) * GRID_SIZE;
        player.direction = 0;
    }
}

function gameOver() {
    gameRunning = false;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.fillStyle = '#fff';
    ctx.font = '48px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('游戏结束', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 20);
    ctx.font = '24px Arial';
    ctx.fillText(`最终得分: ${score}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 30);

    restartBtn.style.display = 'block';
    startBtn.style.display = 'none';
}

function nextLevel() {
    level++;
    enemies = [];
    bullets = [];
    walls = [];
    generateLevel();
    player.x = COLS / 2 * GRID_SIZE;
    player.y = (ROWS - 2) * GRID_SIZE;
    player.direction = 0;
    updateUI();
}

function checkCollisions() {
    for (let i = bullets.length - 1; i >= 0; i--) {
        const bullet = bullets[i];

        for (let j = walls.length - 1; j >= 0; j--) {
            const wall = walls[j];
            if (bullet.x > wall.x && bullet.x < wall.x + wall.width &&
                bullet.y > wall.y && bullet.y < wall.y + wall.height) {
                bullets.splice(i, 1);
                if (wall.hit()) {
                    walls.splice(j, 1);
                }
                break;
            }
        }

        if (bullet.isPlayerBullet) {
            for (let j = enemies.length - 1; j >= 0; j--) {
                const enemy = enemies[j];
                if (bullet.x > enemy.x && bullet.x < enemy.x + enemy.width &&
                    bullet.y > enemy.y && bullet.y < enemy.y + enemy.height) {
                    bullets.splice(i, 1);
                    enemies.splice(j, 1);
                    score += 100;
                    updateUI();
                    break;
                }
            }
        } else {
            if (bullet.x > player.x && bullet.x < player.x + player.width &&
                bullet.y > player.y && bullet.y < player.y + player.height) {
                bullets.splice(i, 1);
                playerHit();
                break;
            }
        }
    }
}

function handleInput() {
    if (!gameRunning || !player) return;

    let moved = false;
    let newX = player.x;
    let newY = player.y;

    if (keys['KeyW'] || keys['ArrowUp']) {
        player.direction = 0;
        newY -= player.speed;
        moved = true;
    } else if (keys['KeyS'] || keys['ArrowDown']) {
        player.direction = 2;
        newY += player.speed;
        moved = true;
    } else if (keys['KeyA'] || keys['ArrowLeft']) {
        player.direction = 3;
        newX -= player.speed;
        moved = true;
    } else if (keys['KeyD'] || keys['ArrowRight']) {
        player.direction = 1;
        newX += player.speed;
        moved = true;
    }

    if (moved) {
        player.move(newX, newY);
    }

    player.update();
}

function gameLoop() {
    if (!gameRunning) return;

    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    for (let wall of walls) {
        wall.draw();
    }

    for (let enemy of enemies) {
        enemy.update();
        enemy.draw();
    }

    for (let i = bullets.length - 1; i >= 0; i--) {
        bullets[i].update();
        if (bullets[i].isOutOfBounds()) {
            bullets.splice(i, 1);
        } else {
            bullets[i].draw();
        }
    }

    handleInput();
    checkCollisions();

    if (player) {
        player.draw();
    }

    if (enemies.length === 0) {
        nextLevel();
    }

    requestAnimationFrame(gameLoop);
}

document.addEventListener('keydown', (e) => {
    keys[e.code] = true;

    if (gameRunning && player && e.code === 'Space') {
        const bullet = player.shoot();
        if (bullet) bullets.push(bullet);
        e.preventDefault();
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

startBtn.addEventListener('click', () => {
    initGame();
    gameRunning = true;
    startBtn.style.display = 'none';
    gameLoop();
});

restartBtn.addEventListener('click', () => {
    initGame();
    gameRunning = true;
    restartBtn.style.display = 'none';
    gameLoop();
});