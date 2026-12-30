// Outbreak Containment by Charlie Walsh.
// Adapted for this page: music and score saving removed, keys only work while the game has focus.


// This game is called "Outbreak Containment". The player is a health responder trying to contain an outbreak. The player moves around the city curing infected civilians while avoiding contact with infected agents. If t0o many civilians become infected, the outbreak is out of control and the player loses completely. If the player cures enough civilians, they win and are promoted to the next level, where the infection spreads faster and there are more infected agents. The player can also pick up power-ups that randomly spawn in the city to help them in their mission.

// ----- Canvas --------------------------------------------------
let canvas;
let context;


// ----- Frame-rate limiter (same as asteroids.js) ---------------
const FPS         = 30;
const fpsInterval = 1000 / FPS; // the denominator is frames-per-second
let then          = Date.now();
let newLevel    = 1;
let animationRequest;



// ----- Game constants ------------------------------------------
// Constnts for my game. I am using caps to show that these are the constants
// I looked up why you use capitals for constants: https://javascript.info/variables
const CANVAS_W           = 800; // This is the width of the game
const CANVAS_H           = 600; // and the height
const CIVILIANS_To_Spawn = 30; 
const INFECTED_To_Spawn  = 10;
const CIVILIANS_TO_WIN   = 20;
const CIVILIANS_TO_UP_LEVL   = 2;
const MAX_INFECTED_TO_LOSE = 10;


// ----- Game state ----------------------------------------------
// I used a variable to track what screen the game is on (start, playing, win, lose)
// I got the idea from the MDN breakout game tutorial:
// https://developer.mozilla.org/en-US/docs/Games/Tutorials/2D_Breakout_game_pure_JavaScript/Game_over
let gameState  = 'start';
let frameCount = 0;
let myMusic; 
let paused = false;
let xhttp;
let levelUpMessageTimer = 0;

// ----- Keyboard flags
let moveLeft  = false;
let moveUp    = false;
let moveRight = false;
let moveDown  = false;


// ----- Player --------------------------------------------------
// The player's object with attribute starting coords, speed etc
let player = {
    x: 392, y: 242,
    width: 16, height: 16,
    speed: 3,
    lives: 3,
    score: 0,
    level: 0
};


// ----- Game object arrays -------------------------------------------
let infected  = [];
let civilians = [];
let powerUps = [];
let speedBoostTimer = 0;



document.addEventListener("DOMContentLoaded", init, false);

function init() {
    canvas  = document.querySelector("#game");
    context = canvas.getContext("2d");
    // I am putting in console logging so that I can understand the code better
    // https://www.w3schools.com/jsref/met_console_log.asp
    console.log("Hello world");
    console.log("context: ", context)  // This shows the canvas object
    canvas.addEventListener("keydown", handleKeyDown, false);
    canvas.addEventListener("keyup",   handleKeyUp,   false);

    loop();  // start the gamr loop
}
  

function loop() {
    animationRequest = window.requestAnimationFrame(loop);

    const now     = Date.now();
    const elapsed = now - then;
    if (elapsed < fpsInterval) return;
    then = now - (elapsed % fpsInterval);

    if (!paused) {
        update();
    }

    render();
}

function update() {
    if (gameState !== 'playing') return;

    frameCount++;

    updatePlayer();
    updateCivilians();
    updateInfected();
    updatePowerUps();
    checkInfectionSpread();
    checkPlayerContact();
    checkTreatment();
    checkPowerUpPickup();
    checkWinLose();
    checkUpLevel();
}

// Tried to stop the player going off screen - had to use clamping.
// See: https://dev.to/timothee/quick-and-easy-value-clamping-13jc
function updatePlayer() {
    let currentSpeed = player.speed;

    if (speedBoostTimer > 0) {
        currentSpeed = player.speed * 1.8;
        speedBoostTimer--;
    }

    if (moveLeft)  player.x -= currentSpeed;
    if (moveRight) player.x += currentSpeed;
    if (moveUp)    player.y -= currentSpeed;
    if (moveDown)  player.y += currentSpeed;

    player.x = Math.max(0, Math.min(CANVAS_W - player.width,  player.x));
    player.y = Math.max(0, Math.min(CANVAS_H - player.height, player.y));
}

function updateCivilians() {
    for (let c of civilians) {
        

        wander(c, 0.8);

        c.x = Math.max(0, Math.min(CANVAS_W - c.width,  c.x));
        c.y = Math.max(0, Math.min(CANVAS_H - c.height, c.y));
    }
}

function updateInfected() {
    for (let inf of infected) {
        wander(inf, 1.4 + player.level * 0.2);

        inf.x = Math.max(0, Math.min(CANVAS_W - inf.width,  inf.x));
        inf.y = Math.max(0, Math.min(CANVAS_H - inf.height, inf.y));
    }
}

// This code is used to update the sped of the various game objects.
// See https://discussions.unity.com/t/making-npcs-wander-in-2d/697084/2 
function wander(entity, speed) {
    entity.wanderTimer--;

    if (entity.wanderTimer <= 0) {
        entity.dx = randint(-1, 1) * speed;
        entity.dy = randint(-1, 1) * speed;
        entity.wanderTimer = randint(30, 90);
    }

    entity.x += entity.dx;
    entity.y += entity.dy;
}

// --- Infection spread: infected agent touches healthy civilian -
function checkInfectionSpread() {
    for (let inf of infected) {
        for (let c of civilians) {
            if (c.state === 'healthy' && is_colliding(inf, c)) {
                if (Math.random() < 0.3 + player.level * 0.05) {
                    c.state = 'infected';
                }
            }
        }
    }
}


// Player contact with infected agent so loose a life
function checkPlayerContact() {
    for (let inf of infected) {
        if (is_colliding(player, inf)) {
            player.lives--;
            inf.x = randint(0, 1) === 0 ? 0 : CANVAS_W - inf.width;
            inf.y = randint(40, CANVAS_H - inf.height);
            inf.wanderTimer = 0;
            // Play a sound
            console.log("ToDo = play a sound here when a collision is detected!")
            // Play a short mp3
            break;
        }
    }
}

// Player cures an infected civilian
function checkTreatment() {
    for (let c of civilians) {
        if (c.state === 'infected' && is_colliding(player, c)) {
            c.state = 'vaccinated';
            player.score++;
            break;
        }
    }
}
function spawnPowerUp() {
    powerUps.push({
        x: randint(20, CANVAS_W - 30),
        y: randint(40, CANVAS_H - 30),
        width: 14,
        height: 14,
        type: 'speed'
    });
}

function updatePowerUps() {
    if (frameCount % 600 === 0 && powerUps.length < 1) {
        spawnPowerUp();
    }
}

function checkPowerUpPickup() {
    for (let i = 0; i < powerUps.length; i++) {
        if (is_colliding(player, powerUps[i])) {
            if (powerUps[i].type === 'speed') {
                speedBoostTimer = 180;
            }
            powerUps.splice(i, 1);
        }
    }
}

// if too many civilians become infected the outbreak is out of control and the player loses completely.
// I used .filter() to count how many civilians are in each state, see:
// https://www.w3schools.com/jsref/jsref_filter.asp
function checkWinLose() {
    if (player.lives <= 0) {
        endGame('lose');
        return;
    }

    const infectedCount = civilians.filter(c => c.state === 'infected').length;
    if (infectedCount >= 10) {
        endGame('lose');
        return;
    }

    const nVaccinated = civilians.filter(c => c.state === 'vaccinated').length;
    if (nVaccinated >= CIVILIANS_TO_WIN) {
        endGame('win');
    }
}

function checkUpLevel() {
    
    newLevel=Math.floor(player.score / CIVILIANS_TO_UP_LEVL);
    if (player.level < newLevel) {
        console.log("player has gone up a level!")
        levelUpMessageTimer = 60;
        context.strokeStyle = '#fbf30e';
        player.level=newLevel;
        spawnEntities();
        levelUpMessageTimer = 60;
    }

}


// Called once when the player starts the game.
function spawnEntities() {
    civilians = [];
     infected  = [];

    for (let i = 0; i < CIVILIANS_To_Spawn; i++) {
        civilians.push(makeCivilian());
    }
    for (let i = 0; i < INFECTED_To_Spawn + player.level * 2; i++) {
        infected.push(makeInfected());
    }
}

// Create a new civilian with random starting position and return it
function makeCivilian() {
    return {
        x: randint(20, CANVAS_W - 30),
        y: randint(40, CANVAS_H - 30),
        width: 10, height: 10,
        state: 'healthy',
        dx: 0, dy: 0,
        wanderTimer: randint(20, 80)
    };
}

// I spawn infected agents at the edges of the canvas so they come in from outside
// I got the idea for this from: https://blog.sklambert.com/html5-canvas-game-the-enemy-ships/
function makeInfected() {
    const edge = randint(0, 3);
    let x, y;
    if      (edge === 0) { x = randint(0, CANVAS_W); y = 0; }
    else if (edge === 1) { x = CANVAS_W - 12;        y = randint(40, CANVAS_H); }
    else if (edge === 2) { x = randint(0, CANVAS_W); y = CANVAS_H - 12; }
    else                 { x = 0;                    y = randint(40, CANVAS_H); }

    return {
        x, y,
        width: 12, height: 12,
        state: 'infected',
        dx: 0, dy: 0,
        wanderTimer: randint(10, 40)
    };
}


function render() {
    context.clearRect(0, 0, CANVAS_W, CANVAS_H);

    if (gameState === 'start') {
        renderStartScreen();
        return;
    }

    if (gameState === 'playing') {
        renderGame();
        if (paused) {
            renderPauseScreen();
        }
        return;
    }

    if (gameState === 'win') {
        renderWin();
        return;
    }

    if (gameState === 'lose') {
        renderLose();
        return;
    }
}

function renderGame() {
    drawCityGrid();
    renderCivilians();
    renderInfected();
    renderPowerUps();
    drawPlayer();
    renderScoreSection();

    if (levelUpMessageTimer > 0) {
        context.fillStyle = '#fbf30e';
        context.font = 'bold 20px monospace';
        context.textAlign = 'center';
        context.fillText('LEVEL UP!', CANVAS_W / 2, 50);
        levelUpMessageTimer--;
}
}

// I looked up how to draw a semi-transparent rectangle over the game to dim it when paused
// the rgba colour lets you set the opacity - https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Applying_styles_and_colors
function renderPauseScreen() {
    context.fillStyle = 'rgba(0, 0, 0, 0.55)';
    context.fillRect(0, 0, CANVAS_W, CANVAS_H);

    context.fillStyle = '#00ffcc';
    context.font = 'bold 36px monospace';
    context.textAlign = 'center';
    context.fillText('PAUSED', CANVAS_W / 2, CANVAS_H / 2 - 40);

    context.fillStyle = '#cccccc';
    context.font = '16px monospace';
    context.fillText('Press P to resume', CANVAS_W / 2, CANVAS_H / 2);
    context.fillText('Arrow keys to move', CANVAS_W / 2, CANVAS_H / 2 + 30);
    context.fillText('Avoid infected and cure civilians', CANVAS_W / 2, CANVAS_H / 2 + 60);
}


function renderCivilians() {
    for (let c of civilians) {
        if      (c.state === 'healthy')    context.fillStyle = '#44ff44';
        else if (c.state === 'infected')   context.fillStyle = '#ff9966';
        else                               context.fillStyle = '#ffffff';

        context.fillRect(c.x, c.y, c.width, c.height);

        context.fillStyle = 'rgba(0,0,0,0.4)';
        context.fillRect(c.x + 3, c.y + 3, 4, 4);
    }
}

// draws the infected agents as red squares with a darker red X over them
function renderInfected() {
    for (let inf of infected) {
        context.fillStyle = '#ff3333';
        context.fillRect(inf.x, inf.y, inf.width, inf.height);

        context.strokeStyle = '#800000';
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(inf.x + 2,              inf.y + 2);
        context.lineTo(inf.x + inf.width - 2,  inf.y + inf.height - 2);
        context.moveTo(inf.x + inf.width - 2,  inf.y + 2);
        context.lineTo(inf.x + 2,              inf.y + inf.height - 2);
        context.stroke();
    }
}

function renderPowerUps() {
    for (let p of powerUps) {
        context.fillStyle = '#ffff00';
        context.fillRect(p.x, p.y, p.width, p.height);

        context.fillStyle = '#000';
        context.fillRect(p.x + 5, p.y + 2, 4, 10);
        context.fillRect(p.x + 2, p.y + 5, 10, 4);
    }
}

// --- Player --------------------------------------------------

function drawPlayer() {
    context.fillStyle = '#00ffcc';
    context.fillRect(player.x, player.y, player.width, player.height);

    context.fillStyle = '#000';
    const cx = player.x + player.width  / 2;
    const cy = player.y + player.height / 2;
    context.fillRect(cx - 1, cy - 5, 2, 10);
    context.fillRect(cx - 5, cy - 1, 10, 2);
}

// ScoreSection shows score/lives etc on screen during the game
// I looked up how to draw score and lives onto the canvas here:
// https://developer.mozilla.org/en-US/docs/Games/Tutorials/2D_Breakout_game_pure_JavaScript/Track_the_score_and_win
function renderScoreSection() {
    context.fillStyle = 'rgba(0,0,0,0.65)';
    context.fillRect(0, 0, CANVAS_W, 22);

    context.font = '11px monospace';

    context.fillStyle = '#00ffcc';
    context.textAlign = 'left';
    context.fillText('Score: ' + player.score, 8, 24); 

    context.fillStyle = '#00ffcc';
    context.textAlign = 'left';
    context.fillText('Level: ' + player.level, 8, 14);

    context.textAlign = 'right';
    context.fillStyle = '#ff6666';
    const heartsText = player.lives > 0 ? '♥ '.repeat(player.lives).trim() : '—';
    context.fillText('Lives: ' + heartsText, CANVAS_W - 8, 14);

    if (speedBoostTimer > 0) {
        context.textAlign = 'center';
        context.fillStyle = '#ffff00';
        context.fillText('Speed Boost Active', CANVAS_W / 2, 14);
    }
}


// --- Start screen --------------------------------------------
function renderStartScreen() {
    drawCityGrid();

    context.fillStyle = '#00ffcc';
    context.font = 'bold 32px monospace';
    context.textAlign = 'center';
    context.fillText('OUTBREAK CONTAINMENT', CANVAS_W / 2, 100);

    context.fillStyle = '#aaa';
    context.font = '14px monospace';
    context.fillText('Pandemic Response Game', CANVAS_W / 2, 140);

    context.fillStyle = '#ccc';
    context.font = '13px monospace';
    context.fillText('ARROW KEYS to move your health responder', CANVAS_W / 2, 210);
    context.fillText('Walk into orange civilians to cure them', CANVAS_W / 2, 236);
    context.fillText('Avoid the red infected agents - 3 hits and you lose', CANVAS_W / 2, 262);
    context.fillText('Cure ' + CIVILIANS_TO_WIN + ' civilians to win', CANVAS_W / 2, 288);
    context.fillText('Press P to pause the game', CANVAS_W / 2, 314);
    context.fillText('If too many civilians get infected, you lose', CANVAS_W / 2, 340);

    context.fillStyle = '#00ffcc';
    context.font = 'bold 15px monospace';
    context.fillText('Press SPACE to begin', CANVAS_W / 2, 450);

    renderLegend();
}

// --- Win screen ---------------------------------------
function renderWin() {
    drawCityGrid();

    context.fillStyle = '#00ffcc';
    context.font = 'bold 42px monospace';
    context.textAlign = 'center';
    context.fillText('CONTAINED', CANVAS_W / 2, CANVAS_H / 2 - 60);

    context.fillStyle = '#ccc';
    context.font = '15px monospace';
    context.fillText('You saved the city!', CANVAS_W / 2, CANVAS_H / 2);
    context.fillText('Final score: ' + player.score, CANVAS_W / 2, CANVAS_H / 2 + 28);

    context.fillStyle = '#aaa';
    context.font = '13px monospace';
    context.fillText('Press R to play again', CANVAS_W / 2, CANVAS_H / 2 + 80);
}

// --- Lose screen ---------------------------------------
function renderLose() {
    drawCityGrid();

    context.fillStyle = '#ff3333';
    context.font = 'bold 42px monospace';
    context.textAlign = 'center';
    context.fillText('OUTBREAK', CANVAS_W / 2, CANVAS_H / 2 - 60);

    context.fillStyle = '#ccc';
    context.font = '15px monospace';
    context.fillText('The infection spread too far.', CANVAS_W / 2, CANVAS_H / 2);
    context.fillText('Final score: ' + player.score, CANVAS_W / 2, CANVAS_H / 2 + 28);

    context.fillStyle = '#aaa';
    context.font = '13px monospace';
    context.fillText('Press R to play again', CANVAS_W / 2, CANVAS_H / 2 + 80);
}

// --- Draw helpers --------------------------------------------
// Draw the game grid. If I had more time I would make this look more like a city
// I had to look up how to draw lines on the canvas using beginPath, moveTo and lineTo
// https://www.w3schools.com/tags/canvas_lineto.asp
function drawCityGrid() {
    context.strokeStyle = '#1a1a1a';
    context.lineWidth = 0.5;
    const step = 32;
    for (let x = 0; x < CANVAS_W; x += step) {
        context.beginPath();
        context.moveTo(x, 0);
        context.lineTo(x, CANVAS_H);
        context.stroke();
    }
    for (let y = 0; y < CANVAS_H; y += step) {
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(CANVAS_W, y);
        context.stroke();
    }
}

function renderLegend() {
    const items = [
        { color: '#00ffcc', label: 'You (responder)' },
        { color: '#ff3333', label: 'Infected agent' },
        { color: '#44ff44', label: 'Healthy civilian' },
        { color: '#ff9966', label: 'Infected civilian' },
    ];
    const itemW = CANVAS_W / items.length;
    const y     = CANVAS_H * 0.92;

    context.font = '11px monospace';
    items.forEach((item, i) => {
        const x = itemW * i + itemW / 2;
        context.fillStyle = item.color;
        context.fillRect(x - 40, y - 9, 10, 10);
        context.fillStyle = '#888';
        context.textAlign = 'left';
        context.fillText(item.label, x - 27, y);
    });
}


//the pause section of the code below bas on
// https://stackoverflow.com/questions/43814422/how-to-pause-simple-canvas-game-made-with-js-and-html5
function handleKeyDown(event) {
    if (event.key === "ArrowLeft" ||
        event.key === "ArrowRight" ||
        event.key === "ArrowUp" ||
        event.key === "ArrowDown" ||
        event.key === " ") {
        event.preventDefault();
    }

    if (event.key === 'ArrowLeft')  moveLeft  = true;
    if (event.key === 'ArrowRight') moveRight = true;
    if (event.key === 'ArrowUp')    moveUp    = true;
    if (event.key === 'ArrowDown')  moveDown  = true;

    if ((event.key === 'p' || event.key === 'P') && gameState === 'playing') {
        paused = !paused;

        moveLeft  = false;
        moveRight = false;
        moveUp    = false;
        moveDown  = false;

        if (myMusic) {
            if (paused) {
                myMusic.pause();
            } else {
                myMusic.play().catch(function(err) {
                    console.log("Music failed:", err);
                });
            }
        }
    }

    if (event.key === ' ' && gameState === 'start') startGame();

    if ((event.key === 'r' || event.key === 'R') &&
        (gameState === 'win' || gameState === 'lose')) {
        resetGame();
    }
}

function handleKeyUp(event) {
    if (event.key === 'ArrowLeft')  moveLeft  = false;
    if (event.key === 'ArrowRight') moveRight = false;
    if (event.key === 'ArrowUp')    moveUp    = false;
    if (event.key === 'ArrowDown')  moveDown  = false;
}


function startGame() {
    frameCount = 0;
    paused = false;
    powerUps = [];
    speedBoostTimer = 0;
    spawnEntities();
    gameState = 'playing';
    // I figured out music by researching technique at https://www.w3schools.com/graphics/game_sound.as 
}

function resetGame() {
    player.x     = 392;
    player.y     = 242;
    player.lives = 3;
    player.score = 0;
    player.level = 0;
    infected = [];
    civilians = [];
    powerUps = [];
    speedBoostTimer = 0;
    gameState = 'start';
    paused = false;
}

function endGame(outcome) {
    gameState = outcome;
}

function handleScoreResponse() {
    // Check that the response has fully arrived
    if (xhttp.readyState === 4) {
        // Check the request was successful
        if (xhttp.status === 200) {
            console.debug('Score stored:', xhttp.responseText);
        }
    }
}


function randint(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function is_colliding(a, b) {
    if (a.x + a.width < b.x ||
        b.x + b.width < a.x ||
        a.y + a.height < b.y ||
        b.y + b.height < a.y) {
        return false;
    } else {
        return true;
    }
}


// Buttons for touch screens and mouse users
{
  const send=(type,key)=>canvas.dispatchEvent(new KeyboardEvent(type,{key,bubbles:true,cancelable:true}));
  document.querySelector('#start').addEventListener('click',()=>{canvas.focus({preventScroll:true});send('keydown','r');send('keydown',' ')});
  document.querySelector('#pause').addEventListener('click',()=>send('keydown','p'));
  for(const b of document.querySelectorAll('[data-key]')){
    const k=b.dataset.key;
    b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);send('keydown',k)});
    for(const t of ['pointerup','pointercancel'])b.addEventListener(t,()=>send('keyup',k));
    b.addEventListener('contextmenu',e=>e.preventDefault());
  }
  const stop=()=>{for(const k of ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'])send('keyup',k)};
  addEventListener('DOMContentLoaded',()=>canvas.addEventListener('blur',stop));
}
