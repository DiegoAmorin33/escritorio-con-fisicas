/**
 * Geometry of the shapes: joins, cuts, cleans and measures polygons.
 */
import { state } from '../core/state.js';
import { MAX_DEPTH, SOLID_BIT, WALL_BIT, depthBit } from '../core/constants.js';
import { pointInPolygon } from '../physics/supports.js';
import { Body, Bounds, Vertices } from '../physics/engine.js';
import { creating } from './editor.js';
import { isInHand } from '../tierlist/board.js';

/**
 * Is it a shape? A shape is one more item on the desktop (kind 'form'). Each of its pieces (bits)
 * has its own color, fill and depth. Its points are stored relative to `item.size`, with the center
 * of the drawing at 0,0.
 */
export function isForm(item) {
  return item?.kind === 'form';
}

/** Every shape on the desktop. */
export function allForms() {
  return state.items.filter(isForm);
}

/** Creates a point {x, y}. */
export function point(x, y) {
  return { x, y };
}

/** Rotates a point around the origin. */
export function rotatePoint(position, angle) {
  return point(
    position.x * Math.cos(angle) - position.y * Math.sin(angle),
    position.x * Math.sin(angle) + position.y * Math.cos(angle)
  );
}

/** Removes the last point of an outline if it repeats the first one. */
function openRing(ring) {
  return ring.length > 1 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1]
    ? ring.slice(0, -1)
    : ring;
}

/** Signed area of a polygon (shoelace formula). The sign tells which way it turns. */
export function ringArea(ring) {
  return (
    ring.reduce((sum, current, index) => {
      const next = ring[(index + 1) % ring.length];
      return sum + current[0] * next[1] - next[0] * current[1];
    }, 0) / 2
  );
}

/** Area of some polygons, minus their holes. */
export function totalArea(polys) {
  return polys.reduce(
    (sum, rings) =>
      sum +
      rings.reduce(
        (ringSum, ring, index) => ringSum + (index ? -1 : 1) * Math.abs(ringArea(ring)),
        0
      ),
    0
  );
}

/** Rounds the coordinates to save less text and avoid calculation errors. */
function roundPolygons(polys, precision = 100) {
  return polys.map(rings =>
    rings.map(ring =>
      openRing(ring).map(vertex => [
        Math.round(vertex[0] * precision) / precision,
        Math.round(vertex[1] * precision) / precision
      ])
    )
  );
}

/** Removes repeated points, points on a straight line and tiny leftovers. */
function cleanPolygons(polys) {
  return roundPolygons(polys)
    .map(rings =>
      rings
        .map(ring => {
          const kept = ring.filter((vertex, index) => {
            const previous = ring[(index + ring.length - 1) % ring.length];
            return Math.hypot(vertex[0] - previous[0], vertex[1] - previous[1]) > 0.4;
          });
          return kept.filter((vertex, index) => {
            const before = kept[(index + kept.length - 1) % kept.length];
            const after = kept[(index + 1) % kept.length];
            const length = Math.hypot(after[0] - before[0], after[1] - before[1]);
            return (
              Math.abs(
                (after[0] - before[0]) * (vertex[1] - before[1]) -
                  (after[1] - before[1]) * (vertex[0] - before[0])
              ) /
                (length || 1) >
                0.12 ||
              (vertex[0] - before[0]) * (after[0] - vertex[0]) +
                (vertex[1] - before[1]) * (after[1] - vertex[1]) <
                0
            );
          });
        })
        .filter((ring, index) => ring.length > 2 && Math.abs(ringArea(ring)) > (index ? 30 : 60))
    )
    .filter(rings => rings.length && Math.abs(ringArea(rings[0])) > 60);
}

/** Joins, subtracts or intersects polygons. Returns null if the library cannot do it. */
export function polygonOperation(operation, first, ...others) {
  try {
    return cleanPolygons(Formas[operation](first, ...others));
  } catch (error) {
    console.warn('formas', operation, error.message);
    return null;
  }
}

/**
 * Splits any outline into triangles and then joins the ones that stay convex, because Matter.js
 * only understands convex pieces.
 */
function splitIntoConvex(rings) {
  const points = [];
  const holes = [];
  rings.forEach((ring, ringIndex) => {
    if (ringIndex) {
      holes.push(points.length);
    }
    points.push(...ring);
  });
  const triangles = Formas.earcut(points.flat(), holes);
  const pieces = [];
  for (let start = 0; start < triangles.length; start += 3) {
    const piece = [triangles[start], triangles[start + 1], triangles[start + 2]];
    if (ringArea(piece.map(index => points[index])) < 0) {
      piece.reverse();
    }
    pieces.push(piece);
  }
  const turnAt = (from, to, next) =>
    (points[to][0] - points[from][0]) * (points[next][1] - points[to][1]) -
    (points[to][1] - points[from][1]) * (points[next][0] - points[to][0]);
  for (let again = true; again;) {
    again = false;
    join: for (let pieceIndex = 0; pieceIndex < pieces.length; pieceIndex++) {
      for (let otherIndex = pieceIndex + 1; otherIndex < pieces.length; otherIndex++) {
        const first = pieces[pieceIndex];
        const second = pieces[otherIndex];
        for (let index = 0; index < first.length; index++) {
          const from = first[index];
          const to = first[(index + 1) % first.length];
          const match = second.indexOf(to);
          if (match < 0 || second[(match + 1) % second.length] !== from) {
            continue;
          }
          // `firstTurn` goes from `to` to `from`, and `secondTurn` from `from` to `to`
          const firstTurn = [...first.slice(index + 1), ...first.slice(0, index + 1)];
          const secondTurn = [...second.slice(match + 1), ...second.slice(0, match + 1)];
          const merged = [...firstTurn, ...secondTurn.slice(1, -1)];
          const count = merged.length;
          if (
            merged.every(
              (pointIndex, corner) =>
                turnAt(
                  merged[(corner + count - 1) % count],
                  pointIndex,
                  merged[(corner + 1) % count]
                ) >= -1e-6
            )
          ) {
            pieces[pieceIndex] = merged;
            pieces.splice(otherIndex, 1);
            again = true;
            break join;
          }
        }
      }
    }
  }
  return pieces
    .filter(piece => Math.abs(ringArea(piece.map(index => points[index]))) > 4)
    .map(piece => piece.map(index => point(...points[index])));
}

/** Only the border of a hollow shape, with the given thickness towards the inside. */
export function hollowWalls(rings, thickness) {
  const walls = [];
  rings.forEach((original, ringIndex) => {
    const ring =
      Math.sign(ringArea(original)) === (ringIndex ? -1 : 1) ? original : [...original].reverse();
    const count = ring.length;
    const normals = ring.map((vertex, index) => {
      const next = ring[(index + 1) % count];
      const length = Math.hypot(next[0] - vertex[0], next[1] - vertex[1]) || 1;
      return [-(next[1] - vertex[1]) / length, (next[0] - vertex[0]) / length];
    });
    const inner = ring.map((vertex, index) => {
      const before = normals[(index + count - 1) % count];
      const after = normals[index];
      const alignment = 1 + before[0] * after[0] + before[1] * after[1];
      const offset = thickness / Math.max(0.28, alignment);
      return [
        vertex[0] + (before[0] + after[0]) * offset,
        vertex[1] + (before[1] + after[1]) * offset
      ];
    });
    ring.forEach((vertex, index) => {
      const nextIndex = (index + 1) % count;
      walls.push(
        [vertex, ring[nextIndex], inner[nextIndex], inner[index]].map(corner => point(...corner))
      );
    });
  });
  return walls;
}

/** The polygons of a piece at their real size. */
export function bitPolygons(item, bit) {
  return bit.polys.map(rings =>
    rings.map(ring => ring.map(vertex => [vertex[0] * item.size, vertex[1] * item.size]))
  );
}

/** Convex parts of a piece, ready for the physics engine. */
export function bitPieces(item, bit) {
  return bitPolygons(item, bit).flatMap(rings =>
    bit.hollow ? hollowWalls(rings, bit.w || 10) : splitIntoConvex(rings)
  );
}

/** Joins the convex parts of a shape into a single physical body. */
export function makeFormBody(item, x, y, angle, options) {
  const parts = item.bits.flatMap((bit, index) =>
    bitPieces(item, bit).map(piece => {
      const sorted = Vertices.clockwiseSort(piece.map(corner => ({ ...corner })));
      const part = Body.create({ position: Vertices.centre(sorted), vertices: sorted, ...options });
      part.fz = bitDepth(item, bit);
      part.bit = index;
      return part;
    })
  );
  const body = parts.length === 1 ? parts[0] : Body.create({ parts, ...options });
  item.off = { ...body.position };
  item.turn = 0;
  Body.setPosition(body, { x, y });
  Body.setAngle(body, angle);
  body.item = item;
  updateFormFilter(item, body);
  return body;
}

/** Depth of a piece, always between 1 and 10. */
export function bitDepth(item, bit) {
  return Math.max(1, Math.min(MAX_DEPTH, item.z + (bit.dz || 0)));
}

/** Decides what a shape collides with, depending on whether it is fixed, loose or held. */
export function updateFormFilter(item, body = item.body) {
  let all = 0;
  for (const bit of item.bits) {
    all |= depthBit(bitDepth(item, bit));
  }
  const fixed = item.pin || item.held || body.isStatic;
  Object.assign(body.collisionFilter, {
    group: 0,
    row: undefined,
    category: fixed ? SOLID_BIT : all,
    mask: fixed ? all : (isInHand(item) || item.ghost ? 0 : SOLID_BIT) | WALL_BIT | all
  });
}

/** The parts of a compound body, or the body itself if it is simple. */
export function bodyParts(body) {
  return body.parts.length > 1 ? body.parts.slice(1) : [body];
}

/** Do two bodies overlap? It compares their rectangles first, which is faster. */
export function bodiesOverlap(first, second) {
  return (
    Bounds.overlaps(first.bounds, second.bounds) &&
    bodyParts(first).some(part =>
      bodyParts(second).some(
        other =>
          Bounds.overlaps(part.bounds, other.bounds) &&
          (Matter.Collision.collides(part, other)?.depth || 0) > 0.6
      )
    )
  );
}

/** Center of a shape's drawing, which is not always its center of mass. */
export function formCenter(item) {
  const offset = rotatePoint(item.off, item.body.angle);
  const position = item.body.position;
  return point(position.x - offset.x, position.y - offset.y);
}

/** Converts a piece from its own coordinates to screen coordinates. */
export function bitToWorld(item, bit, center = formCenter(item), angle = item.body.angle) {
  return bitPolygons(item, bit).map(rings =>
    rings.map(ring =>
      ring.map(vertex => {
        const turned = rotatePoint(point(...vertex), angle);
        return [turned.x + center.x, turned.y + center.y];
      })
    )
  );
}

/** Every polygon of a shape, in screen coordinates. */
export function formToWorld(item) {
  return item.bits.flatMap(bit => bitToWorld(item, bit));
}

/** Rectangle around some polygons. */
export function polygonBounds(polys) {
  const allX = polys.flatMap(polygon => polygon[0].map(vertex => vertex[0]));
  const allY = polys.flatMap(polygon => polygon[0].map(vertex => vertex[1]));
  const x = Math.min(...allX);
  const y = Math.min(...allY);
  return { x, y, w: Math.max(...allX) - x, h: Math.max(...allY) - y };
}

/** Is the point inside? It takes holes into account. */
export function isInsidePolygons(polys, x, y) {
  return polys.some(rings =>
    rings.reduce(
      (isIn, ring) =>
        isIn !==
        pointInPolygon(
          ring.map(vertex => point(...vertex)),
          x,
          y
        ),
      false
    )
  );
}

/** The piece of a shape under a point; if there are several, the front one. */
export function bitAt(item, point) {
  const hits = bodyParts(item.body)
    .filter(part => Vertices.contains(part.vertices, point))
    .sort((first, second) => second.fz - first.fz);
  return hits.length ? item.bits[hits[0].bit ?? 0] : null;
}

/** Is the point over the shape or, if it is hollow, next to its border? */
export function isOverForm(item, point) {
  return (
    !!bitAt(item, point) ||
    (item.bits.some(bit => bit.hollow) &&
      bodyParts(item.body).some(part =>
        part.vertices.some(vertex => Math.hypot(vertex.x - point.x, vertex.y - point.y) < 8)
      ))
  );
}

/** Can it be grabbed? Fixed shapes are part of the background and only move in Create mode. */
export function canGrab(item) {
  return !isForm(item) || !item.pin || !!creating;
}
