// What ui/NeuralOrb draws: a turning ball of linked dots, with sparks running
// along the links (design/TalkToMe.dc.html).

import { colors, orbTones, type OrbMode } from "../lib/theme";

// Every amount "in a tick" is for a sixtieth of a second, as in the drawing.
interface Motion {
  // Radians turned in a tick.
  turn: number;
  // How far it swells and shrinks, as a part of its size.
  breath: number;
  // The chance of a new spark in a tick, and the most there are at once.
  rate: number;
  most: number;
  // The part of a link a spark runs in a tick.
  speed: number;
  // Its dots barely light when a spark reaches them.
  greyed?: boolean;
}

const MOTION: Record<OrbMode, Motion> = {
  idle: { turn: 0.005, breath: 0, rate: 0.09, most: 24, speed: 0.024 },
  agent: { turn: 0.007, breath: 0.08, rate: 0.22, most: 40, speed: 0.032 },
  user: { turn: 0.004, breath: 0.05, rate: 0.14, most: 26, speed: 0.022 },
  recording: { turn: 0.006, breath: 0.07, rate: 0.2, most: 32, speed: 0.028 },
  thinking: { turn: 0.011, breath: 0, rate: 0.18, most: 26, speed: 0.032 },
  muted: {
    turn: 0.0012,
    breath: 0,
    rate: 0.02,
    most: 6,
    speed: 0.01,
    greyed: true,
  },
  sleeping: {
    turn: 0.0012,
    breath: 0,
    rate: 0,
    most: 0,
    speed: 0.01,
    greyed: true,
  },
  offline: { turn: 0.003, breath: 0, rate: 0.08, most: 12, speed: 0.016 },
};

// The ball: its radius as a part of the size, its dots for each pixel of the
// size, how far in or out a dot may sit, and the links each makes.
const RADIUS = 0.36;
const DOTS = 0.65;
const ROUGHNESS = 0.12;
const NEAREST = 3;
// Seen from a little above, the near side larger.
const TILT = 0.35;
const PERSPECTIVE = 0.35;

// The wash over the last picture leaves this part of it each tick while sparks
// run, so that they leave a trail. What is painted stays on through later
// washes, and so looks heavier than it was painted (see `strong`).
const TRAIL = 0.6;
// The light behind the ball: how far it reaches, in radii, how strong it is,
// and how it rises and falls.
const GLOW_REACH = 1.45;
const GLOW = 0.14;
const GLOW_BEAT = 0.1;
const BEAT = 0.06;
// How fast a breath goes.
const BREATH = 0.12;

// A link is fainter at the back.
const LINK_WIDTH = 0.85;
const LINK_FAINT = 0.07;
const LINK_NEAR = 0.08;
// A spark: its width, how solid its head is, its tail as a part of a link, how much its speed varies,
// and how many links it runs before it ends.
const SPARK_WIDTH = 1.6;
const SPARK_SOLID = 0.9;
const TAIL = 0.3;
const SPREAD = 0.4;
const HOPS = 5;
// A dot a spark reaches lights up and grows, then fades each tick.
const LIT = 1;
const LIT_GREYED = 0.3;
const FADE = 0.92;
const SWOLLEN = 1.4;
// A dot's colour: hue past the mode's and lightness, each less when lit, and
// how solid it is from the back to the front.
const DOT_HUE = 35;
const DOT_HUE_LIT = 30;
const DOT_LIGHTNESS = 64;
const DOT_LIGHTNESS_LIT = 8;
const DOT_SOLID = 0.3;
const DOT_SOLID_NEAR = 0.25;

interface Dot {
  x: number;
  y: number;
  z: number;
  size: number;
  glow: number;
  links: Dot[];
  // Where it stands on the canvas, in this frame.
  at: { x: number; y: number; z: number; scale: number };
}

interface Spark {
  from: Dot;
  to: Dot;
  done: number;
  speed: number;
  hue: number;
  hops: number;
}

// Spread evenly over a ball, each a little in or out, and linked to the nearest.
function ball(count: number): Dot[] {
  const step = Math.PI * (3 - Math.sqrt(5));
  const dots = Array.from({ length: count }, (_, i): Dot => {
    const y = 1 - (i / (count - 1)) * 2;
    const ring = Math.sqrt(1 - y * y);
    const out = 1 + (Math.random() - 0.5) * ROUGHNESS;
    return {
      x: Math.cos(step * i) * ring * out,
      y: y * out,
      z: Math.sin(step * i) * ring * out,
      size: 0.9 + Math.random() * 0.85,
      glow: 0,
      links: [],
      at: { x: 0, y: 0, z: 0, scale: 1 },
    };
  });
  const apart = (a: Dot, b: Dot) =>
    (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
  for (const dot of dots) {
    const nearest = dots
      .filter((other) => other !== dot)
      .sort((a, b) => apart(dot, a) - apart(dot, b));
    for (const other of nearest.slice(0, NEAREST))
      if (!dot.links.includes(other)) {
        dot.links.push(other);
        other.links.push(dot);
      }
  }
  return dots;
}

const any = <T>(of: T[]) => of[Math.floor(Math.random() * of.length)];

// The orb of `size` CSS pixels on this canvas. What it answers draws the next
// frame, `ticks` after the last; with none, a still picture on a clean canvas.
export function orbOn(ctx: CanvasRenderingContext2D, size: number) {
  const radius = size * RADIUS;
  const centre = size / 2;
  const dots = ball(Math.round(size * DOTS));
  let sparks: Spark[] = [];
  let angle = 0;
  let time = 0;
  // What the wash of this frame leaves of the last picture.
  let left = 0;

  // The drawing paints every tick; a frame stands for several, and paints so
  // much stronger that what stands still looks as heavy as there.
  const strong = (alpha: number) =>
    left
      ? (alpha * (1 - left)) / (1 - TRAIL + TRAIL * alpha - alpha * left)
      : alpha;

  function spark(from: Dot, hops: number, mode: OrbMode) {
    const to = any(from.links);
    if (!to) return;
    const [hue, spread] = orbTones[mode].hue;
    sparks.push({
      from,
      to,
      done: 0,
      speed: MOTION[mode].speed * (1 + (Math.random() - 0.5) * SPREAD),
      hue: hue + Math.random() * spread,
      hops,
    });
  }

  function place(mode: OrbMode, ticks: number) {
    const { turn, breath } = MOTION[mode];
    angle += turn * ticks;
    const swell = 1 + breath * Math.sin(time * BREATH);
    for (const dot of dots) {
      const x = dot.x * Math.cos(angle) + dot.z * Math.sin(angle);
      const back = -dot.x * Math.sin(angle) + dot.z * Math.cos(angle);
      const y = dot.y * Math.cos(TILT) - back * Math.sin(TILT);
      const z = dot.y * Math.sin(TILT) + back * Math.cos(TILT);
      const scale = 1 / (1 - z * PERSPECTIVE);
      dot.at = {
        x: centre + x * radius * swell * scale,
        y: centre + y * radius * swell * scale,
        z,
        scale,
      };
    }
  }

  function wash(mode: OrbMode, ticks: number) {
    left = ticks > 0 && MOTION[mode].rate > 0 ? TRAIL ** ticks : 0;
    ctx.globalAlpha = 1 - left;
    ctx.fillStyle = colors.card;
    ctx.fillRect(0, 0, size, size);
    ctx.globalAlpha = 1;
    const { glow } = orbTones[mode];
    const beat = 0.5 + 0.5 * Math.sin(time * BEAT);
    const light = ctx.createRadialGradient(
      centre,
      centre,
      0,
      centre,
      centre,
      radius * GLOW_REACH,
    );
    light.addColorStop(
      0,
      `rgba(${glow},${String(strong(GLOW + beat * GLOW_BEAT))})`,
    );
    // To clear white, as in the drawing.
    light.addColorStop(1, `${colors.card}00`);
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, size, size);
  }

  function links(mode: OrbMode) {
    ctx.lineWidth = LINK_WIDTH;
    for (const [i, dot] of dots.entries())
      for (const other of dot.links) {
        // Each link once.
        if (dots.indexOf(other) < i) continue;
        const near = (dot.at.z + other.at.z) / 2;
        ctx.strokeStyle = `rgba(${orbTones[mode].edge},${String(strong(LINK_FAINT + LINK_NEAR * (near + 1)))})`;
        ctx.beginPath();
        ctx.moveTo(dot.at.x, dot.at.y);
        ctx.lineTo(other.at.x, other.at.y);
        ctx.stroke();
      }
  }

  function run(mode: OrbMode, ticks: number) {
    const { sat } = orbTones[mode];
    const running = sparks;
    sparks = [];
    ctx.lineWidth = SPARK_WIDTH;
    for (const one of running) {
      one.done += one.speed * ticks;
      const { from, to } = one;
      const point = (part: number) =>
        [
          from.at.x + (to.at.x - from.at.x) * part,
          from.at.y + (to.at.y - from.at.y) * part,
        ] as const;
      const head = point(Math.min(1, one.done));
      const tail = point(Math.max(0, one.done - TAIL));
      const trail = ctx.createLinearGradient(...tail, ...head);
      const colour = `${String(one.hue)},${String(sat)}%`;
      trail.addColorStop(0, `hsla(${colour},60%,0)`);
      trail.addColorStop(
        1,
        `hsla(${colour},56%,${String(strong(SPARK_SOLID))})`,
      );
      ctx.strokeStyle = trail;
      ctx.beginPath();
      ctx.moveTo(...tail);
      ctx.lineTo(...head);
      ctx.stroke();
      if (one.done < 1) sparks.push(one);
      else {
        // The dot it reaches lights up.
        to.glow = MOTION[mode].greyed ? LIT_GREYED : LIT;
        if (one.hops > 0) spark(to, one.hops - 1, mode);
      }
    }
  }

  function points(mode: OrbMode, ticks: number) {
    const { hue, sat } = orbTones[mode];
    for (const dot of dots) {
      dot.glow *= FADE ** ticks;
      const solid = DOT_SOLID + DOT_SOLID_NEAR * (dot.at.z + 1) + dot.glow;
      const colour = hue[0] + DOT_HUE - dot.glow * DOT_HUE_LIT;
      const light = DOT_LIGHTNESS - dot.glow * DOT_LIGHTNESS_LIT;
      ctx.fillStyle = `hsla(${String(colour)},${String(sat)}%,${String(light)}%,${String(strong(Math.min(1, solid)))})`;
      ctx.beginPath();
      ctx.arc(
        dot.at.x,
        dot.at.y,
        dot.size * dot.at.scale * (1 + dot.glow * SWOLLEN),
        0,
        2 * Math.PI,
      );
      ctx.fill();
    }
  }

  return function draw(mode: OrbMode, ticks = 0) {
    if (!ticks) {
      // Nothing of a mode that moved is left in a still picture.
      sparks = [];
      for (const dot of dots) dot.glow = 0;
    }
    time += ticks;
    place(mode, ticks);
    wash(mode, ticks);
    links(mode);
    run(mode, ticks);
    points(mode, ticks);
    const { rate, most } = MOTION[mode];
    if (Math.random() < rate * ticks && sparks.length < most) {
      const from = any(dots);
      if (from) spark(from, HOPS, mode);
    }
  };
}
