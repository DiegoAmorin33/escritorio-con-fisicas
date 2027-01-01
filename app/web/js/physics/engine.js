/**
 * Physics engine: the Matter.js world where every body lives.
 */

export const {
  Engine,
  Events,
  Bodies,
  Body,
  Bounds,
  Composite,
  Constraint,
  Sleeping,
  Vector,
  Vertices
} = Matter;

// Matter.js physics engine.
export const engine = Engine.create({
  enableSleeping: true,
  positionIterations: 8,
  velocityIterations: 8,
  constraintIterations: 4
});

export const world = engine.world;
