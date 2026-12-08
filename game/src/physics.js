// The ball's physics: gravity, wall bounces and flipper hits, in small fixed substeps so a
// fast ball never tunnels through a wall. Every collision is a circle against a shape — a line
// segment, a circle, or an arc (a circle cut to an angle range) — and each one pushes the ball
// out and reflects the part of its velocity that was heading into the surface.

import { BALL } from './config.js';

/** A ball: position, velocity and the radius it collides with. */
export function createBall(x, y) {
  return { x, y, vx: 0, vy: 0, radius: BALL.radius, onRamp: null, rampSide: null, stillSeconds: 0 };
}

/** Keep a speed under the cap, so a wild bounce never sends the ball off the table. */
export function clampSpeed(ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
}

/**
 * One gravity step: pull the ball down and move it. Restitution is applied by the collision
 * helpers, never here, so a ball resting on a surface does not jitter.
 */
export function integrateBall(ball, dt) {
  ball.vy += BALL.gravity * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  clampSpeed(ball);
}

/** The closest point on the segment (x1,y1)-(x2,y2) to (x,y), and how far away it is. */
export function closestPointOnSegment(x, y, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy;
  let t = lengthSquared === 0 ? 0 : ((x - x1) * dx + (y - y1) * dy) / lengthSquared;
  t = Math.max(0, Math.min(1, t));
  const px = x1 + dx * t;
  const py = y1 + dy * t;
  return { x: px, y: py, distance: Math.hypot(x - px, y - py), t };
}

/**
 * Bounce the ball off a line segment, if it touches it. Returns true when a bounce happened.
 * `restitution` is how much of the incoming speed survives the bounce.
 */
export function collideSegment(ball, x1, y1, x2, y2, restitution) {
  const closest = closestPointOnSegment(ball.x, ball.y, x1, y1, x2, y2);
  const overlap = ball.radius - closest.distance;
  if (overlap <= 0) return false;
  let nx = ball.x - closest.x;
  let ny = ball.y - closest.y;
  const length = Math.hypot(nx, ny);
  if (length === 0) {
    // Dead centre on the segment: push straight up, away from the table floor.
    nx = 0;
    ny = -1;
  } else {
    nx /= length;
    ny /= length;
  }
  ball.x += nx * overlap;
  ball.y += ny * overlap;
  const intoSurface = ball.vx * nx + ball.vy * ny;
  if (intoSurface < 0) {
    ball.vx -= (1 + restitution) * intoSurface * nx;
    ball.vy -= (1 + restitution) * intoSurface * ny;
    return true;
  }
  return false;
}

/**
 * Bounce the ball off the outside of a circle (a bumper, a post, a ramp's inner arc wall).
 * Returns true when a bounce happened.
 */
export function collideCircleOutside(ball, cx, cy, radius, restitution) {
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const distance = Math.hypot(dx, dy);
  const overlap = ball.radius + radius - distance;
  if (overlap <= 0 || distance === 0) return false;
  const nx = dx / distance;
  const ny = dy / distance;
  ball.x += nx * overlap;
  ball.y += ny * overlap;
  const intoSurface = ball.vx * nx + ball.vy * ny;
  if (intoSurface < 0) {
    ball.vx -= (1 + restitution) * intoSurface * nx;
    ball.vy -= (1 + restitution) * intoSurface * ny;
    return true;
  }
  return false;
}

/**
 * Keep the ball inside a circle (the table's top arc, a ramp's outer arc wall): when the ball
 * strays past the rim, push it back in and reflect the outward part of its velocity.
 */
export function collideCircleInside(ball, cx, cy, radius, restitution) {
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const distance = Math.hypot(dx, dy);
  const overlap = distance + ball.radius - radius;
  if (overlap <= 0 || distance === 0) return false;
  const nx = dx / distance;
  const ny = dy / distance;
  ball.x -= nx * overlap;
  ball.y -= ny * overlap;
  const outward = ball.vx * nx + ball.vy * ny;
  if (outward > 0) {
    ball.vx -= (1 + restitution) * outward * nx;
    ball.vy -= (1 + restitution) * outward * ny;
    return true;
  }
  return false;
}

/**
 * Bounce the ball off a circular wall (a ramp's arc): a ball whose centre is inside the circle
 * is kept inside it, a ball whose centre is outside is kept outside it. The wall is solid from
 * both sides, so a ball approaching from outside bounces off instead of being pulled in.
 */
export function collideCircleWall(ball, cx, cy, radius, restitution) {
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const distance = Math.hypot(dx, dy);
  if (distance === 0) return false;
  const nx = dx / distance;
  const ny = dy / distance;
  if (distance < radius) return collideCircleInside(ball, cx, cy, radius, restitution);
  return collideCircleOutside(ball, cx, cy, radius, restitution);
}

/**
 * Whether the point (x,y) sits inside the arc's angle range. Angles are screen angles: 0 is
 * east, 90 is south, 180 west, 270 north, measured with y pointing down.
 */
export function angleInRange(x, y, cx, cy, startDegrees, endDegrees) {
  let angle = (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
  if (angle < 0) angle += 360;
  if (startDegrees <= endDegrees) return angle >= startDegrees && angle <= endDegrees;
  return angle >= startDegrees || angle <= endDegrees;
}

/**
 * A flipper: a capsule that swings around a pivot. `angle` is its current angle in radians
 * (0 is east, positive angles point down, since y points down); `targetAngle` is where it is
 * swinging to, and `angularVelocity` is how fast it is swinging this step.
 */
export function createFlipper(pivotX, pivotY, length, radius, restAngle, activeAngle) {
  return {
    pivotX,
    pivotY,
    length,
    radius,
    angle: restAngle,
    restAngle,
    activeAngle,
    angularVelocity: 0,
    active: false,
  };
}

/** Swing the flipper toward its target angle, no faster than `speed` radians a second. */
export function swingFlipper(flipper, dt, speed) {
  const target = flipper.active ? flipper.activeAngle : flipper.restAngle;
  const previous = flipper.angle;
  if (flipper.angle < target) flipper.angle = Math.min(target, flipper.angle + speed * dt);
  else if (flipper.angle > target) flipper.angle = Math.max(target, flipper.angle - speed * dt);
  flipper.angularVelocity = (flipper.angle - previous) / dt;
}

/** The flipper's tip, where the ball gets its hardest hit. */
export function flipperTip(flipper) {
  return {
    x: flipper.pivotX + Math.cos(flipper.angle) * flipper.length,
    y: flipper.pivotY + Math.sin(flipper.angle) * flipper.length,
  };
}

/**
 * Bounce the ball off a flipper. The contact point carries the flipper's swing, so a ball the
 * flipper catches while it snaps up leaves with the flipper's speed on top of its own.
 */
export function collideFlipper(ball, flipper, restitution) {
  const tip = flipperTip(flipper);
  const closest = closestPointOnSegment(ball.x, ball.y, flipper.pivotX, flipper.pivotY, tip.x, tip.y);
  const touch = ball.radius + flipper.radius - closest.distance;
  if (touch <= 0) return false;
  let nx = ball.x - closest.x;
  let ny = ball.y - closest.y;
  const length = Math.hypot(nx, ny);
  if (length === 0) {
    nx = 0;
    ny = -1;
  } else {
    nx /= length;
    ny /= length;
  }
  ball.x += nx * touch;
  ball.y += ny * touch;
  // How fast the flipper's surface is moving at the contact point, from its swing.
  const rx = closest.x - flipper.pivotX;
  const ry = closest.y - flipper.pivotY;
  const surfaceVx = -flipper.angularVelocity * ry;
  const surfaceVy = flipper.angularVelocity * rx;
  const relativeVx = ball.vx - surfaceVx;
  const relativeVy = ball.vy - surfaceVy;
  const intoSurface = relativeVx * nx + relativeVy * ny;
  if (intoSurface < 0) {
    ball.vx -= (1 + restitution) * intoSurface * nx;
    ball.vy -= (1 + restitution) * intoSurface * ny;
    return true;
  }
  return false;
}
