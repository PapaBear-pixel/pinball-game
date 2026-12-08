// The table itself: every wall, guide, post and scoring feature, and the tests that say when
// the ball touches one. The table is data plus small helpers; world.js owns the rules that
// those touches trigger.

import { BUMPERS, FLIPPER, INLANES, LAGOS_TARGETS, NEON_TARGETS, RAMPS, SLINGSHOTS, SPINNER, TABLE } from './config.js';
import { angleInRange, closestPointOnSegment, collideCircleInside, collideCircleOutside, collideCircleWall, collideSegment } from './physics.js';

/** The table's fixed walls, as line segments the ball bounces off. */
export function tableWalls() {
  const { left, right, laneDividerX, laneDividerTopY, laneDividerBottomY, laneFloorY } = TABLE;
  return [
    // Left wall, then the funnel that feeds the left flipper. The wall stops short of the
    // funnel, so the ball drops off its end onto the funnel instead of wedging in the corner
    // where the two meet. The funnel is the continuation of the flipper at rest (both 32
    // degrees), so the ball rolls from it onto the flipper.
    { x1: left, y1: 320, x2: left, y2: 470, restitution: 0.32 },
    { x1: left, y1: 506, x2: FLIPPER.leftPivotX, y2: FLIPPER.pivotY, restitution: 0.32 },
    // Right outer wall, then the plunger lane's floor.
    { x1: right, y1: 320, x2: right, y2: TABLE.laneFloorY, restitution: 0.32 },
    { x1: laneDividerX, y1: laneFloorY, x2: right, y2: laneFloorY, restitution: 0.32 },
    // The plunger lane's divider stops short of the funnel for the same reason.
    { x1: laneDividerX, y1: laneDividerTopY, x2: laneDividerX, y2: 500, restitution: 0.32 },
    { x1: laneDividerX, y1: 536, x2: FLIPPER.rightPivotX, y2: FLIPPER.pivotY, restitution: 0.32 },
    // The LAGOS target bank's back plate: the ball bounces off it, the targets score on the way in.
    { x1: 160, y1: LAGOS_TARGETS[0].y + LAGOS_TARGETS[0].height + 2, x2: 600, y2: LAGOS_TARGETS[0].y + LAGOS_TARGETS[0].height + 2, restitution: 0.4 },
    // The NEON targets' back plate, along the right wall.
    { x1: NEON_TARGETS[0].x + NEON_TARGETS[0].width + 2, y1: 360, x2: NEON_TARGETS[0].x + NEON_TARGETS[0].width + 2, y2: 560, restitution: 0.4 },
    // The slingshot kick faces: solid, so the ball bounces off them as well as being kicked.
    ...SLINGSHOTS.map((sling) => ({ x1: sling.x1, y1: sling.y1, x2: sling.x2, y2: sling.y2, restitution: 0.5 })),
  ];
}

/** Small round posts at the ramp mouths, so a ball cannot slip through a channel's corner. */
export function tablePosts() {
  const posts = [];
  for (const ramp of RAMPS) {
    const start = (ramp.startDegrees * Math.PI) / 180;
    const end = (ramp.endDegrees * Math.PI) / 180;
    posts.push({
      x: ramp.centreX + Math.cos(start) * ramp.outerRadius,
      y: ramp.centreY + Math.sin(start) * ramp.outerRadius,
      radius: 6,
    });
    posts.push({
      x: ramp.centreX + Math.cos(end) * ramp.outerRadius,
      y: ramp.centreY + Math.sin(end) * ramp.outerRadius,
      radius: 6,
    });
  }
  return posts;
}

/** Keep the ball inside the big arc that caps the table. A lively bounce keeps the ball
 * travelling around the orbit instead of dropping off the arc. */
export function collideTopArc(ball) {
  if (ball.y > TABLE.arcCentreY) return false;
  return collideCircleInside(ball, TABLE.arcCentreX, TABLE.arcCentreY, TABLE.arcRadius, 0.6);
}

/**
 * Keep the ball inside a ramp's curved channel: the outer arc wall holds it in, the inner arc
 * wall holds it out. Returns the ramp when the ball is inside its channel, else null.
 */
export function collideRamp(ball, ramp) {
  const inRange = angleInRange(ball.x, ball.y, ramp.centreX, ramp.centreY, ramp.startDegrees, ramp.endDegrees);
  if (!inRange) return null;
  const distance = Math.hypot(ball.x - ramp.centreX, ball.y - ramp.centreY);
  if (distance > ramp.outerRadius - ball.radius || distance < ramp.innerRadius + ball.radius) {
    // The outer arc is a solid wall from both sides; the inner arc is a solid disc.
    collideCircleWall(ball, ramp.centreX, ramp.centreY, ramp.outerRadius, 0.25);
    collideCircleOutside(ball, ramp.centreX, ramp.centreY, ramp.innerRadius, 0.25);
  }
  if (distance > ramp.innerRadius && distance < ramp.outerRadius) return ramp;
  return null;
}

/** Which side of a ramp channel the ball is on: 'left' or 'right' of its centre. A ball that
 * enters at one mouth and comes out the other crosses the centre, which is the ramp shot. */
export function rampEnd(ball, ramp) {
  return ball.x < ramp.centreX ? 'left' : 'right';
}

/** The bumper the ball is touching, if any. */
export function touchingBumper(ball) {
  for (const bumper of BUMPERS) {
    if (Math.hypot(ball.x - bumper.x, ball.y - bumper.y) < ball.radius + bumper.radius) return bumper;
  }
  return null;
}

/** Kick the ball away from a bumper's centre, the way a real pop bumper fires. */
export function kickBumper(ball, bumper, speed) {
  const dx = ball.x - bumper.x;
  const dy = ball.y - bumper.y;
  const distance = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / distance) * speed;
  ball.vy = (dy / distance) * speed;
  ball.x = bumper.x + (dx / distance) * (bumper.radius + ball.radius + 1);
  ball.y = bumper.y + (dy / distance) * (bumper.radius + ball.radius + 1);
}

/** The LAGOS target the ball overlaps, if any. */
export function touchingLagosTarget(ball) {
  for (const target of LAGOS_TARGETS) {
    const closestX = Math.max(target.x, Math.min(ball.x, target.x + target.width));
    const closestY = Math.max(target.y, Math.min(ball.y, target.y + target.height));
    if (Math.hypot(ball.x - closestX, ball.y - closestY) < ball.radius) return target;
  }
  return null;
}

/** The NEON target the ball overlaps, if any. */
export function touchingNeonTarget(ball) {
  for (const target of NEON_TARGETS) {
    const closestX = Math.max(target.x, Math.min(ball.x, target.x + target.width));
    const closestY = Math.max(target.y, Math.min(ball.y, target.y + target.height));
    if (Math.hypot(ball.x - closestX, ball.y - closestY) < ball.radius) return target;
  }
  return null;
}

/** The inlane rollover the ball is passing over, if any. */
export function touchingInlane(ball) {
  for (const lane of INLANES) {
    if (Math.hypot(ball.x - lane.x, ball.y - lane.y) < ball.radius + lane.radius) return lane;
  }
  return null;
}

/** Whether the ball is spinning through the spinner. */
export function touchingSpinner(ball) {
  return Math.hypot(ball.x - SPINNER.x, ball.y - SPINNER.y) < ball.radius + SPINNER.length / 2;
}

/** The slingshot face the ball is touching, if any. */
export function touchingSlingshot(ball) {
  for (const sling of SLINGSHOTS) {
    const { distance } = closestPointOnSegment(ball.x, ball.y, sling.x1, sling.y1, sling.x2, sling.y2);
    if (distance < ball.radius + 4) return sling;
  }
  return null;
}
