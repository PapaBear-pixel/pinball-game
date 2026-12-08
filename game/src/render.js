// Everything the player sees: the Lagos-at-night table, its lights and the scoreboard panel,
// painted on one canvas. The renderer only reads the world; it never changes it.

import {
  BUMPERS,
  FONT,
  INLANES,
  LAGOS_LETTERS,
  LAGOS_TARGETS,
  NEON_LETTERS,
  NEON_TARGETS,
  PALETTE,
  PLUNGER,
  RAMPS,
  RULES,
  SLINGSHOTS,
  SPINNER,
  TABLE,
  VIEW,
} from './config.js';
import { flipperTip } from './physics.js';
import { bumperPoints } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const DEGREES = Math.PI / 180;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const scale = { x: 1, y: 1 };

  function fitCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    scale.x = canvas.width / VIEW.width;
    scale.y = canvas.height / VIEW.height;
  }

  function drawSkyline(state) {
    // Lagos at night, silhouetted behind the top of the table: towers with lit windows.
    const buildings = [
      { x: 90, w: 46, h: 120 }, { x: 142, w: 34, h: 90 }, { x: 182, w: 52, h: 150 },
      { x: 240, w: 38, h: 105 }, { x: 284, w: 44, h: 135 }, { x: 334, w: 30, h: 80 },
      { x: 370, w: 40, h: 110 }, { x: 416, w: 48, h: 145 }, { x: 470, w: 34, h: 95 },
      { x: 510, w: 46, h: 125 }, { x: 562, w: 36, h: 85 }, { x: 604, w: 44, h: 115 },
    ];
    ctx.save();
    ctx.beginPath();
    ctx.arc(TABLE.arcCentreX, TABLE.arcCentreY, TABLE.arcRadius - 2, Math.PI, 0);
    ctx.closePath();
    ctx.clip();
    const horizon = 318;
    for (const building of buildings) {
      ctx.fillStyle = '#0b1230';
      ctx.fillRect(building.x, horizon - building.h, building.w, building.h);
      ctx.fillStyle = '#1b2c5e';
      ctx.fillRect(building.x, horizon - building.h, building.w, 3);
      // Lit windows, seeded so the skyline never changes between frames.
      let seed = building.x * 7919 + building.h * 104729;
      for (let row = 0; row < Math.floor(building.h / 16); row += 1) {
        for (let col = 0; col < Math.floor(building.w / 12); col += 1) {
          seed = (seed * 1103515245 + 12345) & 0x7fffffff;
          if (seed % 3 === 0) {
            ctx.fillStyle = seed % 5 === 0 ? PALETTE.neonPink : PALETTE.neonYellow;
            ctx.globalAlpha = 0.75;
            ctx.fillRect(building.x + 5 + col * 12, horizon - building.h + 8 + row * 16, 5, 7);
            ctx.globalAlpha = 1;
          }
        }
      }
    }
    ctx.restore();
    void state;
  }

  function drawTableFrame() {
    // The playfield: a deep-navy slab with a neon rim and a faint grid.
    ctx.fillStyle = PALETTE.table;
    ctx.beginPath();
    ctx.moveTo(TABLE.left, 320);
    ctx.arc(TABLE.arcCentreX, TABLE.arcCentreY, TABLE.arcRadius, Math.PI, 0);
    ctx.lineTo(TABLE.right, TABLE.laneFloorY);
    ctx.lineTo(TABLE.left, TABLE.laneFloorY);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(56, 120, 255, 0.10)';
    ctx.lineWidth = 1;
    for (let x = TABLE.left; x <= TABLE.right; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, VIEW.height);
      ctx.stroke();
    }
    for (let y = 40; y <= VIEW.height; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VIEW.width, y);
      ctx.stroke();
    }
    // A soft glow where the ball drops from the top.
    const glow = ctx.createRadialGradient(380, 200, 10, 380, 200, 260);
    glow.addColorStop(0, 'rgba(34, 211, 238, 0.10)');
    glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 760, 480);
    ctx.restore();
    // Neon rim.
    ctx.strokeStyle = PALETTE.neonCyan;
    ctx.lineWidth = 3;
    ctx.shadowColor = PALETTE.neonCyan;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(TABLE.left, 320);
    ctx.arc(TABLE.arcCentreX, TABLE.arcCentreY, TABLE.arcRadius, Math.PI, 0);
    ctx.lineTo(TABLE.right, TABLE.laneFloorY);
    ctx.lineTo(TABLE.left, TABLE.laneFloorY);
    ctx.closePath();
    ctx.stroke();
    ctx.shadowBlur = 0;
    // The plunger lane divider.
    ctx.strokeStyle = PALETTE.tableEdge;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(TABLE.laneDividerX, TABLE.laneDividerTopY);
    ctx.lineTo(TABLE.laneDividerX, TABLE.laneDividerBottomY);
    ctx.stroke();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('PLUNGER', 680, 300);
  }

  function drawTitleArt() {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `800 30px ${FONT}`;
    ctx.shadowColor = PALETTE.neonPink;
    ctx.shadowBlur = 14;
    ctx.fillStyle = PALETTE.neonPink;
    ctx.fillText('LAGOS', 380, 52);
    ctx.shadowColor = PALETTE.neonCyan;
    ctx.fillStyle = PALETTE.neonCyan;
    ctx.fillText('NEON NIGHTS', 380, 82);
    ctx.restore();
  }

  function drawRamps() {
    for (const ramp of RAMPS) {
      // The channel: two glowing arcs with the lane between them.
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.55)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(ramp.centreX, ramp.centreY, (ramp.outerRadius + ramp.innerRadius) / 2, Math.PI, 0);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.neonPink;
      ctx.lineWidth = 2;
      ctx.shadowColor = PALETTE.neonPink;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(ramp.centreX, ramp.centreY, ramp.outerRadius, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ramp.centreX, ramp.centreY, ramp.innerRadius, Math.PI, 0);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = PALETTE.neonPink;
      ctx.font = `700 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`${ramp.name.toUpperCase()} RAMP`, ramp.centreX, ramp.centreY - ramp.outerRadius - 8);
    }
  }

  function drawBumpers(state) {
    for (const bumper of BUMPERS) {
      const lit = state.flashBumper === bumper && state.flashSecondsLeft > 0;
      const rushing = state.rushSecondsLeft > 0;
      ctx.save();
      if (lit || rushing) {
        ctx.shadowColor = bumper.colour;
        ctx.shadowBlur = lit ? 26 : 12;
      }
      const gradient = ctx.createRadialGradient(
        bumper.x - 8, bumper.y - 8, 2, bumper.x, bumper.y, bumper.radius,
      );
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(0.35, bumper.colour);
      gradient.addColorStop(1, '#0a1030');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, bumper.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = bumper.colour;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, bumper.radius - 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#0a1030';
      ctx.font = `800 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(bumperPoints(state)), bumper.x, bumper.y + 4);
    }
  }

  function drawTargets(state) {
    for (const target of LAGOS_TARGETS) {
      const index = LAGOS_LETTERS.indexOf(target.letter);
      const lit = state.lagosLit[index];
      ctx.save();
      if (lit) {
        ctx.shadowColor = PALETTE.neonGreen;
        ctx.shadowBlur = 16;
      }
      ctx.fillStyle = lit ? PALETTE.neonGreen : '#16224d';
      ctx.strokeStyle = lit ? PALETTE.neonGreen : PALETTE.tableEdge;
      ctx.lineWidth = 2;
      roundRect(target.x, target.y, target.width, target.height, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = lit ? '#06210f' : PALETTE.text;
      ctx.font = `800 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(target.letter, target.x + target.width / 2, target.y + 13);
    }
    for (const target of NEON_TARGETS) {
      const index = NEON_LETTERS.indexOf(target.letter);
      const lit = state.neonLit[index];
      ctx.save();
      if (lit) {
        ctx.shadowColor = PALETTE.neonOrange;
        ctx.shadowBlur = 16;
      }
      ctx.fillStyle = lit ? PALETTE.neonOrange : '#16224d';
      ctx.strokeStyle = lit ? PALETTE.neonOrange : PALETTE.tableEdge;
      ctx.lineWidth = 2;
      roundRect(target.x, target.y, target.width, target.height, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = lit ? '#2a1503' : PALETTE.text;
      ctx.font = `800 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(target.letter, target.x + target.width / 2, target.y + 20);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('LIGHT LAGOS FOR x5 + NEON RUSH', 160, 462);
    ctx.fillText('NEON = MULTIBALL', 545, 372);
  }

  function drawSpinner(state) {
    ctx.save();
    ctx.translate(SPINNER.x, SPINNER.y);
    ctx.rotate(state.spinnerAngle);
    ctx.strokeStyle = PALETTE.neonYellow;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.shadowColor = PALETTE.neonYellow;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(-SPINNER.length / 2, 0);
    ctx.lineTo(SPINNER.length / 2, 0);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = PALETTE.neonYellow;
    ctx.beginPath();
    ctx.arc(SPINNER.x, SPINNER.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SPINNER', SPINNER.x, SPINNER.y + 34);
  }

  function drawSlingshots(state) {
    for (const sling of SLINGSHOTS) {
      const flashing = state.slingFlash === sling.name && state.slingFlashSecondsLeft > 0;
      ctx.save();
      if (flashing) {
        ctx.shadowColor = PALETTE.neonYellow;
        ctx.shadowBlur = 18;
      }
      ctx.fillStyle = flashing ? PALETTE.neonYellow : '#1b2c5e';
      ctx.strokeStyle = PALETTE.neonYellow;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sling.x1, sling.y1);
      ctx.lineTo(sling.x2, sling.y2);
      ctx.lineTo(sling.x1, sling.y2 + 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawInlanes(state) {
    for (const lane of INLANES) {
      const index = INLANES.indexOf(lane);
      const lit = state.inlanesLit[index];
      ctx.save();
      if (lit) {
        ctx.shadowColor = PALETTE.neonCyan;
        ctx.shadowBlur = 14;
      }
      ctx.fillStyle = lit ? PALETTE.neonCyan : '#16224d';
      ctx.beginPath();
      ctx.arc(lane.x, lane.y, lane.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = PALETTE.tableEdge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(lane.x, lane.y, lane.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawFlipper(flipper) {
    const tip = flipperTip(flipper);
    ctx.save();
    ctx.shadowColor = PALETTE.flipper;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = PALETTE.flipper;
    ctx.lineWidth = flipper.radius * 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(flipper.pivotX, flipper.pivotY);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#7a6300';
    ctx.beginPath();
    ctx.arc(flipper.pivotX, flipper.pivotY, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBall(ball) {
    const gradient = ctx.createRadialGradient(ball.x - 4, ball.y - 4, 1, ball.x, ball.y, ball.radius);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.5, PALETTE.ball);
    gradient.addColorStop(1, '#5b6472');
    ctx.save();
    ctx.shadowColor = 'rgba(255,255,255,0.7)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawDrain() {
    ctx.fillStyle = '#04060d';
    ctx.beginPath();
    ctx.moveTo(330, 690);
    ctx.lineTo(430, 690);
    ctx.lineTo(430, 700);
    ctx.lineTo(330, 700);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `800 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('DRAIN', 380, 700);
  }

  function drawPlunger(state) {
    if (!state.plungerBall) return;
    const ball = state.plungerBall;
    // The spring under the ball.
    ctx.strokeStyle = '#8b93a3';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let y = TABLE.laneFloorY; y >= ball.y + ball.radius; y -= 8) {
      ctx.moveTo(672, y);
      ctx.lineTo(688, y - 4);
    }
    ctx.stroke();
    // The charge meter beside the lane.
    if (state.charging) {
      const height = 120 * state.plungerCharge;
      ctx.fillStyle = '#16224d';
      ctx.fillRect(712, 520, 10, 120);
      const gradient = ctx.createLinearGradient(0, 640, 0, 520);
      gradient.addColorStop(0, PALETTE.neonGreen);
      gradient.addColorStop(0.6, PALETTE.neonYellow);
      gradient.addColorStop(1, PALETTE.danger);
      ctx.fillStyle = gradient;
      ctx.fillRect(712, 640 - height, 10, height);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('POWER', 717, 510);
    } else {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `700 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('HOLD SPACE', 680, 690);
    }
  }

  function drawPanel(state, highScores) {
    const x = 736;
    const width = 520;
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, 20, width, 680, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(x, 20, width, 680, 12);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('SCORE', x + 24, 56);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText(String(state.score).padStart(7, '0'), x + 24, 104);

    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('MULTIPLIER', x + 24, 140);
    ctx.fillStyle = state.multiplier > 1 ? PALETTE.neonGreen : PALETTE.text;
    ctx.font = `800 28px ${FONT}`;
    ctx.fillText(`x${state.multiplier}`, x + 24, 172);

    // Balls left, as little chrome balls.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('BALLS', x + 300, 140);
    for (let index = 0; index < RULES.ballsPerGame; index += 1) {
      const bx = x + 316 + index * 30;
      const by = 162;
      ctx.fillStyle = index < state.ballsLeft ? PALETTE.ball : '#2a3040';
      ctx.beginPath();
      ctx.arc(bx, by, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    if (state.extraBallsHeld > 0) {
      ctx.fillStyle = PALETTE.neonYellow;
      ctx.font = `700 13px ${FONT}`;
      ctx.fillText(`+${state.extraBallsHeld} EXTRA`, x + 410, 166);
    }

    const best = highScores.length > 0 ? highScores[0].score : 0;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('HIGH SCORE', x + 24, 208);
    ctx.fillStyle = PALETTE.neonYellow;
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText(String(best).padStart(7, '0'), x + 24, 236);

    // LAGOS and NEON letter lights.
    drawLetterRow(state, x + 24, 276, 'LAGOS', LAGOS_LETTERS, state.lagosLit, PALETTE.neonGreen);
    drawLetterRow(state, x + 24, 336, 'NEON', NEON_LETTERS, state.neonLit, PALETTE.neonOrange);

    // Ramp meter: five ramps earn an extra ball.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('RAMPS TO EXTRA BALL', x + 24, 396);
    for (let index = 0; index < RULES.rampsForExtraBall; index += 1) {
      ctx.fillStyle = index < state.rampsThisGame ? PALETTE.neonPink : '#2a3040';
      ctx.beginPath();
      ctx.arc(x + 40 + index * 28, 416, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText(`${state.rampsThisGame} / ${RULES.rampsForExtraBall}`, x + 200, 420);

    if (state.ballSaveSecondsLeft > 0) {
      ctx.fillStyle = PALETTE.neonCyan;
      ctx.font = `800 16px ${FONT}`;
      ctx.fillText(`BALL SAVE ${Math.ceil(state.ballSaveSecondsLeft)}s`, x + 24, 456);
    }
    if (state.rushSecondsLeft > 0) {
      ctx.fillStyle = PALETTE.neonPink;
      ctx.font = `800 16px ${FONT}`;
      ctx.fillText(`NEON RUSH ${Math.ceil(state.rushSecondsLeft)}s — BUMPERS 500`, x + 24, 482);
    }
    if (state.multiball) {
      ctx.fillStyle = PALETTE.neonYellow;
      ctx.font = `800 16px ${FONT}`;
      ctx.fillText('MULTIBALL — RAMPS 1000!', x + 24, 508);
    }

    // The message banner.
    if (state.message) {
      ctx.fillStyle = PALETTE.neonYellow;
      ctx.font = `800 20px ${FONT}`;
      ctx.fillText(state.message, x + 24, 548);
    }

    // High-score table.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('TOP SCORES', x + 24, 592);
    ctx.font = `700 15px ${FONT}`;
    highScores.slice(0, RULES.highScoreCount).forEach((entry, index) => {
      ctx.fillStyle = index === 0 ? PALETTE.neonYellow : PALETTE.text;
      ctx.fillText(`${index + 1}.`, x + 24, 618 + index * 22);
      ctx.fillText(String(entry.score).padStart(7, '0'), x + 60, 618 + index * 22);
    });
    if (highScores.length === 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('No scores yet — set the first one!', x + 24, 618);
    }
  }

  function drawLetterRow(state, x, y, label, letters, lit, colour) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText(label, x, y);
    letters.forEach((letter, index) => {
      const bx = x + 90 + index * 34;
      ctx.save();
      if (lit[index]) {
        ctx.shadowColor = colour;
        ctx.shadowBlur = 12;
      }
      ctx.fillStyle = lit[index] ? colour : '#16224d';
      ctx.strokeStyle = lit[index] ? colour : PALETTE.tableEdge;
      ctx.lineWidth = 2;
      roundRect(bx, y - 18, 26, 26, 5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = lit[index] ? '#06210f' : PALETTE.text;
      ctx.font = `800 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(letter, bx + 13, y + 1);
      ctx.textAlign = 'left';
    });
    void state;
  }

  function drawControls() {
    const x = 760;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('Z / ←  left flipper      / / →  right flipper', x, 664);
    ctx.fillText('SPACE hold + release  launch      P  pause      M  mute', x, 686);
  }

  function drawOverlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(4, 6, 13, 0.6)';
    ctx.fillRect(40, 20, 680, 680);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 20;
    ctx.font = `800 52px ${FONT}`;
    ctx.fillText(title, 380, 300);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 19px ${FONT}`;
    lines.forEach((line, index) => {
      ctx.fillText(line, 380, 350 + index * 30);
    });
    ctx.textAlign = 'left';
  }

  function roundRect(x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + width, y, x + width, y + height, radius);
    ctx.arcTo(x + width, y + height, x, y + height, radius);
    ctx.arcTo(x, y + height, x, y, radius);
    ctx.arcTo(x, y, x + width, y, radius);
    ctx.closePath();
  }

  function draw(state, screen, highScores) {
    fitCanvas();
    ctx.setTransform(scale.x, 0, 0, scale.y, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // A sprinkle of stars over the night sky.
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let index = 0; index < 40; index += 1) {
      const sx = (index * 173) % 1280;
      const sy = (index * 97) % 300;
      ctx.fillRect(sx, sy, 2, 2);
    }
    drawTableFrame();
    drawSkyline(state);
    drawTitleArt();
    drawRamps();
    drawBumpers(state);
    drawTargets(state);
    drawSpinner(state);
    drawSlingshots(state);
    drawInlanes(state);
    drawDrain();
    drawFlipper(state.leftFlipper);
    drawFlipper(state.rightFlipper);
    for (const ball of state.balls) drawBall(ball);
    if (state.plungerBall) drawBall(state.plungerBall);
    drawPlunger(state);
    drawPanel(state, highScores);
    drawControls();

    if (screen === SCREEN_TITLE) {
      drawOverlay('LAGOS NEON NIGHTS', [
        'A neon pinball table under the Lagos lights.',
        'Light LAGOS for x5 and NEON RUSH. Light NEON for multiball.',
        'Ride the ramps — five ramps earn an extra ball.',
        '',
        'Press SPACE or click to start',
      ], PALETTE.neonPink);
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay('PAUSED', ['Press P or SPACE to keep playing.'], PALETTE.neonCyan);
    } else if (screen === SCREEN_OVER) {
      const best = highScores.length > 0 ? highScores[0] : null;
      const lines = [
        `Final score: ${state.score.toLocaleString('en-US')}`,
        best && best.score === state.score && state.score > 0 ? 'A new high score!' : `Best: ${(best ? best.score : 0).toLocaleString('en-US')}`,
        '',
        'Press SPACE or click to play again',
      ];
      drawOverlay('GAME OVER', lines, PALETTE.neonYellow);
    }
  }

  return { draw };
}
