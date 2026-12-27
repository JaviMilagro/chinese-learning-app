// What ui/NeuralOrb draws: a turning ball of linked dots, with sparks running
// along the links (design/TalkToMe.dc.html).

import { colors, orbTones, type OrbMode } from "../lib/theme";

interface Motion {
  // Radians turned in a frame.
  turn: number;
  // How far it swells and shrinks, as a part of its size.
  breath: number;
  // The chance of a new spark in a frame, and the most there are at once.
  rate: number;
  most: number;
  // The part of a link a spark runs in a frame.
  speed: number;
}

const MOTION: Record<OrbMode, Motion> = {
  idle: { turn: 0.005, breath: 0, rate: 0.09, most: 24, speed: 0.024 },
  agent: { turn: 0.007, breath: 0.08, rate: 0.22, most: 40, speed: 0.032 },
  user: { turn: 0.004, breath: 0.05, rate: 0.14, most: 26, speed: 0.022 },
  recording: { turn: 0.006, breath: 0.07, rate: 0.2, most: 32, speed: 0.028 },
  thinking: { turn: 0.011, breath: 0, rate: 0.18, most: 26, speed: 0.032 },
  muted: { turn: 0.0012, breath: 0, rate: 0.02, most: 6, speed: 0.01 },
  sleeping: { turn: 0.0012, breath: 0, rate: 0, most: 0, speed: 0.01 },
  offline: { turn: 0.003, breath: 0, rate: 0.08, most: 12, speed: 0.016 },
};

const TILT = 0.35;
// How many links a spark runs before it ends.
const HOPS = 5;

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
    const out = 0.94 + Math.random() * 0.12;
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
    for (const other of nearest.slice(0, 3))
      if (!dot.links.includes(other)) {
        dot.links.push(other);
        other.links.push(dot);
      }
  }
  return dots;
}

const any = <T>(of: T[]) => of[Math.floor(Math.random() * of.length)];

// The orb of `size` CSS pixels on this canvas. Each call of what it answers
// draws the next frame.
export function orbOn(ctx: CanvasRenderingContext2D, size: number) {
  const radius = size * 0.36;
  const centre = size / 2;
  const dots = ball(Math.round(size * 0.65));
  let sparks: Spark[] = [];
  let angle = 0;
  let time = 0;

  function spark(from: Dot, hops: number, mode: OrbMode) {
    const to = any(from.links);
    if (!to) return;
    const [hue, spread] = orbTones[mode].hue;
    sparks.push({
      from,
      to,
      done: 0,
      speed: MOTION[mode].speed * (0.8 + Math.random() * 0.4),
      hue: hue + Math.random() * spread,
      hops,
    });
  }

  function place(mode: OrbMode) {
    const { turn, breath } = MOTION[mode];
    angle += turn;
    const swell = 1 + breath * Math.sin(time * 0.12);
    for (const dot of dots) {
      const x = dot.x * Math.cos(angle) + dot.z * Math.sin(angle);
      const back = -dot.x * Math.sin(angle) + dot.z * Math.cos(angle);
      const y = dot.y * Math.cos(TILT) - back * Math.sin(TILT);
      const z = dot.y * Math.sin(TILT) + back * Math.cos(TILT);
      const scale = 1 / (1 - z * 0.35);
      dot.at = {
        x: centre + x * radius * swell * scale,
        y: centre + y * radius * swell * scale,
        z,
        scale,
      };
    }
  }

  function wash(mode: OrbMode) {
    // Half clear while sparks run, so that they leave a trail.
    ctx.globalAlpha = MOTION[mode].rate ? 0.4 : 1;
    ctx.fillStyle = colors.card;
    ctx.fillRect(0, 0, size, size);
    ctx.globalAlpha = 1;
    const { glow } = orbTones[mode];
    const beat = 0.5 + 0.5 * Math.sin(time * 0.06);
    const light = ctx.createRadialGradient(
      centre,
      centre,
      0,
      centre,
      centre,
      radius * 1.45,
    );
    light.addColorStop(0, `rgba(${glow},${String(0.14 + beat * 0.1)})`);
    light.addColorStop(1, `rgba(${glow},0)`);
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, size, size);
  }

  function links(mode: OrbMode) {
    ctx.lineWidth = 0.85;
    for (const [i, dot] of dots.entries())
      for (const other of dot.links) {
        // Each link once.
        if (dots.indexOf(other) < i) continue;
        const near = (dot.at.z + other.at.z) / 2;
        ctx.strokeStyle = `rgba(${orbTones[mode].edge},${String(0.07 + 0.08 * (near + 1))})`;
        ctx.beginPath();
        ctx.moveTo(dot.at.x, dot.at.y);
        ctx.lineTo(other.at.x, other.at.y);
        ctx.stroke();
      }
  }

  function run(mode: OrbMode) {
    const { sat } = orbTones[mode];
    const running = sparks;
    sparks = [];
    ctx.lineWidth = 1.6;
    for (const one of running) {
      one.done += one.speed;
      const { from, to } = one;
      const point = (part: number) =>
        [
          from.at.x + (to.at.x - from.at.x) * part,
          from.at.y + (to.at.y - from.at.y) * part,
        ] as const;
      const head = point(one.done);
      const tail = point(Math.max(0, one.done - 0.3));
      const trail = ctx.createLinearGradient(...tail, ...head);
      const colour = `${String(one.hue)},${String(sat)}%`;
      trail.addColorStop(0, `hsla(${colour},60%,0)`);
      trail.addColorStop(1, `hsla(${colour},56%,0.9)`);
      ctx.strokeStyle = trail;
      ctx.beginPath();
      ctx.moveTo(...tail);
      ctx.lineTo(...head);
      ctx.stroke();
      if (one.done < 1) sparks.push(one);
      else {
        // The dot it reaches lights up, faintly in the greyed modes.
        to.glow = sat < 30 ? 0.3 : 1;
        if (one.hops > 0) spark(to, one.hops - 1, mode);
      }
    }
  }

  function points(mode: OrbMode) {
    const { hue, sat } = orbTones[mode];
    for (const dot of dots) {
      dot.glow *= 0.92;
      const seen = 0.3 + 0.25 * (dot.at.z + 1) + dot.glow;
      ctx.fillStyle = `hsla(${String(hue[0] + 35 - dot.glow * 30)},${String(sat)}%,${String(64 - dot.glow * 8)}%,${String(Math.min(1, seen))})`;
      ctx.beginPath();
      ctx.arc(
        dot.at.x,
        dot.at.y,
        dot.size * dot.at.scale * (1 + dot.glow * 1.4),
        0,
        2 * Math.PI,
      );
      ctx.fill();
    }
  }

  return function draw(mode: OrbMode) {
    time++;
    place(mode);
    wash(mode);
    links(mode);
    run(mode);
    points(mode);
    const { rate, most } = MOTION[mode];
    if (Math.random() < rate && sparks.length < most) {
      const from = any(dots);
      if (from) spark(from, HOPS, mode);
    }
  };
}
