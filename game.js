// ゲーム設定
const CONFIG = {
    CANVAS_WIDTH: 1200,
    CANVAS_HEIGHT: 600,
    GRAVITY: 0.6,
    INITIAL_TIME: 120, // 120秒
    INITIAL_LONELINESS: 100,
    DASH_COST: 20,
    DASH_DURATION: 30, // フレーム数
    SCROLL_SPEED: 3,
    GOAL_DISTANCE: 5000
};

// ゲーム状態
class Game {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.canvas.width = CONFIG.CANVAS_WIDTH;
        this.canvas.height = CONFIG.CANVAS_HEIGHT;
        
        this.reset();
        this.setupEventListeners();
    }
    
    reset() {
        this.isRunning = false;
        this.frameCount = 0;
        this.scrollOffset = 0;
        this.timeRemaining = CONFIG.INITIAL_TIME;
        this.loneliness = CONFIG.INITIAL_LONELINESS;
        this.score = 0;
        this.startTime = 0;
        this.elapsedTime = 0;
        
        this.player = new Player();
        this.enemies = [];
        this.items = [];
        this.collectedItems = {
            kotatsu: false,
            chicken: false,
            cake: false,
            headphone: false
        };
        this.debuffs = {
            jumpReduction: false,
            dashCooldownIncrease: false,
            slidingDisabled: false
        };
        
        this.keys = {
            left: false,
            right: false,
            jump: false,
            dash: false
        };
        
        this.generateLevel();
    }
    
    setupEventListeners() {
        // タイトル画面
        document.getElementById('start-button').addEventListener('click', () => {
            this.showScreen('game-screen');
            this.start();
        });
        
        // 説明画面ボタン
        document.getElementById('help-button').addEventListener('click', () => {
            this.showScreen('help-screen');
        });
        
        // タイトルに戻るボタン
        document.getElementById('back-button').addEventListener('click', () => {
            this.showScreen('title-screen');
        });
        
        // リトライボタン
        document.getElementById('retry-button').addEventListener('click', () => {
            this.reset();
            this.showScreen('game-screen');
            this.start();
        });
        
        // キーボード入力
        document.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowLeft') this.keys.left = true;
            if (e.key === 'ArrowRight') this.keys.right = true;
            if (e.key === ' ' || e.key.toLowerCase() === 'a') {
                e.preventDefault();
                this.keys.jump = true;
            }
            if (e.key === 'Shift' || e.key.toLowerCase() === 'b') {
                e.preventDefault();
                this.keys.dash = true;
            }
        });
        
        document.addEventListener('keyup', (e) => {
            if (e.key === 'ArrowLeft') this.keys.left = false;
            if (e.key === 'ArrowRight') this.keys.right = false;
            if (e.key === ' ' || e.key.toLowerCase() === 'a') this.keys.jump = false;
            if (e.key === 'Shift' || e.key.toLowerCase() === 'b') this.keys.dash = false;
        });
    }
    
    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
        });
        document.getElementById(screenId).classList.add('active');
    }
    
    start() {
        this.isRunning = true;
        this.startTime = Date.now();
        this.gameLoop();
    }
    
    generateLevel() {
        // 敵の生成
        for (let i = 0; i < 30; i++) {
            const x = 800 + i * 300 + Math.random() * 200;
            const type = Math.floor(Math.random() * 4);
            this.enemies.push(new Enemy(x, type));
        }
        
        // アイテムの生成（必須アイテム）
        this.items.push(new Item(1200, 'kotatsu', '🔌', 5000));
        this.items.push(new Item(2000, 'chicken', '🍗', 3000));
        this.items.push(new Item(2800, 'cake', '🍰', 3000));
        this.items.push(new Item(3600, 'headphone', '🎧', 3000));
        
        // 回復アイテム（温かい飲み物）
        for (let i = 0; i < 10; i++) {
            const x = 1000 + i * 400 + Math.random() * 200;
            this.items.push(new Item(x, 'drink', '☕', 500, true));
        }
    }
    
    gameLoop() {
        if (!this.isRunning) return;
        
        this.update();
        this.render();
        this.frameCount++;
        
        requestAnimationFrame(() => this.gameLoop());
    }
    
    update() {
        // 時間更新（60FPSを想定）
        if (this.frameCount % 60 === 0) {
            this.timeRemaining--;
            if (this.timeRemaining <= 0) {
                this.gameOver(false);
                return;
            }
        }
        
        this.elapsedTime = (Date.now() - this.startTime) / 1000;
        
        // プレイヤー更新
        this.player.update(this.keys, this);
        
        // 画面スクロール
        if (this.player.x > CONFIG.CANVAS_WIDTH / 3) {
            const scrollAmount = (this.player.x - CONFIG.CANVAS_WIDTH / 3) * 0.1;
            this.scrollOffset += scrollAmount;
            this.player.x -= scrollAmount;
        }
        
        // 敵の更新と衝突判定
        this.enemies.forEach(enemy => {
            enemy.update();
            
            if (!this.player.isDashing && this.checkCollision(this.player, enemy)) {
                this.loneliness -= 10;
                this.showDebuffNotice('寂しさが増した！');
                enemy.x = -1000; // 衝突済みとしてマーク
                
                if (this.loneliness <= 0) {
                    this.loneliness = 0;
                    this.showDebuffNotice('諦めデバフ発生！');
                }
            }
        });
        
        // アイテムの衝突判定
        this.items.forEach(item => {
            if (item.active && this.checkCollision(this.player, item)) {
                this.collectItem(item);
            }
        });
        
        // ゴール判定
        if (this.scrollOffset >= CONFIG.GOAL_DISTANCE) {
            this.gameOver(true);
        }
        
        this.updateHUD();
    }
    
    render() {
        // 背景
        const gradient = this.ctx.createLinearGradient(0, 0, 0, CONFIG.CANVAS_HEIGHT);
        gradient.addColorStop(0, '#0f0c29');
        gradient.addColorStop(0.5, '#302b63');
        gradient.addColorStop(1, '#24243e');
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);
        
        // 星（背景装飾）
        for (let i = 0; i < 50; i++) {
            const x = (i * 73 + this.scrollOffset * 0.2) % CONFIG.CANVAS_WIDTH;
            const y = (i * 47) % CONFIG.CANVAS_HEIGHT;
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
            this.ctx.fillRect(x, y, 2, 2);
        }
        
        // 地面
        this.ctx.fillStyle = '#333';
        this.ctx.fillRect(0, CONFIG.CANVAS_HEIGHT - 50, CONFIG.CANVAS_WIDTH, 50);
        
        // 距離マーカー
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        this.ctx.font = '20px Arial';
        this.ctx.fillText(`距離: ${Math.floor(this.scrollOffset)}m / ${CONFIG.GOAL_DISTANCE}m`, 20, CONFIG.CANVAS_HEIGHT - 60);
        
        // アイテム描画
        this.items.forEach(item => {
            if (item.active) {
                item.render(this.ctx, this.scrollOffset);
            }
        });
        
        // 敵描画
        this.enemies.forEach(enemy => {
            enemy.render(this.ctx, this.scrollOffset);
        });
        
        // プレイヤー描画
        this.player.render(this.ctx);
    }
    
    checkCollision(obj1, obj2) {
        const actualX2 = obj2.x - this.scrollOffset;
        return obj1.x < actualX2 + obj2.width &&
               obj1.x + obj1.width > actualX2 &&
               obj1.y < obj2.y + obj2.height &&
               obj1.y + obj1.height > obj2.y;
    }
    
    collectItem(item) {
        item.active = false;
        this.score += item.score;
        
        if (item.isRecovery) {
            this.loneliness = Math.min(100, this.loneliness + 20);
            this.showDebuffNotice('温かい！寂しさが和らいだ', 'green');
        } else {
            this.collectedItems[item.type] = true;
            
            // デバフ適用
            if (item.type === 'chicken') {
                this.debuffs.jumpReduction = true;
                this.showDebuffNotice('🍗チキンをゲット！最高のクリスマスへ！', 'green');
            } else if (item.type === 'cake') {
                this.debuffs.dashCooldownIncrease = true;
                this.showDebuffNotice('🍰ケーキをゲット！聖夜の準備が整う！', 'green');
            } else if (item.type === 'kotatsu') {
                this.debuffs.slidingDisabled = true;
                this.showDebuffNotice('🔌コタツをゲット！快適な夜が待っている！', 'green');
            } else if (item.type === 'headphone') {
                this.showDebuffNotice('🎧ヘッドホンをゲット！完璧な孤独へ！', 'green');
            }
            
            // UI更新
            document.getElementById(`item-${item.type}`).classList.add('collected');
        }
    }
    
    showDebuffNotice(message, color = 'red') {
        const notice = document.getElementById('debuff-notice');
        notice.textContent = message;
        notice.style.background = color === 'green' ? 'rgba(50, 205, 50, 0.9)' : 'rgba(255, 50, 50, 0.9)';
        notice.classList.add('show');
        setTimeout(() => {
            notice.classList.remove('show');
        }, 2000);
    }
    
    updateHUD() {
        // 時間ゲージ
        const timePercent = (this.timeRemaining / CONFIG.INITIAL_TIME) * 100;
        document.getElementById('time-gauge').style.width = timePercent + '%';
        document.getElementById('time-text').textContent = this.timeRemaining + 's';
        
        // 寂しさゲージ
        const lonelinessPercent = (this.loneliness / CONFIG.INITIAL_LONELINESS) * 100;
        document.getElementById('loneliness-gauge').style.width = lonelinessPercent + '%';
        document.getElementById('loneliness-text').textContent = Math.floor(this.loneliness);
        
        // スコア
        document.getElementById('score-text').textContent = this.score;
    }
    
    gameOver(isCleared) {
        this.isRunning = false;
        
        const resultTitle = document.getElementById('result-title');
        const resultTime = document.getElementById('result-time');
        const resultScore = document.getElementById('result-score');
        const resultRank = document.getElementById('result-rank');
        const resultItems = document.getElementById('result-items');
        const resultMessage = document.getElementById('result-message');
        
        if (!isCleared) {
            resultTitle.textContent = 'タイムオーバー...';
            resultMessage.textContent = '夜明けは近い。しかし君の戦いは終わらない。メリークリスマス、ぼっち。';
            resultRank.textContent = 'バッド';
        } else {
            const allAItems = this.collectedItems.chicken && 
                             this.collectedItems.cake && 
                             this.collectedItems.headphone;
            
            if (allAItems && this.collectedItems.kotatsu) {
                resultTitle.textContent = 'トゥルーエンド！';
                resultMessage.textContent = 'おめでとう！最高の聖夜を手に入れた。君の孤独は誰にも邪魔できない。';
                resultRank.textContent = 'S';
            } else {
                resultTitle.textContent = 'クリア！';
                if (allAItems || this.collectedItems.kotatsu) {
                    resultMessage.textContent = '完走お疲れ様でした。後は楽しむだけ、頑張った自分を労おう。';
                    resultRank.textContent = 'A';
                } else {
                    resultMessage.textContent = 'とりあえず間に合った。何かが足りない。来年こそは完璧な孤独を。';
                    resultRank.textContent = 'B';
                }
            }
        }
        
        resultTime.textContent = this.elapsedTime.toFixed(2) + '秒';
        resultScore.textContent = this.score;
        
        // 収集アイテム表示
        const itemsCollected = [];
        if (this.collectedItems.kotatsu) itemsCollected.push('🔌コタツ');
        if (this.collectedItems.chicken) itemsCollected.push('🍗チキン');
        if (this.collectedItems.cake) itemsCollected.push('🍰ケーキ');
        if (this.collectedItems.headphone) itemsCollected.push('🎧ヘッドホン');
        resultItems.textContent = itemsCollected.join(', ') || 'なし';
        
        this.showScreen('result-screen');
    }
}

// プレイヤークラス
class Player {
    constructor() {
        this.x = 100;
        this.y = CONFIG.CANVAS_HEIGHT - 150;
        this.width = 40;
        this.height = 60;
        this.velocityX = 0;
        this.velocityY = 0;
        this.isGrounded = false;
        this.canDoubleJump = true; // 最初から二段ジャンプ可能に変更
        this.hasDoubleJumped = false;
        this.isDashing = false;
        this.dashTimer = 0;
        this.dashCooldown = 0;
    }
    
    update(keys, game) {
        // 横移動
        if (keys.left) {
            this.velocityX = -5;
        } else if (keys.right) {
            this.velocityX = 5;
        } else {
            this.velocityX = 0;
        }
        
        // ジャンプ
        if (keys.jump && !this.lastJumpKey) {
            if (this.isGrounded) {
                let jumpPower = -15;
                if (game.debuffs.jumpReduction) {
                    jumpPower = -12; // ジャンプ力低下
                }
                this.velocityY = jumpPower;
                this.isGrounded = false;
                this.hasDoubleJumped = false;
            } else if (this.canDoubleJump && !this.hasDoubleJumped) {
                this.velocityY = -12;
                this.hasDoubleJumped = true;
            }
        }
        this.lastJumpKey = keys.jump;
        
        // ダッシュ
        if (keys.dash && !this.lastDashKey && this.dashCooldown === 0) {
            if (game.loneliness >= CONFIG.DASH_COST) {
                game.loneliness -= CONFIG.DASH_COST;
                this.isDashing = true;
                this.dashTimer = CONFIG.DASH_DURATION;
                
                const cooldownTime = game.debuffs.dashCooldownIncrease ? 120 : 60;
                this.dashCooldown = cooldownTime;
            }
        }
        this.lastDashKey = keys.dash;
        
        // ダッシュ処理
        if (this.isDashing) {
            this.dashTimer--;
            if (this.dashTimer <= 0) {
                this.isDashing = false;
            }
        }
        
        if (this.dashCooldown > 0) {
            this.dashCooldown--;
        }
        
        // 重力
        this.velocityY += CONFIG.GRAVITY;
        
        // 位置更新
        this.x += this.velocityX;
        this.y += this.velocityY;
        
        // 地面判定
        const groundY = CONFIG.CANVAS_HEIGHT - 50 - this.height;
        if (this.y >= groundY) {
            this.y = groundY;
            this.velocityY = 0;
            this.isGrounded = true;
            this.hasDoubleJumped = false;
        } else {
            this.isGrounded = false;
        }
        
        // 画面端制限
        if (this.x < 0) this.x = 0;
        if (this.x > CONFIG.CANVAS_WIDTH - this.width) {
            this.x = CONFIG.CANVAS_WIDTH - this.width;
        }
    }
    
    render(ctx) {
        if (this.isDashing) {
            ctx.fillStyle = 'rgba(100, 200, 255, 0.7)';
            ctx.fillRect(this.x - 10, this.y - 10, this.width + 20, this.height + 20);
        }
        
        // プレイヤー本体（サラリーマン）
        ctx.fillStyle = '#333';
        ctx.fillRect(this.x, this.y, this.width, this.height);
        
        // 顔
        ctx.fillStyle = '#ffdbac';
        ctx.fillRect(this.x + 10, this.y + 5, 20, 20);
        
        // 目（疲れた表情）
        ctx.fillStyle = '#000';
        ctx.fillRect(this.x + 13, this.y + 10, 3, 3);
        ctx.fillRect(this.x + 24, this.y + 10, 3, 3);
        
        // スーツ
        ctx.fillStyle = '#1a1a1a';
        ctx.fillRect(this.x + 5, this.y + 25, 30, 35);
        
        // ネクタイ
        ctx.fillStyle = '#8b0000';
        ctx.fillRect(this.x + 17, this.y + 25, 6, 20);
    }
}

// 敵クラス
class Enemy {
    constructor(x, type) {
        this.x = x;
        this.type = type; // 0: カップル, 1: 子供, 2: サンタ, 3: 残業
        this.width = 50;
        this.height = this.type === 0 ? 60 : (this.type === 1 ? 40 : 60);
        this.y = CONFIG.CANVAS_HEIGHT - 50 - this.height;
        this.animFrame = 0;
    }
    
    update() {
        this.animFrame++;
    }
    
    render(ctx, scrollOffset) {
        const screenX = this.x - scrollOffset;
        
        if (screenX < -100 || screenX > CONFIG.CANVAS_WIDTH + 100) return;
        
        switch(this.type) {
            case 0: // カップル
                ctx.fillStyle = '#ff69b4';
                ctx.fillRect(screenX, this.y, 20, this.height);
                ctx.fillRect(screenX + 30, this.y, 20, this.height);
                ctx.fillStyle = '#ff1493';
                ctx.font = '30px Arial';
                ctx.fillText('💑', screenX + 5, this.y + 40);
                break;
            case 1: // 子供
                ctx.fillStyle = '#ffd700';
                ctx.fillRect(screenX, this.y, this.width, this.height);
                ctx.fillStyle = '#000';
                ctx.font = '30px Arial';
                ctx.fillText('👦', screenX + 5, this.y + 30);
                break;
            case 2: // サンタ
                ctx.fillStyle = '#dc143c';
                ctx.fillRect(screenX, this.y, this.width, this.height);
                ctx.fillStyle = '#fff';
                ctx.font = '35px Arial';
                ctx.fillText('🎅', screenX + 5, this.y + 40);
                break;
            case 3: // 残業の残滓
                ctx.fillStyle = '#4a4a4a';
                ctx.globalAlpha = 0.7;
                ctx.fillRect(screenX, this.y, this.width, this.height);
                ctx.globalAlpha = 1.0;
                ctx.fillStyle = '#888';
                ctx.font = '25px Arial';
                ctx.fillText('📄', screenX + 10, this.y + 35);
                break;
        }
    }
}

// アイテムクラス
class Item {
    constructor(x, type, emoji, score, isRecovery = false) {
        this.x = x;
        this.type = type;
        this.emoji = emoji;
        this.score = score;
        this.isRecovery = isRecovery;
        this.width = 40;
        this.height = 40;
        this.y = CONFIG.CANVAS_HEIGHT - 50 - this.height - Math.random() * 200;
        this.active = true;
        this.animFrame = 0;
    }
    
    render(ctx, scrollOffset) {
        if (!this.active) return;
        
        const screenX = this.x - scrollOffset;
        if (screenX < -100 || screenX > CONFIG.CANVAS_WIDTH + 100) return;
        
        this.animFrame++;
        const bounce = Math.sin(this.animFrame * 0.1) * 5;
        
        // 光るエフェクト
        ctx.fillStyle = this.isRecovery ? 'rgba(255, 200, 100, 0.3)' : 'rgba(100, 200, 255, 0.3)';
        ctx.fillRect(screenX - 5, this.y + bounce - 5, this.width + 10, this.height + 10);
        
        // アイテム本体
        ctx.font = '35px Arial';
        ctx.fillText(this.emoji, screenX, this.y + bounce + 30);
    }
}

// ゲーム開始
let game;
window.addEventListener('load', () => {
    game = new Game();
});
