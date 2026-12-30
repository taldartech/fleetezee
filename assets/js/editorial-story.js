/**
 * FLEETEZEE — Editorial Scrollytelling Canvas & Scroll Engine
 * Drives:
 *  1. Chapter 1: Articulated Reach Stacker loading a FLEETEZEE container onto a semi-truck
 *  2. Chapter 2: Side-profile highway drive synced to dark capabilities strip & ghost text
 *  3. Chapter 3: Top-down curved highway turn & vertical center lane truck glide
 *  6. Adaptive light/dark header + telemetry bar + WCAG pause/play toggle + reduced motion
 */

(function () {
  'use strict';

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let isPaused = prefersReduced;
  let time = 0;
  let rafId = null;
  let lastFrame = performance.now();

  const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  function setupCanvas(canvas) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function rrect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  /* ------------------------------------------------------------------------
     SHARED VECTOR HELPERS: Branded Container, Semi-Truck, Wheel
     ------------------------------------------------------------------------ */
  function drawWheel(ctx, cx, cy, r, angle = 0) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    // Tire
    ctx.fillStyle = '#0B0D0F';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    // Sidewall ring
    ctx.strokeStyle = '#252A31';
    ctx.lineWidth = Math.max(1.5, r * 0.14);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    // Rim
    ctx.fillStyle = '#D6D9DD';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
    ctx.fill();
    // Lug nuts / spokes for clear rotation perception
    ctx.fillStyle = '#0B0D0F';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.28, Math.sin(a) * r * 0.28, Math.max(1, r * 0.08), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.5, r * 0.14), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawContainer(ctx, x, y, w, h, color, label, sublabel) {
    ctx.save();
    // Soft underside lip
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, y + h - 3, w, 3);
    // Main corrugated body
    ctx.fillStyle = color;
    rrect(ctx, x, y, w, h, Math.max(2, h * 0.05));
    ctx.fill();

    // Corrugation vertical ribs
    const ribs = Math.max(10, Math.round(w / 10));
    const ribW = w / ribs;
    for (let i = 1; i < ribs - 1; i++) {
      const rx = x + i * ribW;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(rx, y + h * 0.1, Math.max(1.2, ribW * 0.28), h * 0.8);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(rx + ribW * 0.3, y + h * 0.1, Math.max(1, ribW * 0.2), h * 0.8);
    }

    // Top & bottom steel rails
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, y, w, Math.max(3, h * 0.07));
    ctx.fillRect(x, y + h - Math.max(3, h * 0.08), w, Math.max(3, h * 0.08));

    // Corner castings
    const cSz = Math.max(4, h * 0.1);
    ctx.fillStyle = '#0F1419';
    ctx.fillRect(x, y, cSz, cSz);
    ctx.fillRect(x + w - cSz, y, cSz, cSz);
    ctx.fillRect(x, y + h - cSz, cSz, cSz);
    ctx.fillRect(x + w - cSz, y + h - cSz, cSz, cSz);

    // Brand stencil wordmark
    if (label) {
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fontSize = Math.max(11, Math.round(h * 0.38));
      ctx.font = `900 ${fontSize}px "Barlow Condensed", "Inter", sans-serif`;
      ctx.fillText(label, x + w * 0.5, y + h * (sublabel ? 0.45 : 0.52));
      if (sublabel) {
        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        ctx.font = `700 ${Math.max(7, Math.round(h * 0.11))}px "JetBrains Mono", monospace`;
        ctx.fillText(sublabel, x + w * 0.5, y + h * 0.77);
      }
    }
    ctx.restore();
  }

  function drawSemiTruck(ctx, baseX, roadY, scale, opts = {}) {
    const {
      hasContainer = true,
      wheelAngle = 0,
      headlightsOn = 0.6,
      suspensionDrop = 0,
      containerColor = '#0D9488'
    } = opts;

    ctx.save();
    ctx.translate(baseX, roadY);
    ctx.scale(scale, scale);

    // Ground contact shadow
    ctx.fillStyle = 'rgba(11, 27, 43, 0.22)';
    rrect(ctx, -205, -3, 440, 8, 4);
    ctx.fill();

    const drop = suspensionDrop;

    // Trailer Flatbed Chassis
    ctx.fillStyle = '#0B1B2B';
    rrect(ctx, -195, -42 + drop, 286, 13, 2);
    ctx.fill();
    // Deck amber reflectors
    ctx.fillStyle = '#F59E0B';
    for (let rx = -175; rx <= 70; rx += 50) {
      ctx.fillRect(rx, -37 + drop, 10, 3);
    }

    // Underride guard / landing legs
    ctx.fillStyle = '#16395C';
    ctx.fillRect(-190, -29 + drop, 6, 14);
    ctx.fillRect(10, -29 + drop, 10, 18);
    ctx.fillRect(36, -29 + drop, 32, 16);

    // Rear taillight
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-196, -40 + drop, 4, 8);

    // Optional loaded container
    if (hasContainer) {
      drawContainer(ctx, -190, -138 + drop, 270, 96, containerColor, 'FLEETEZEE', 'CONNECTED MOBILITY ECOSYSTEM');
    }

    // Fifth-wheel coupler plate
    ctx.fillStyle = '#234B72';
    ctx.fillRect(88, -46 + drop * 0.5, 22, 6);

    // Tractor Chassis
    ctx.fillStyle = '#0B1B2B';
    rrect(ctx, 84, -36, 130, 14, 3);
    ctx.fill();

    // Fuel Tank
    ctx.fillStyle = '#1E3A5F';
    rrect(ctx, 132, -31, 38, 17, 4);
    ctx.fill();

    // Tractor Cab Body (Deep Enterprise Navy)
    ctx.fillStyle = '#102B46';
    ctx.beginPath();
    ctx.moveTo(116, -34);
    ctx.lineTo(116, -112);
    ctx.quadraticCurveTo(116, -134, 142, -136);
    ctx.lineTo(176, -134);
    ctx.quadraticCurveTo(192, -132, 202, -108);
    ctx.lineTo(212, -74);
    ctx.quadraticCurveTo(216, -64, 216, -50);
    ctx.lineTo(216, -30);
    ctx.lineTo(116, -30);
    ctx.closePath();
    ctx.fill();

    // Cab side window & windshield
    ctx.fillStyle = '#1F2C38';
    ctx.beginPath();
    ctx.moveTo(160, -118);
    ctx.lineTo(186, -116);
    ctx.lineTo(199, -86);
    ctx.lineTo(160, -86);
    ctx.closePath();
    ctx.fill();
    // Window subtle highlight reflection
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.moveTo(164, -114);
    ctx.lineTo(176, -114);
    ctx.lineTo(168, -90);
    ctx.lineTo(162, -90);
    ctx.closePath();
    ctx.fill();

    // Side teal brand stripe on cab door
    ctx.fillStyle = '#22A6A1';
    rrect(ctx, 118, -68, 92, 9, 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('FZ-01', 124, -63.5);

    // Front grille
    ctx.fillStyle = '#20262E';
    for (let gy = -56; gy <= -38; gy += 6) {
      ctx.fillRect(202, gy, 13, 3);
    }

    // Headlight + optional beam
    ctx.fillStyle = headlightsOn > 0.2 ? '#FEF08A' : '#CBD5E1';
    ctx.fillRect(211, -50, 6, 8);
    if (headlightsOn > 0.1) {
      const grad = ctx.createLinearGradient(217, -46, 360, -46);
      grad.addColorStop(0, `rgba(253, 224, 71, ${0.42 * headlightsOn})`);
      grad.addColorStop(0.5, `rgba(20, 184, 166, ${0.14 * headlightsOn})`);
      grad.addColorStop(1, 'rgba(20, 184, 166, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(217, -51);
      ctx.lineTo(360, -82);
      ctx.lineTo(360, -8);
      ctx.lineTo(217, -40);
      ctx.closePath();
      ctx.fill();
    }

    // Wheels (3 rear trailer axles + drive axle + steer axle)
    drawWheel(ctx, -162, -16, 16, wheelAngle);
    drawWheel(ctx, -124, -16, 16, wheelAngle);
    drawWheel(ctx, -86, -16, 16, wheelAngle);
    drawWheel(ctx, 108, -17, 17, wheelAngle);
    drawWheel(ctx, 184, -17, 17, wheelAngle);

    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     1. CHAPTER 1: ARTICULATED REACH STACKER LOADING BAY
     ------------------------------------------------------------------------ */
  const yardTrack = document.getElementById('yardTrack');
  const yardCanvas = document.getElementById('yardCanvas');
  const yardTelemetryStage = document.getElementById('telemetryStage');
  const yardLoadFill = document.getElementById('telemetryLoadFill');
  const yardLoadText = document.getElementById('telemetryLoadText');
  const yardSpeedVal = document.getElementById('telemetrySpeed');

  function getScrollProgress(el, extraOffset = 0) {
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight + extraOffset);
    return clamp(-rect.top / scrollable, 0, 1);
  }

  function renderYard(p) {
    const setup = setupCanvas(yardCanvas);
    if (!setup) return;
    const { ctx, w, h } = setup;
    ctx.clearRect(0, 0, w, h);

    // Responsive scene scale anchored to bottom road lip (28px tall)
    const roadY = h - 26;
    const scale = clamp(Math.min(w / 1180, h / 380), 0.42, 1.05);

    // World coordinates relative to center
    const stackX = w * 0.5 + 210 * scale;
    const truckX = w * 0.5 - 30 * scale;
    const craneX = w * 0.5 - 365 * scale;

    // For narrow mobile widths, compose tighter hero shot focusing on truck + crane
    const isNarrow = w < 700;
    const cBaseX = isNarrow ? w * 0.20 : craneX;
    const tBaseX = isNarrow ? w * 0.62 : truckX + 40 * scale;
    const sBaseX = isNarrow ? w * 0.85 : stackX;
    const effScale = isNarrow ? clamp(w / 820, 0.43, 0.64) : scale;

    // Draw background stacked yard containers (right side on desktop)
    const contW = 240 * effScale;
    const contH = 84 * effScale;
    if (!isNarrow) {
      drawContainer(ctx, sBaseX, roadY - contH, contW * 0.72, contH, '#102B46', 'TRUCKBILL', 'FLAGSHIP PLATFORM');
      drawContainer(ctx, sBaseX + contW * 0.76, roadY - contH, contW * 0.52, contH, '#1768A8', '', '');
    }

    // Compute Reach Stacker + Container choreography from progress p
    // p: 0.00 -> 0.20 (approach container on stack)
    // p: 0.20 -> 0.45 (lift container up)
    // p: 0.45 -> 0.76 (carry horizontally onto waiting flatbed)
    // p: 0.76 -> 0.94 (lower onto chassis twists locks)
    // p: 0.94 -> 1.00 (release & lock ready!)
    const startContX = isNarrow ? tBaseX - 186 * effScale : sBaseX;
    const startContY = isNarrow ? roadY - 210 * effScale : roadY - contH * 2 - 4 * effScale;
    const endContX = tBaseX - 190 * effScale;
    const endContY = roadY - 138 * effScale;

    let contX = startContX;
    let contY = startContY;
    let spreaderYOffset = 0;
    let suspensionDrop = 0;
    let containerOnTruck = false;
    let headlightsOn = 0.25;

    if (prefersReduced) {
      // Static hero composition: container cleanly poised just above/on truck
      contX = endContX;
      contY = endContY;
      containerOnTruck = true;
      headlightsOn = 0.95;
      spreaderYOffset = -28 * effScale;
    } else if (p < 0.2) {
      const t = smooth(p / 0.2);
      contX = startContX;
      contY = startContY;
      spreaderYOffset = lerp(-36 * effScale, 0, t);
    } else if (p < 0.45) {
      const t = smooth((p - 0.2) / 0.25);
      contX = startContX;
      contY = lerp(startContY, roadY - 265 * effScale, t);
    } else if (p < 0.76) {
      const t = smooth((p - 0.45) / 0.31);
      contX = lerp(startContX, endContX, t);
      contY = roadY - 265 * effScale;
    } else if (p < 0.94) {
      const t = easeOut((p - 0.76) / 0.18);
      contX = endContX;
      contY = lerp(roadY - 265 * effScale, endContY, t);
      if (t > 0.8) {
        suspensionDrop = Math.sin(((t - 0.8) / 0.2) * Math.PI) * 4 * effScale;
      }
      headlightsOn = lerp(0.35, 1.0, t);
    } else {
      const t = smooth((p - 0.94) / 0.06);
      contX = endContX;
      contY = endContY;
      spreaderYOffset = lerp(0, -34 * effScale, t);
      containerOnTruck = true;
      headlightsOn = 1.0;
    }

    // Spreader target center
    const spX = contX + contW * 0.5;
    const spY = contY + spreaderYOffset - 12 * effScale;

    // 1. Draw Reach Stacker (left side) behind container
    drawReachStacker(ctx, cBaseX, roadY, effScale, spX, spY);

    // Subtle ambient headlight pulse when playing (freezes visibly when paused)
    const ambientPulse = (prefersReduced || isPaused) ? 0 : Math.sin(time * 2.4) * 0.18;
    const effectiveHeadlights = clamp(headlightsOn + ambientPulse, 0.15, 1.0);

    // 2. Draw Semi-Truck waiting at Loading Bay 12
    drawSemiTruck(ctx, tBaseX, roadY, effScale, {
      hasContainer: containerOnTruck,
      headlightsOn: effectiveHeadlights,
      suspensionDrop,
      containerColor: '#0D9488'
    });

    // 3. Draw Hero Container if still lifted / descending
    if (!containerOnTruck) {
      drawContainer(
        ctx,
        contX,
        contY,
        270 * effScale,
        96 * effScale,
        '#22A6A1',
        'FLEETEZEE',
        'CONNECTED MOBILITY ECOSYSTEM'
      );
    }

    // 4. Draw spreader clamp gripping top of container
    drawSpreaderHead(ctx, contX + 135 * effScale, contY + spreaderYOffset, effScale);

    // Subtle ground markers (Bay 12)
    ctx.save();
    ctx.fillStyle = 'rgba(245, 243, 238, 0.45)';
    ctx.font = `700 ${Math.max(8, Math.round(9 * effScale))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('MOBILITY ECOSYSTEM // FLEETEZEE', tBaseX, roadY + 16);
    ctx.restore();
  }

  function drawReachStacker(ctx, baseX, roadY, s, targetX, targetY) {
    ctx.save();
    // Ground shadow
    ctx.fillStyle = 'rgba(11,13,15,0.18)';
    rrect(ctx, baseX - 95 * s, roadY - 4 * s, 185 * s, 8 * s, 4 * s);
    ctx.fill();

    // Boom pivot point on reach stacker chassis
    const pivotX = baseX - 52 * s;
    const pivotY = roadY - 76 * s;

    // Articulated hydraulic boom pointing toward spreader
    const dx = targetX - pivotX;
    const dy = (targetY - 26 * s) - pivotY;
    const angle = Math.atan2(dy, dx);
    const len = Math.max(120 * s, Math.hypot(dx, dy));

    // Main outer boom
    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(angle);
    ctx.fillStyle = '#0F1317';
    rrect(ctx, -18 * s, -15 * s, len * 0.65, 30 * s, 5 * s);
    ctx.fill();
    // Inner telescoping boom
    ctx.fillStyle = '#252B33';
    rrect(ctx, len * 0.48, -9 * s, len * 0.54, 18 * s, 3 * s);
    ctx.fill();
    // Brand stencil on boom
    ctx.fillStyle = '#F5F3EE';
    ctx.font = `900 ${Math.max(9, Math.round(13 * s))}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('FLEETEZEE', 24 * s, 0);
    // Teal highlight strip
    ctx.fillStyle = '#14B8A6';
    ctx.fillRect(0, 10 * s, len * 0.6, 3 * s);
    ctx.restore();

    // Hydraulic lift piston
    ctx.strokeStyle = '#9CA3AF';
    ctx.lineWidth = Math.max(2, 5 * s);
    ctx.beginPath();
    ctx.moveTo(baseX + 18 * s, roadY - 48 * s);
    ctx.lineTo(pivotX + Math.cos(angle) * len * 0.34, pivotY + Math.sin(angle) * len * 0.34 + 6 * s);
    ctx.stroke();

    // Reach Stacker Body (Industrial Amber matching video energy)
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(baseX - 88 * s, roadY - 30 * s);
    ctx.lineTo(baseX - 88 * s, roadY - 84 * s);
    ctx.lineTo(baseX - 42 * s, roadY - 94 * s);
    ctx.lineTo(baseX + 2 * s, roadY - 78 * s);
    ctx.lineTo(baseX + 68 * s, roadY - 62 * s);
    ctx.lineTo(baseX + 76 * s, roadY - 30 * s);
    ctx.closePath();
    ctx.fill();

    // Counterweight stripe
    ctx.fillStyle = '#0F1317';
    ctx.fillRect(baseX - 88 * s, roadY - 64 * s, 46 * s, 8 * s);

    // Operator glass cab
    ctx.fillStyle = '#0F1317';
    rrect(ctx, baseX - 18 * s, roadY - 104 * s, 54 * s, 46 * s, 6 * s);
    ctx.fill();
    ctx.fillStyle = '#CBD5E1';
    rrect(ctx, baseX - 10 * s, roadY - 97 * s, 38 * s, 30 * s, 3 * s);
    ctx.fill();

    // Wheels
    drawWheel(ctx, baseX - 54 * s, roadY - 22 * s, 22 * s, 0);
    drawWheel(ctx, baseX + 44 * s, roadY - 28 * s, 28 * s, 0);

    ctx.restore();
  }

  function drawSpreaderHead(ctx, cx, bottomY, s) {
    ctx.save();
    ctx.translate(cx, bottomY);
    // Hazard yellow-black spreader crossbar
    const bw = 96 * s;
    const bh = 14 * s;
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-bw / 2, -bh - 6 * s, bw, bh);
    // Diagonal hazard stripes
    ctx.save();
    ctx.beginPath();
    ctx.rect(-bw / 2, -bh - 6 * s, bw, bh);
    ctx.clip();
    ctx.fillStyle = '#0B0D0F';
    for (let sx = -bw; sx < bw; sx += 14 * s) {
      ctx.beginPath();
      ctx.moveTo(sx, -bh - 6 * s);
      ctx.lineTo(sx + 6 * s, -bh - 6 * s);
      ctx.lineTo(sx - 2 * s, -6 * s);
      ctx.lineTo(sx - 8 * s, -6 * s);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Vertical neck connector
    ctx.fillStyle = '#0F1317';
    ctx.fillRect(-8 * s, -34 * s, 16 * s, 18 * s);
    // Twist-lock feet
    ctx.fillRect(-bw / 2, -6 * s, 8 * s, 7 * s);
    ctx.fillRect(bw / 2 - 8 * s, -6 * s, 8 * s, 7 * s);
    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     2. CHAPTER 2: HIGHWAY DRIVE + HORIZONTAL CAPABILITIES STRIP
     ------------------------------------------------------------------------ */
  const driveTrack = document.getElementById('driveTrack');
  const driveCanvas = document.getElementById('driveCanvas');
  const driveGhost = document.getElementById('driveGhost');
  const driveStrip = document.getElementById('driveStrip');
  const driveSpeedEl = document.getElementById('driveSpeed');

  function renderDrive(p) {
    const setup = setupCanvas(driveCanvas);
    if (!setup) return;
    const { ctx, w, h } = setup;
    ctx.clearRect(0, 0, w, h);

    const roadH = Math.max(46, Math.round(h * 0.22));
    const roadY = h - roadH;
    const scale = clamp(Math.min(w / 1180, (h * 0.75) / 210), 0.48, 0.96);

    // Asphalt highway band
    ctx.fillStyle = '#0B1B2B';
    ctx.fillRect(0, roadY, w, roadH);

    // Scrolling dashed road lane lines (smooth scroll + gentle ambient cruise when unpaused)
    const ambientDash = (prefersReduced || isPaused) ? 0 : time * 42;
    const dashOffset = ((prefersReduced ? 0 : p * 1200 + ambientDash) % 90 + 90) % 90;
    ctx.fillStyle = 'rgba(245, 243, 238, 0.28)';
    for (let dx = -90; dx < w + 180; dx += 90) {
      ctx.fillRect(dx - dashOffset, roadY + roadH * 0.48, 44, 3);
    }

    // Truck drives slightly left-to-right across center viewport
    const truckX = prefersReduced ? w * 0.48 : lerp(w * 0.26, w * 0.62, p);
    const wheelAngle = prefersReduced ? 0 : p * Math.PI * 16 + (isPaused ? 0 : time * 2.6);

    drawSemiTruck(ctx, truckX, roadY + 14 * scale, scale, {
      hasContainer: true,
      wheelAngle,
      headlightsOn: clamp(0.75 + ((prefersReduced || isPaused) ? 0 : Math.sin(time * 2.4) * 0.12), 0.4, 1),
      containerColor: '#0D9488'
    });

    // Parallax ghost text & horizontal capabilities strip on desktop
    if (!prefersReduced && window.innerWidth >= 992) {
      if (driveGhost) {
        driveGhost.style.transform = `translate3d(${lerp(4, -22, p)}%, 0, 0)`;
      }
      if (driveStrip && driveStrip.parentElement) {
        const stripP = clamp((p - 0.14) / 0.82, 0, 1);
        const maxShift = Math.max(0, driveStrip.scrollWidth - driveStrip.parentElement.clientWidth + 40);
        driveStrip.style.transform = `translate3d(${-stripP * maxShift}px, 0, 0)`;
      }
    }

    if (driveSpeedEl) {
      const kmh = prefersReduced ? 64 : Math.round(lerp(14, 72, smooth(p)));
      driveSpeedEl.textContent = String(kmh).padStart(2, '0');
    }
  }

  /* ------------------------------------------------------------------------
     3. CHAPTER 3: CURVED TOP-DOWN HIGHWAY → VERTICAL SPLIT PILLAR DRIVE
     ------------------------------------------------------------------------ */
  const curveBand = document.getElementById('curveBand');
  const curveCanvas = document.getElementById('curveCanvas');
  const splitHighway = document.getElementById('splitHighway');
  const laneCanvas = document.getElementById('laneCanvas');

  function drawTopDownTruck(ctx, x, y, angle, scale, headGlow = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    // Sweeping Headlight beams
    if (headGlow > 0.05) {
      const g = ctx.createLinearGradient(58, 0, 175, 0);
      g.addColorStop(0, `rgba(253, 224, 71, ${0.52 * headGlow})`);
      g.addColorStop(0.45, `rgba(20, 184, 166, ${0.18 * headGlow})`);
      g.addColorStop(1, 'rgba(20, 184, 166, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(56, -12);
      ctx.lineTo(175, -38);
      ctx.lineTo(175, -2);
      ctx.lineTo(56, -4);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(56, 4);
      ctx.lineTo(175, 2);
      ctx.lineTo(175, 38);
      ctx.lineTo(56, 12);
      ctx.closePath();
      ctx.fill();
    }

    // Drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    rrect(ctx, -78, -14, 134, 34, 4);
    ctx.fill();

    // Container roof (vibrant Fleetezee teal!)
    ctx.fillStyle = '#22A6A1';
    rrect(ctx, -76, -16, 102, 32, 3);
    ctx.fill();

    // Roof ribs
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let rx = -66; rx < 18; rx += 12) {
      ctx.fillRect(rx, -14, 2, 28);
    }

    // Brand label on roof
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 13px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FLEETEZEE', -24, 0.5);

    // Coupler gap
    ctx.fillStyle = '#0B0D0F';
    ctx.fillRect(26, -10, 6, 20);

    // Cab roof
    ctx.fillStyle = '#102B46';
    rrect(ctx, 30, -14, 28, 28, 5);
    ctx.fill();
    // Windshield strip
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(50, -11, 4, 22);
    // Headlights
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(57, -12, 3, 5);
    ctx.fillRect(57, 7, 3, 5);

    ctx.restore();
  }

  function quadBezier(p0, p1, p2, t) {
    const mt = 1 - t;
    const x = mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x;
    const y = mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y;
    const dx = 2 * mt * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
    const dy = 2 * mt * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
    return { x, y, angle: Math.atan2(dy, dx) };
  }

  function renderCurve() {
    const setup = setupCanvas(curveCanvas);
    if (!setup) return;
    const { ctx, w, h } = setup;
    ctx.clearRect(0, 0, w, h);

    // Dotted technical background
    ctx.fillStyle = 'rgba(11,13,15,0.12)';
    for (let gx = 16; gx < w; gx += 36) {
      for (let gy = 16; gy < h; gy += 36) {
        ctx.fillRect(gx, gy, 1.5, 1.5);
      }
    }

    const rect = curveBand.getBoundingClientRect();
    const p = clamp((window.innerHeight - rect.top) / (window.innerHeight + rect.height), 0, 1);

    const isMobile = w < 992;
    const roadW = isMobile ? 86 : 150;

    if (isMobile) {
      // Straight clean horizontal highway on mobile
      ctx.fillStyle = '#0B1B2B';
      ctx.fillRect(0, h / 2 - roadW / 2, w, roadW);
      ctx.strokeStyle = 'rgba(245,243,238,0.28)';
      ctx.lineWidth = 2;
      ctx.setLineDash([18, 18]);
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const tx = prefersReduced ? w * 0.5 : lerp(w * 0.12, w * 0.88, p);
      drawTopDownTruck(ctx, tx, h / 2, 0, 0.72, 1);
      return;
    }

    // Sweeping Bézier curve from left edge down to exact center vertical lane
    const p0 = { x: -40, y: h * 0.34 };
    const p1 = { x: w * 0.5, y: h * 0.34 };
    const p2 = { x: w * 0.5, y: h + 12 };

    // Road asphalt body
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#0B1B2B';
    ctx.lineWidth = roadW;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
    ctx.stroke();

    // Dashed centerline (continuous motion synced to scroll + ambient flow)
    const curveAmbient = (prefersReduced || isPaused) ? 0 : time * 32;
    ctx.strokeStyle = 'rgba(245, 243, 238, 0.28)';
    ctx.lineWidth = 2;
    ctx.setLineDash([20, 20]);
    ctx.lineDashOffset = prefersReduced ? 0 : -(p * 260 + curveAmbient);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;

    // Junction label on right
    ctx.fillStyle = 'rgba(16, 43, 70, 0.58)';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.fillText('CONNECTED CORRIDOR // FLEETEZEE', w * 0.65, h * 0.34);

    // Position truck smoothly along curve
    const t = prefersReduced ? 0.52 : clamp((p - 0.15) / 0.72, 0.05, 0.96);
    const pos = quadBezier(p0, p1, p2, t);
    drawTopDownTruck(ctx, pos.x, pos.y, pos.angle, 0.96, 1);
  }

  function renderLane() {
    const setup = setupCanvas(laneCanvas);
    if (!setup) return;
    const { ctx, w, h } = setup;
    ctx.clearRect(0, 0, w, h);

    // Measure the real <section class="ed-split-highway"> box (not the display:contents wrapper)
    const splitSection = document.getElementById('reliability') || splitHighway.parentElement || splitHighway;
    const rect = splitSection.getBoundingClientRect();
    const p = clamp(-rect.top / Math.max(1, splitSection.offsetHeight - window.innerHeight), 0, 1);

    const isMobile = window.innerWidth < 992;

    if (isMobile) {
      // Horizontal mini-lane on mobile
      const mobAmbient = (prefersReduced || isPaused) ? 0 : time * 32;
      ctx.strokeStyle = 'rgba(245, 243, 238, 0.28)';
      ctx.lineWidth = 2;
      ctx.setLineDash([16, 16]);
      ctx.lineDashOffset = prefersReduced ? 0 : -(p * 200 + mobAmbient);
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
      const tx = prefersReduced ? w * 0.5 : lerp(w * 0.15, w * 0.85, p);
      drawTopDownTruck(ctx, tx, h / 2, 0, 0.68, 1);
      return;
    }

    // Vertical lane scrolling dashes (continuous down-lane motion)
    const laneAmbient = (prefersReduced || isPaused) ? 0 : time * 42;
    const dashShift = prefersReduced ? 0 : ((p * 900 + laneAmbient) % 56 + 56) % 56;
    ctx.fillStyle = 'rgba(245, 243, 238, 0.28)';
    for (let dy = -56; dy < h + 112; dy += 56) {
      ctx.fillRect(w / 2 - 1.5, dy - dashShift, 3, 26);
    }

    // Truck stays focused around upper-mid viewport gliding gently with scroll
    const ty = prefersReduced ? h * 0.45 : lerp(h * 0.28, h * 0.68, p);
    drawTopDownTruck(ctx, w / 2, ty, Math.PI / 2, 0.96, 1);
  }

  /* ------------------------------------------------------------------------
     6. ADAPTIVE LIGHT / DARK CHROME + TELEMETRY UPDATES
     ------------------------------------------------------------------------ */
  const header = document.getElementById('mainHeader');
  const telemetryBar = document.getElementById('telemetryBar');
  const darkBands = document.querySelectorAll('[data-surface="dark"]');

  function updateAdaptiveChrome() {
    const headerY = 40;
    const footerY = window.innerHeight - 20;
    let headerDark = false;
    let footerDark = false;

    darkBands.forEach((band) => {
      const r = band.getBoundingClientRect();
      if (r.top <= headerY && r.bottom >= headerY) headerDark = true;
      if (r.top <= footerY && r.bottom >= footerY) footerDark = true;
    });

    if (header) header.classList.toggle('on-dark', headerDark);
    if (telemetryBar) telemetryBar.classList.toggle('on-dark', footerDark);

    // Update live telemetry readout based on Yard chapter scroll
    if (yardTrack) {
      const yp = getScrollProgress(yardTrack);
      const dp = driveTrack ? getScrollProgress(driveTrack) : 0;
      const pct = Math.round(clamp(yp, 0, 1) * 100);
      if (yardLoadFill) yardLoadFill.style.transform = `scaleX(${Math.max(0.08, clamp(yp))})`;
      if (yardLoadText) yardLoadText.textContent = yp > 0.92 ? 'LOCKED 100%' : `LOAD ${pct}%`;
      if (yardTelemetryStage) {
        if (dp > 0.02 && dp < 0.98) yardTelemetryStage.textContent = 'CONNECTED ECOSYSTEM';
        else if (yp < 0.95) yardTelemetryStage.textContent = 'MOVING MOBILITY FORWARD';
        else yardTelemetryStage.textContent = 'TRUCKBILL FLAGSHIP';
      }
      if (yardSpeedVal) {
        const kmh = dp > 0.02 && dp < 0.98
          ? Math.round(lerp(14, 72, dp))
          : (yp > 0.92 ? 12 : 0);
        yardSpeedVal.textContent = `${String(kmh).padStart(2, '0')} KM/H`;
      }
    }
  }

  /* ------------------------------------------------------------------------
     7. INTERACTIVE CONTROLS: Legacy vs Fleetezee Toggle, Zone Pills, Pause
     ------------------------------------------------------------------------ */
  const compareBtns = document.querySelectorAll('.ed-compare-btn');
  const compareList = document.getElementById('compareList');
  const COMPARE_DATA = {
    modern: [
      { ok: true, text: 'Unified operations, workflows, and documentation' },
      { ok: true, text: 'Broker, Own Fleet, and Partload on one platform' },
      { ok: true, text: 'Better visibility across trips, vehicles, and billing' },
      { ok: true, text: 'Integration-ready architecture built for scale' }
    ],
    legacy: [
      { ok: false, text: 'Disconnected registers and scattered paperwork' },
      { ok: false, text: 'Manual spreadsheet tracking across branches' },
      { ok: false, text: 'Limited real-time operational visibility' },
      { ok: false, text: 'Siloed systems that slow down business growth' }
    ]
  };

  compareBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      compareBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const mode = btn.dataset.mode;
      const items = COMPARE_DATA[mode] || COMPARE_DATA.modern;
      if (compareList) {
        compareList.innerHTML = items.map((item) => (
          `<li><span class="${item.ok ? 'mark-ok' : 'mark-no'}">${item.ok ? '✓' : '✕'}</span><span>${item.text}</span></li>`
        )).join('');
      }
    });
  });

  // TruckBill 3-solution cards sync cleanly to the console tabs
  const solCards = document.querySelectorAll('.ed-tb-sol-card');
  solCards.forEach((card) => {
    card.addEventListener('click', () => {
      solCards.forEach((c) => c.classList.remove('active'));
      card.classList.add('active');
      const targetTab = card.dataset.tbTab;
      if (targetTab) {
        const btn = document.querySelector(`.console-tab-btn[data-target-view="${targetTab}"]`);
        if (btn) btn.click();
      }
    });
  });

  // Pre-select enquiry type in the modal when triggered from Partner / Careers / Connect CTAs
  document.querySelectorAll('[data-open-demo][data-enquiry-type]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const sel = document.getElementById('leadEnquiryType');
      if (sel && trigger.dataset.enquiryType) {
        sel.value = trigger.dataset.enquiryType;
      }
    });
  });

  // WCAG 2.2.2 Pause / Play control for continuous ambient motion
  const motionBtn = document.getElementById('motionToggle');
  if (motionBtn) {
    const syncMotionLabel = () => {
      motionBtn.textContent = isPaused ? '▶ Play Motion' : '⏸ Pause Motion';
      motionBtn.classList.toggle('is-paused', isPaused);
      motionBtn.setAttribute('aria-pressed', isPaused ? 'true' : 'false');
      motionBtn.setAttribute('aria-label', isPaused ? 'Play ambient motion' : 'Pause ambient motion');
      document.body.dataset.motion = isPaused ? 'paused' : 'playing';
    };
    syncMotionLabel();
    motionBtn.addEventListener('click', () => {
      isPaused = !isPaused;
      syncMotionLabel();
      renderAllScrollScenes();
      if (!isPaused && !rafId) {
        lastFrame = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    });
  }

  // Fallback for browsers without native CSS scroll-driven progress bar
  if (typeof CSS !== 'undefined' && (!CSS.supports('animation-timeline', 'scroll()') || !CSS.supports('animation-range', '0% 100%'))) {
    const progEl = document.querySelector('.ed-scroll-progress');
    if (progEl) {
      window.addEventListener('scroll', () => {
        const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        progEl.style.transform = `scaleX(${clamp(window.scrollY / scrollable)})`;
      }, { passive: true });
    }
  }

  // Subtle IntersectionObserver reveal
  if ('IntersectionObserver' in window) {
    const revObs = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    document.querySelectorAll('.ed-reveal').forEach((el) => revObs.observe(el));
  }

  /* ------------------------------------------------------------------------
     8. MAIN RENDER LOOP (Scroll-driven + smooth ambient motion when unpaused)
     ------------------------------------------------------------------------ */
  function renderAllScrollScenes() {
    if (yardCanvas && yardTrack) {
      renderYard(getScrollProgress(yardTrack));
    }
    if (driveCanvas && driveTrack) {
      renderDrive(getScrollProgress(driveTrack));
    }
    if (curveCanvas && curveBand) {
      renderCurve();
    }
    if (laneCanvas && splitHighway) {
      renderLane();
    }
    updateAdaptiveChrome();
  }

  function tick(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    if (!isPaused) {
      time += dt;
      renderAllScrollScenes();
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  }

  let scrollQueued = false;
  window.addEventListener('scroll', () => {
    if (!scrollQueued) {
      scrollQueued = true;
      requestAnimationFrame(() => {
        renderAllScrollScenes();
        scrollQueued = false;
      });
    }
  }, { passive: true });

  window.addEventListener('resize', () => {
    renderAllScrollScenes();
  }, { passive: true });

  // Initial paint on DOM ready / fonts loaded
  const start = () => {
    renderAllScrollScenes();
    if (!isPaused) {
      lastFrame = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(start);
  }
})();

