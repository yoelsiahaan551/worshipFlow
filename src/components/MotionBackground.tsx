'use client';

import React, { useEffect, useRef } from 'react';
import { BackgroundPresetId } from '@/types/worship';

interface MotionBackgroundProps {
  presetId: BackgroundPresetId;
  customUrl?: string;
  customType?: 'image' | 'video';
  isPreview?: boolean;
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
  hue: number;
}

function createParticles(count: number, seedHue: number): Particle[] {
  const list: Particle[] = [];
  for (let i = 0; i < count; i++) {
    list.push({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.0004,
      vy: -(0.00015 + Math.random() * 0.00055),
      r: 0.6 + Math.random() * 2.8,
      alpha: 0.15 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      hue: seedHue + (Math.random() - 0.5) * 28,
    });
  }
  return list;
}

export const MotionBackground: React.FC<MotionBackgroundProps> = ({
  presetId,
  customUrl,
  customType,
  isPreview = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (presetId === 'custom-image' || presetId === 'custom-video') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let animId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = isPreview ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
      width = Math.max(160, Math.floor(rect.width * dpr));
      height = Math.max(90, Math.floor(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const particleCount = isPreview ? 28 : 75;
    const particles = createParticles(
      presetId === 'celestial-nebula' ? (isPreview ? 45 : 130) : particleCount,
      presetId === 'sacred-embers' ? 24 : presetId === 'golden-rays' ? 40 : 205
    );

    const bokehOrbs = Array.from({ length: isPreview ? 10 : 22 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.00022,
      vy: (Math.random() - 0.5) * 0.00018,
      radius: 0.05 + Math.random() * 0.13,
      phase: Math.random() * Math.PI * 2,
      colorIndex: Math.floor(Math.random() * 4),
    }));

    // 3D depth particles for semi-3D church backgrounds
    const stars3D = Array.from({ length: isPreview ? 42 : 110 }, () => ({
      x: (Math.random() - 0.5) * 2.4,
      y: (Math.random() - 0.5) * 1.6,
      z: 0.2 + Math.random() * 2.8,
      hue: Math.random() > 0.45 ? 40 : 198,
      size: 0.8 + Math.random() * 2.2,
      phase: Math.random() * Math.PI * 2,
    }));

    // 3D prism shards for 3d-sacred-prism
    const prisms3D = Array.from({ length: isPreview ? 7 : 14 }, (_, i) => ({
      x: (Math.random() - 0.5) * 1.8,
      y: (Math.random() - 0.5) * 1.1,
      z: 0.9 + (i / (isPreview ? 7 : 14)) * 2.1,
      rotSpeedX: (Math.random() - 0.5) * 0.35,
      rotSpeedY: (Math.random() - 0.5) * 0.45,
      scale: 0.12 + Math.random() * 0.16,
      hue: [275, 325, 42, 200][i % 4],
      phase: Math.random() * Math.PI * 2,
    }));

    const startTime = performance.now();

    const draw = (now: number) => {
      const t = Math.max(0, (now - startTime) * 0.001);
      const w = width;
      const h = height;

      if (presetId === 'praise-pulse-3d') {
        // High-energy 128 BPM "Jedag-Jedug" praise LED laser tunnel
        const bpm = 128;
        const beatFloat = (t * bpm) / 60;
        const beatIndex = Math.floor(beatFloat);
        const beatFrac = beatFloat - beatIndex;
        const beat = Math.pow(1 - beatFrac, 3.0); // Sharp kick-drum punch
        const halfBeat = Math.pow(1 - ((beatFloat * 2) % 1), 2.6);
        const isAlt = beatIndex % 2 === 0;

        // Vibrant electric base that flashes brighter right on the beat
        const bg = ctx.createRadialGradient(
          w * 0.5,
          h * 0.5,
          0,
          w * 0.5,
          h * 0.5,
          Math.max(w, h) * (0.72 + beat * 0.14)
        );
        bg.addColorStop(0, isAlt ? '#4a0d5c' : '#0b2d6b');
        bg.addColorStop(0.42, '#1d0a47');
        bg.addColorStop(1, '#050414');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const cx = w * (0.5 + Math.sin(t * 0.9) * 0.03);
        const cy = h * (0.5 + Math.cos(t * 0.75) * 0.025);

        // Beat-punched blazing center flash ("jedag-jedug" impact)
        const flashR = Math.max(w, h) * (0.48 + beat * 0.34);
        const coreFlash = ctx.createRadialGradient(cx, cy, 0, cx, cy, flashR);
        coreFlash.addColorStop(0, `rgba(255, 255, 255, ${0.5 + beat * 0.45})`);
        coreFlash.addColorStop(
          0.18,
          isAlt
            ? `rgba(255, 80, 195, ${0.42 + beat * 0.42})`
            : `rgba(34, 211, 238, ${0.42 + beat * 0.42})`
        );
        coreFlash.addColorStop(0.5, `rgba(251, 191, 36, ${0.18 + beat * 0.25})`);
        coreFlash.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = coreFlash;
        ctx.fillRect(0, 0, w, h);

        // 14 High-intensity rotating neon laser rays pulsing with the beat
        const rayCount = 14;
        for (let i = 0; i < rayCount; i++) {
          const ang = (i / rayCount) * Math.PI * 2 + t * 0.42 + (isAlt ? 0.04 : -0.04) * beat;
          const spread = 0.045 + beat * 0.045 + (i % 2) * 0.02;
          const rayGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.85);
          const alpha = 0.14 + beat * 0.28 + (i % 2 === beatIndex % 2 ? halfBeat * 0.14 : 0);
          const color =
            i % 3 === 0
              ? `rgba(56, 225, 255, ${alpha})`
              : i % 3 === 1
              ? `rgba(244, 72, 182, ${alpha})`
              : `rgba(253, 224, 71, ${alpha})`;
          rayGrad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.85, alpha * 1.8)})`);
          rayGrad.addColorStop(0.45, color);
          rayGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, Math.max(w, h) * 0.88, ang - spread, ang + spread);
          ctx.closePath();
          ctx.fill();
        }

        // Fast 3D neon diamond-hexagon tunnel zooming & bouncing on the beat
        const ringCount = isPreview ? 10 : 16;
        const sides = 6;
        const maxZ = 4.0;
        const tunnelSpeed = 1.45;
        const zoomKick = 1 + beat * 0.18;

        for (let i = 0; i < ringCount; i++) {
          const rawZ = ((i / ringCount) * maxZ - ((t * tunnelSpeed) % maxZ) + maxZ) % maxZ;
          const z = Math.max(0.14, rawZ);
          const prox = Math.max(0, 1 - z / maxZ);
          const fade = Math.sin(prox * Math.PI);
          const radius = ((Math.min(w, h) * 0.62) / z) * zoomKick;
          const rot = t * 0.55 + z * 0.32 + (i % 2 === 0 ? beat * 0.08 : -beat * 0.08);

          ctx.beginPath();
          for (let s = 0; s <= sides; s++) {
            const a = rot + (s / sides) * Math.PI * 2;
            const px = cx + Math.cos(a) * radius * 1.2;
            const py = cy + Math.sin(a) * radius * 0.86;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();

          const ringColor =
            i % 3 === 0
              ? `rgba(34, 211, 238, ${Math.min(1, fade * (0.68 + beat * 0.45))})`
              : i % 3 === 1
              ? `rgba(244, 114, 182, ${Math.min(1, fade * (0.65 + beat * 0.45))})`
              : `rgba(253, 224, 71, ${Math.min(1, fade * (0.72 + beat * 0.45))})`;
          ctx.strokeStyle = ringColor;
          ctx.lineWidth = Math.max(1.2, (1.8 + prox * 5.2 + beat * 2.4) * (w / 1000));
          ctx.stroke();
        }

        // Expanding glowing beat shockwave ring on every kick!
        const shockR = Math.max(0.5, beatFrac * Math.max(w, h) * 0.72);
        const shockAlpha = Math.pow(1 - beatFrac, 1.6) * 0.85;
        ctx.strokeStyle = isAlt
          ? `rgba(255, 238, 150, ${shockAlpha})`
          : `rgba(125, 245, 255, ${shockAlpha})`;
        ctx.lineWidth = Math.max(2, (5.5 * (1 - beatFrac) + 1.5) * (w / 1000));
        ctx.beginPath();
        ctx.arc(cx, cy, shockR, 0, Math.PI * 2);
        ctx.stroke();

        // Warp-speed 3D bright streaking sparks
        for (const s of stars3D) {
          const prevZ = s.z;
          s.z -= 0.036 + beat * 0.045;
          if (s.z < 0.14) {
            s.z = 3.0;
            s.x = (Math.random() - 0.5) * 2.4;
            s.y = (Math.random() - 0.5) * 1.5;
            continue;
          }
          const x1 = cx + (s.x / prevZ) * w * 0.42;
          const y1 = cy + (s.y / prevZ) * h * 0.42;
          const x2 = cx + (s.x / s.z) * w * 0.42;
          const y2 = cy + (s.y / s.z) * h * 0.42;
          if (x2 < -30 || x2 > w + 30 || y2 < -30 || y2 > h + 30) continue;
          const prox = Math.max(0, 1 - s.z / 3.0);
          ctx.strokeStyle =
            s.hue === 40
              ? `rgba(255, 240, 165, ${Math.min(1, prox * (0.85 + beat * 0.35))})`
              : `rgba(103, 232, 249, ${Math.min(1, prox * (0.85 + beat * 0.35))})`;
          ctx.lineWidth = Math.max(1, s.size * prox * (w / 620));
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        ctx.restore();
      } else if (presetId === 'praise-stage-strobe') {
        // High-energy 126 BPM concert praise lighting + jumping 3D floor equalizer
        const bpm = 126;
        const beatFloat = (t * bpm) / 60;
        const beatIndex = Math.floor(beatFloat);
        const beatFrac = beatFloat - beatIndex;
        const beat = Math.pow(1 - beatFrac, 3.0);
        const isOdd = beatIndex % 2 === 0;

        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#070b24');
        bg.addColorStop(0.52, isOdd ? '#161b5e' : '#311052');
        bg.addColorStop(1, '#1c0c2b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Stage floor glowing beat-reactive burst
        const stageGlow = ctx.createRadialGradient(
          w * 0.5,
          h * 0.92,
          0,
          w * 0.5,
          h * 0.88,
          Math.max(w, h) * (0.68 + beat * 0.2)
        );
        stageGlow.addColorStop(0, `rgba(255, 232, 130, ${0.42 + beat * 0.42})`);
        stageGlow.addColorStop(
          0.35,
          isOdd
            ? `rgba(56, 189, 248, ${0.32 + beat * 0.3})`
            : `rgba(236, 72, 153, ${0.34 + beat * 0.3})`
        );
        stageGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = stageGlow;
        ctx.fillRect(0, 0, w, h);

        // 7 Energetic moving-head neon concert spotlights pulsing on alternating beats
        const beams = [
          { x: 0.08, base: 0.42, sway: 0.26, speed: 1.5, color: 'rgba(34, 211, 238,', group: 0 },
          { x: 0.22, base: 0.26, sway: 0.24, speed: 1.35, color: 'rgba(244, 114, 182,', group: 1 },
          { x: 0.36, base: 0.12, sway: 0.22, speed: 1.25, color: 'rgba(251, 191, 36,', group: 0 },
          { x: 0.5, base: 0.0, sway: 0.2, speed: 1.1, color: 'rgba(255, 250, 210,', group: 2 },
          { x: 0.64, base: -0.12, sway: 0.22, speed: 1.25, color: 'rgba(251, 191, 36,', group: 0 },
          { x: 0.78, base: -0.26, sway: 0.24, speed: 1.35, color: 'rgba(244, 114, 182,', group: 1 },
          { x: 0.92, base: -0.42, sway: 0.26, speed: 1.5, color: 'rgba(34, 211, 238,', group: 0 },
        ];

        for (let i = 0; i < beams.length; i++) {
          const b = beams[i];
          const ox = w * b.x;
          const oy = -h * 0.03;
          const angle = b.base + Math.sin(t * b.speed + i * 1.15) * b.sway;
          const activeHit = b.group === 2 || (isOdd ? b.group === 0 : b.group === 1);
          const power = activeHit ? 0.28 + beat * 0.42 : 0.13 + beat * 0.12;
          const beamW = w * (0.095 + (activeHit ? beat * 0.045 : 0));

          // Intense lamp flare at top truss
          const flareR = w * (0.1 + (activeHit ? beat * 0.08 : 0));
          const flare = ctx.createRadialGradient(ox, h * 0.02, 0, ox, h * 0.02, flareR);
          flare.addColorStop(0, `rgba(255, 255, 255, ${activeHit ? 0.95 : 0.55})`);
          flare.addColorStop(0.35, `${b.color} ${Math.min(0.85, power * 1.3)})`);
          flare.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = flare;
          ctx.fillRect(ox - flareR, 0, flareR * 2, flareR * 1.4);

          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(angle);
          const cone = ctx.createLinearGradient(0, 0, 0, h * 1.35);
          cone.addColorStop(0, `${b.color} ${Math.min(0.92, power * 1.5)})`);
          cone.addColorStop(0.55, `${b.color} ${power * 0.65})`);
          cone.addColorStop(1, `${b.color} 0)`);
          ctx.fillStyle = cone;
          ctx.beginPath();
          ctx.moveTo(-beamW * 0.14, 0);
          ctx.lineTo(beamW * 0.14, 0);
          ctx.lineTo(beamW * 1.45, h * 1.35);
          ctx.lineTo(-beamW * 1.45, h * 1.35);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Dancing glowing LED audio-equalizer bars along the bottom concert stage!
        const barCount = isPreview ? 18 : 30;
        const barGap = w / barCount;
        for (let i = 0; i < barCount; i++) {
          const distCenter = Math.abs((i + 0.5) / barCount - 0.5) * 2; // 0 at center, 1 at edge
          const waveBounce =
            0.35 +
            0.65 * Math.abs(Math.sin(t * 5.2 + i * 0.62)) * (1 - distCenter * 0.45) +
            beat * (0.72 - distCenter * 0.25);
          const barH = Math.min(h * 0.46, h * 0.08 + waveBounce * h * 0.22);
          const bx = i * barGap + barGap * 0.18;
          const bw = barGap * 0.64;

          const barGrad = ctx.createLinearGradient(0, h, 0, h - barH);
          barGrad.addColorStop(0, 'rgba(255, 250, 200, 0.72)');
          barGrad.addColorStop(0.45, i % 2 === 0 ? 'rgba(56, 189, 248, 0.55)' : 'rgba(244, 114, 182, 0.55)');
          barGrad.addColorStop(1, 'rgba(139, 92, 246, 0.06)');
          ctx.fillStyle = barGrad;
          ctx.fillRect(bx, h - barH, bw, barH);

          // Glowing peak cap
          ctx.fillStyle = `rgba(255, 255, 255, ${0.55 + beat * 0.4})`;
          ctx.fillRect(bx, h - barH - Math.max(2, h * 0.008), bw, Math.max(2, h * 0.008));
        }

        // Fast rising bright stage sparks
        for (const p of particles) {
          p.y += p.vy * (2.6 + beat * 2.2);
          p.x += Math.sin(t * 2.4 + p.phase) * 0.0011;
          if (p.y < -0.05) {
            p.y = 1.05;
            p.x = Math.random();
          }
          const r = Math.max(1.1, p.r * (1 + beat * 0.55) * (w / 620));
          ctx.fillStyle =
            p.hue > 120
              ? `rgba(125, 242, 255, ${0.65 + beat * 0.35})`
              : `rgba(255, 232, 145, ${0.7 + beat * 0.3})`;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === 'praise-eq-waves') {
        // 130 BPM High-energy glowing 3D beat wave horizon + concentric sound pulses
        const bpm = 130;
        const beatFloat = (t * bpm) / 60;
        const beatFrac = beatFloat % 1;
        const beat = Math.pow(1 - beatFrac, 3.0);

        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#09031f');
        bg.addColorStop(0.45, '#2b0d66');
        bg.addColorStop(0.72, '#0c2761');
        bg.addColorStop(1, '#050817');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const horizonY = h * 0.46;

        // Blazing beat-pulsing neon horizon sun/core
        const sunR = Math.max(w, h) * (0.48 + beat * 0.24);
        const sunGlow = ctx.createRadialGradient(w * 0.5, horizonY, 0, w * 0.5, horizonY, sunR);
        sunGlow.addColorStop(0, `rgba(255, 252, 215, ${0.68 + beat * 0.32})`);
        sunGlow.addColorStop(0.22, `rgba(251, 146, 60, ${0.46 + beat * 0.34})`);
        sunGlow.addColorStop(0.48, `rgba(236, 72, 153, ${0.32 + beat * 0.22})`);
        sunGlow.addColorStop(0.76, `rgba(34, 211, 238, ${0.22 + beat * 0.14})`);
        sunGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = sunGlow;
        ctx.fillRect(0, 0, w, h);

        // Pulsing neon soundwave arcs radiating above the horizon
        for (let k = 0; k < 5; k++) {
          const phase = ((beatFrac + k / 5) % 1 + 1) % 1;
          const arcR = Math.max(0.5, (0.08 + phase * 0.62) * Math.max(w, h));
          const alpha = Math.pow(1 - phase, 1.5) * (0.45 + beat * 0.45);
          ctx.strokeStyle =
            k % 2 === 0
              ? `rgba(56, 235, 255, ${alpha})`
              : `rgba(244, 114, 182, ${alpha})`;
          ctx.lineWidth = Math.max(1.2, (3.2 * (1 - phase) + 1) * (w / 1000));
          ctx.beginPath();
          ctx.arc(w * 0.5, horizonY, arcR, Math.PI, Math.PI * 2);
          ctx.stroke();
        }

        // Fast 3D luminous wave terrain surging on the beat
        const rows = isPreview ? 12 : 20;
        const cols = isPreview ? 20 : 34;
        const focal = Math.min(w, h) * 0.9;
        const camY = 0.54;
        const beatLift = 1 + beat * 0.95;

        for (let r = rows - 1; r >= 0; r--) {
          const zShift = (t * 2.2) % (4.2 / rows);
          const z = Math.max(0.45, 0.72 + (r / rows) * 4.2 - zShift);
          const depthRatio = Math.max(0, 1 - z / 4.9);
          const lineAlpha = 0.25 + depthRatio * 0.72;
          const isGold = r % 3 === 0;
          const isPink = r % 3 === 1;

          ctx.beginPath();
          for (let c = 0; c <= cols; c++) {
            const x3 = (c / cols - 0.5) * 7.0;
            const wave =
              (Math.sin(x3 * 1.45 + t * 3.4 + z * 0.9) * 0.22 +
                Math.cos(x3 * 0.9 - t * 2.6 + z * 1.3) * 0.14) *
              beatLift;
            const y3 = camY - wave;
            const scale = focal / z;
            const sx = w * 0.5 + x3 * scale;
            const sy = horizonY + y3 * scale * 0.56;
            if (c === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }

          ctx.strokeStyle = isGold
            ? `rgba(254, 240, 138, ${Math.min(1, lineAlpha * (0.85 + beat * 0.35))})`
            : isPink
            ? `rgba(244, 114, 182, ${Math.min(1, lineAlpha * (0.82 + beat * 0.35))})`
            : `rgba(34, 211, 238, ${Math.min(1, lineAlpha * (0.88 + beat * 0.35))})`;
          ctx.lineWidth = Math.max(1.1, (1.4 + depthRatio * 2.8 + beat * 1.2) * (w / 1000));
          ctx.stroke();
        }

        // Fast neon particles surging outward
        for (const s of stars3D) {
          s.z -= 0.024 + beat * 0.03;
          if (s.z < 0.2) s.z = 3.0;
          const sx = w * 0.5 + (s.x / s.z) * w * 0.44;
          const sy = horizonY + (s.y / s.z) * h * 0.36;
          if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
          const prox = Math.max(0, 1 - s.z / 3.0);
          ctx.fillStyle =
            s.hue === 40
              ? `rgba(255, 242, 160, ${Math.min(1, prox * 1.1)})`
              : `rgba(103, 232, 249, ${Math.min(1, prox * 1.1)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(1.1, s.size * prox * (1 + beat * 0.4) * (w / 560)), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === 'praise-fire-glory') {
        // 124 BPM Triumphant blazing golden-fire glory burst!
        const bpm = 124;
        const beatFloat = (t * bpm) / 60;
        const beatFrac = beatFloat % 1;
        const beat = Math.pow(1 - beatFrac, 3.0);

        const bg = ctx.createRadialGradient(w * 0.5, h * 0.55, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
        bg.addColorStop(0, '#6e1d08');
        bg.addColorStop(0.45, '#3b0b09');
        bg.addColorStop(1, '#120305');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const cx = w * 0.5;
        const cy = h * 0.52;

        // Blazing beat-pumping golden glory core
        const gloryR = Math.max(w, h) * (0.56 + beat * 0.26);
        const glory = ctx.createRadialGradient(cx, cy, 0, cx, cy, gloryR);
        glory.addColorStop(0, `rgba(255, 255, 230, ${0.65 + beat * 0.35})`);
        glory.addColorStop(0.22, `rgba(253, 204, 48, ${0.52 + beat * 0.38})`);
        glory.addColorStop(0.52, `rgba(249, 115, 22, ${0.34 + beat * 0.28})`);
        glory.addColorStop(0.82, `rgba(220, 38, 38, ${0.18 + beat * 0.14})`);
        glory.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glory;
        ctx.fillRect(0, 0, w, h);

        // 12 Spinning blazing golden victory rays flashing on beat
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2 + t * 0.28;
          const spread = 0.075 + beat * 0.04;
          const rayGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.86);
          const alpha = 0.16 + beat * 0.28;
          rayGrad.addColorStop(0, `rgba(255, 250, 210, ${Math.min(0.9, alpha * 1.9)})`);
          rayGrad.addColorStop(0.45, `rgba(251, 146, 60, ${alpha})`);
          rayGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, Math.max(w, h) * 0.88, ang - spread, ang + spread);
          ctx.closePath();
          ctx.fill();
        }

        // Expanding golden 3D shockwave rings on beat
        for (let r = 0; r < 2; r++) {
          const phase = ((beatFrac + r * 0.5) % 1 + 1) % 1;
          const ringR = Math.max(0.5, phase * Math.max(w, h) * 0.68);
          const ringAlpha = Math.pow(1 - phase, 1.5) * 0.85;
          ctx.strokeStyle = `rgba(254, 240, 138, ${ringAlpha})`;
          ctx.lineWidth = Math.max(1.8, (5.5 * (1 - phase) + 1.2) * (w / 1000));
          ctx.beginPath();
          ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Rapid roaring fire-gold embers flying upward!
        for (const p of particles) {
          p.y += p.vy * (2.8 + beat * 2.4);
          p.x += Math.sin(t * 2.8 + p.phase) * 0.0012;
          if (p.y < -0.05) {
            p.y = 1.05;
            p.x = Math.random();
          }
          const life = Math.sin(Math.max(0, Math.min(1, p.y)) * Math.PI);
          const sz = Math.max(1.4, p.r * (1.2 + beat * 0.6) * (w / 560));
          const rad = ctx.createRadialGradient(p.x * w, p.y * h, 0, p.x * w, p.y * h, sz * 3.4);
          rad.addColorStop(0, `rgba(255, 252, 220, ${Math.min(1, life * 1.1)})`);
          rad.addColorStop(0.35, `rgba(251, 191, 36, ${life * 0.85})`);
          rad.addColorStop(0.75, `rgba(249, 115, 22, ${life * 0.4})`);
          rad.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.fillStyle = rad;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, sz * 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === '3d-worship-waves') {
        // Vibrant glowing 3D sanctuary horizon wave
        const beat = Math.pow(1 - ((t * 116) / 60) % 1, 3.2);
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#050c24');
        bg.addColorStop(0.46, '#132766');
        bg.addColorStop(0.68, '#17387a');
        bg.addColorStop(1, '#05091a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Bright radiant volumetric horizon glow with subtle beat pulse
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const horizonY = h * 0.46;
        const hGlow = ctx.createRadialGradient(
          w * (0.5 + Math.sin(t * 0.35) * 0.08),
          horizonY,
          0,
          w * 0.5,
          horizonY,
          Math.max(w, h) * (0.72 + beat * 0.12)
        );
        hGlow.addColorStop(0, `rgba(255, 232, 150, ${0.52 + beat * 0.25})`);
        hGlow.addColorStop(0.28, `rgba(56, 205, 255, ${0.38 + beat * 0.2})`);
        hGlow.addColorStop(0.62, `rgba(129, 140, 248, ${0.22 + beat * 0.1})`);
        hGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = hGlow;
        ctx.fillRect(0, 0, w, h);

        // 3D perspective undulating luminous wave mesh
        const rows = isPreview ? 12 : 20;
        const cols = isPreview ? 18 : 34;
        const focal = Math.min(w, h) * 0.92;
        const camY = 0.58;

        for (let r = rows - 1; r >= 0; r--) {
          const z = 0.75 + (r / rows) * 4.4;
          const depthRatio = 1 - r / rows; // 1 = closest, 0 = horizon
          const lineAlpha = 0.22 + depthRatio * 0.65;
          const isGoldenRibbon = r % 3 === 0;

          ctx.beginPath();
          const pts: { sx: number; sy: number; crest: number }[] = [];
          for (let c = 0; c <= cols; c++) {
            const x3 = ((c / cols) - 0.5) * 6.8;
            const wave =
              (Math.sin(x3 * 1.15 + t * 1.65 + z * 0.65) * 0.25 +
                Math.cos(x3 * 0.62 - t * 1.15 + z * 1.1) * 0.16) *
              (1 + beat * 0.32);
            const y3 = camY - wave;
            const scale = focal / z;
            const sx = w * 0.5 + x3 * scale;
            const sy = horizonY + y3 * scale * 0.58;
            pts.push({ sx, sy, crest: wave });
            if (c === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }

          ctx.strokeStyle = isGoldenRibbon
            ? `rgba(255, 222, 120, ${Math.min(1, lineAlpha * (0.92 + beat * 0.25))})`
            : `rgba(56, 220, 255, ${Math.min(1, lineAlpha * (0.88 + beat * 0.25))})`;
          ctx.lineWidth = Math.max(1.0, (1.2 + depthRatio * 2.2) * (w / 1000));
          ctx.stroke();

          // Glowing 3D light nodes along wave crests
          for (let c = 0; c < pts.length; c += isPreview ? 2 : 1) {
            const pt = pts[c];
            if (pt.sx < -20 || pt.sx > w + 20 || pt.sy < -20 || pt.sy > h + 20) continue;
            const nodeR = Math.max(1.0, (1.3 + depthRatio * 2.8 + Math.max(0, pt.crest) * 2.4) * (w / 1050));
            ctx.fillStyle = isGoldenRibbon
              ? `rgba(255, 245, 190, ${Math.min(1, lineAlpha)})`
              : `rgba(165, 243, 255, ${Math.min(1, lineAlpha * 0.95)})`;
            ctx.beginPath();
            ctx.arc(pt.sx, pt.sy, nodeR, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Upper atmospheric 3D drifting glow motes
        for (const s of stars3D) {
          s.z -= 0.0085;
          if (s.z < 0.25) s.z = 3.0;
          const sx = w * 0.5 + (s.x / s.z) * w * 0.42;
          const sy = h * 0.42 + (s.y / s.z) * h * 0.36;
          if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
          const prox = Math.max(0, 1 - s.z / 3.0);
          const rad = Math.max(0.9, s.size * prox * (w / 580));
          ctx.fillStyle =
            s.hue === 40
              ? `rgba(255, 236, 165, ${prox * 0.95})`
              : `rgba(125, 236, 255, ${prox * 0.85})`;
          ctx.beginPath();
          ctx.arc(sx, sy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === '3d-glory-tunnel') {
        // Bright energetic violet-gold 3D cathedral tunnel with beat pulse
        const beat = Math.pow(1 - ((t * 120) / 60) % 1, 3.0);
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
        bg.addColorStop(0, '#441a75');
        bg.addColorStop(0.45, '#1d0b42');
        bg.addColorStop(1, '#070312');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const cx = w * (0.5 + Math.sin(t * 0.4) * 0.045);
        const cy = h * (0.5 + Math.cos(t * 0.35) * 0.035);

        // Radiant vanishing-point glory burst pulsing on beat
        const coreGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * (0.58 + beat * 0.18));
        coreGlow.addColorStop(0, `rgba(255, 252, 225, ${0.65 + beat * 0.32})`);
        coreGlow.addColorStop(0.22, `rgba(255, 192, 68, ${0.44 + beat * 0.3})`);
        coreGlow.addColorStop(0.55, `rgba(168, 85, 247, ${0.24 + beat * 0.16})`);
        coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = coreGlow;
        ctx.fillRect(0, 0, w, h);

        // Volumetric rays radiating from the 3D tunnel center
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2 + t * 0.18;
          const spread = 0.08 + beat * 0.025 + (i % 2) * 0.03;
          const rayGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.76);
          const pulse = 0.12 + beat * 0.16 + 0.06 * Math.sin(t * 1.4 + i * 1.4);
          rayGrad.addColorStop(0, `rgba(255, 232, 150, ${Math.min(0.85, pulse * 2.0)})`);
          rayGrad.addColorStop(0.55, `rgba(216, 130, 255, ${pulse * 0.9})`);
          rayGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, Math.max(w, h) * 0.78, ang - spread, ang + spread);
          ctx.closePath();
          ctx.fill();
        }

        // 3D perspective rotating glowing octagonal rings flying briskly toward the viewer
        const ringCount = isPreview ? 10 : 15;
        const sides = 8;
        const maxZ = 4.2;
        const speed = 0.82;

        for (let i = 0; i < ringCount; i++) {
          const rawZ = ((i / ringCount) * maxZ - ((t * speed) % maxZ) + maxZ) % maxZ;
          const z = Math.max(0.18, rawZ);
          const prox = Math.max(0, 1 - z / maxZ);
          const fade = Math.sin(prox * Math.PI);
          const radius = ((Math.min(w, h) * 0.58) / z) * (1 + beat * 0.09);
          const rot = t * 0.25 + z * 0.22;

          ctx.beginPath();
          for (let s = 0; s <= sides; s++) {
            const a = rot + (s / sides) * Math.PI * 2;
            const px = cx + Math.cos(a) * radius * 1.18;
            const py = cy + Math.sin(a) * radius * 0.84;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();

          const isWarm = i % 2 === 0;
          ctx.strokeStyle = isWarm
            ? `rgba(255, 214, 102, ${Math.min(1, fade * (0.78 + beat * 0.35))})`
            : `rgba(192, 132, 252, ${Math.min(1, fade * (0.72 + beat * 0.35))})`;
          ctx.lineWidth = Math.max(1.2, (1.6 + prox * 4.4 + beat * 1.4) * (w / 1000));
          ctx.stroke();

          // Corner spark highlights on each 3D ring vertex
          for (let s = 0; s < sides; s++) {
            const a = rot + (s / sides) * Math.PI * 2;
            const px = cx + Math.cos(a) * radius * 1.18;
            const py = cy + Math.sin(a) * radius * 0.84;
            if (px < -15 || px > w + 15 || py < -15 || py > h + 15) continue;
            ctx.fillStyle = `rgba(255, 248, 210, ${Math.min(1, fade * (0.92 + beat * 0.25))})`;
            ctx.beginPath();
            ctx.arc(px, py, Math.max(1.2, (1.5 + prox * 2.8) * (w / 1000)), 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 3D streaking light particles flying out of the tunnel
        for (const s of stars3D) {
          s.z -= 0.02 + beat * 0.018;
          if (s.z < 0.18) {
            s.z = 3.0;
            s.x = (Math.random() - 0.5) * 2.2;
            s.y = (Math.random() - 0.5) * 1.5;
          }
          const sx = cx + (s.x / s.z) * w * 0.38;
          const sy = cy + (s.y / s.z) * h * 0.38;
          if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
          const prox = Math.max(0, 1 - s.z / 3.0);
          ctx.fillStyle = `rgba(255, 240, 185, ${Math.min(1, prox * 0.95)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(1.0, s.size * prox * (w / 580)), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === '3d-sacred-prism') {
        // Bright vibrant sapphire-magenta crystal prism stage
        const beat = Math.pow(1 - ((t * 118) / 60) % 1, 3.0);
        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#100729');
        bg.addColorStop(0.5, '#341266');
        bg.addColorStop(1, '#120b38');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Bright diagonal glowing prism light bands pulsing with beat
        const bandColors = [
          `rgba(192, 102, 255, ${0.32 + beat * 0.22})`,
          `rgba(244, 92, 178, ${0.28 + beat * 0.22})`,
          `rgba(253, 210, 70, ${0.28 + beat * 0.22})`,
          `rgba(56, 210, 255, ${0.28 + beat * 0.2})`,
        ];
        for (let i = 0; i < 4; i++) {
          const offset = Math.sin(t * 0.55 + i * 1.5) * w * 0.14;
          const bx = w * (0.2 + i * 0.22) + offset;
          const grad = ctx.createLinearGradient(bx - w * 0.18, 0, bx + w * 0.18, h);
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(0.5, bandColors[i]);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(bx - w * 0.25, 0);
          ctx.lineTo(bx + w * 0.08, 0);
          ctx.lineTo(bx + w * 0.34, h);
          ctx.lineTo(bx + w * 0.01, h);
          ctx.closePath();
          ctx.fill();
        }

        // True 3D rotating crystal octahedron prisms with bright glowing facets
        const baseVerts: [number, number, number][] = [
          [0, 1.35, 0],
          [0, -1.35, 0],
          [1, 0, 0],
          [-1, 0, 0],
          [0, 0, 1],
          [0, 0, -1],
        ];
        const faces: [number, number, number][] = [
          [0, 2, 4],
          [0, 4, 3],
          [0, 3, 5],
          [0, 5, 2],
          [1, 4, 2],
          [1, 3, 4],
          [1, 5, 3],
          [1, 2, 5],
        ];

        for (const pr of prisms3D) {
          const ax = t * pr.rotSpeedX * 1.8 + pr.phase;
          const ay = t * pr.rotSpeedY * 1.8 + pr.phase * 0.7;
          const cosX = Math.cos(ax);
          const sinX = Math.sin(ax);
          const cosY = Math.cos(ay);
          const sinY = Math.sin(ay);

          const driftX = pr.x + Math.sin(t * 0.4 + pr.phase) * 0.14;
          const driftY = pr.y + Math.cos(t * 0.45 + pr.phase) * 0.1;
          const persp = Math.min(w, h) * 0.64;
          const cx = w * 0.5 + (driftX / pr.z) * persp;
          const cy = h * 0.5 + (driftY / pr.z) * persp;
          const rad = ((pr.scale * persp) / pr.z) * (1 + beat * 0.12);
          const depthAlpha = Math.max(0.24, 1 - pr.z / 3.4);

          const projected = baseVerts.map(([vx, vy, vz]) => {
            const x1 = vx * cosY - vz * sinY;
            const z1 = vx * sinY + vz * cosY;
            const y2 = vy * cosX - z1 * sinX;
            const z2 = vy * sinX + z1 * cosX;
            const s = 1 / (2.6 - z2 * 0.35);
            return { x: cx + x1 * rad * s * 2.1, y: cy + y2 * rad * s * 2.1, z: z2 };
          });

          for (const [a, b, c] of faces) {
            const pa = projected[a];
            const pb = projected[b];
            const pc = projected[c];
            const avgZ = (pa.z + pb.z + pc.z) / 3;
            const facetLight = (0.09 + Math.max(0, (avgZ + 0.8) / 1.8) * 0.24 * depthAlpha) * (1 + beat * 0.45);

            ctx.beginPath();
            ctx.moveTo(pa.x, pa.y);
            ctx.lineTo(pb.x, pb.y);
            ctx.lineTo(pc.x, pc.y);
            ctx.closePath();

            ctx.fillStyle = `hsla(${pr.hue}, 95%, 72%, ${Math.min(0.65, facetLight)})`;
            ctx.fill();
            ctx.strokeStyle = `hsla(${pr.hue}, 100%, 86%, ${Math.min(0.95, depthAlpha * (0.55 + beat * 0.35))})`;
            ctx.lineWidth = Math.max(0.9, (w / 1050) * depthAlpha * 1.7);
            ctx.stroke();
          }
        }

        // Sparkling foreground light motes
        for (const s of stars3D) {
          const sx = w * 0.5 + (s.x / s.z) * w * 0.45 + Math.sin(t * 0.8 + s.phase) * 16;
          const sy = h * 0.5 + (s.y / s.z) * h * 0.45 + Math.cos(t * 0.7 + s.phase) * 12;
          if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
          const tw = 0.45 + 0.55 * Math.sin(t * 3.5 + s.phase);
          ctx.fillStyle = `rgba(255, 245, 215, ${Math.min(1, tw * (0.75 + beat * 0.35))})`;
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(1.0, s.size * (w / 820)), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === '3d-stage-rays') {
        // Bright modern worship concert stage spotlights with beat pulse
        const beat = Math.pow(1 - ((t * 122) / 60) % 1, 3.0);
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#07112b');
        bg.addColorStop(0.55, '#132863');
        bg.addColorStop(1, '#1e140c');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Floor atmospheric golden-blue reflection horizon pulsing on beat
        const floorGlow = ctx.createRadialGradient(
          w * 0.5,
          h * 0.92,
          0,
          w * 0.5,
          h * 0.92,
          Math.max(w, h) * (0.76 + beat * 0.14)
        );
        floorGlow.addColorStop(0, `rgba(253, 212, 72, ${0.46 + beat * 0.32})`);
        floorGlow.addColorStop(0.42, `rgba(56, 189, 248, ${0.32 + beat * 0.2})`);
        floorGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = floorGlow;
        ctx.fillRect(0, 0, w, h);

        // 5 Bright Volumetric 3D stage truss spotlights sweeping energetically
        const spots = [
          { x: 0.14, baseAngle: 0.32, sway: 0.18, speed: 0.72, color: 'rgba(56, 205, 255,' },
          { x: 0.32, baseAngle: 0.14, sway: 0.16, speed: 0.62, color: 'rgba(253, 204, 56,' },
          { x: 0.5, baseAngle: 0.0, sway: 0.14, speed: 0.5, color: 'rgba(255, 246, 200,' },
          { x: 0.68, baseAngle: -0.14, sway: 0.16, speed: 0.64, color: 'rgba(253, 204, 56,' },
          { x: 0.86, baseAngle: -0.32, sway: 0.18, speed: 0.75, color: 'rgba(96, 185, 255,' },
        ];

        for (let i = 0; i < spots.length; i++) {
          const sp = spots[i];
          const originX = w * sp.x;
          const originY = -h * 0.04;
          const angle = sp.baseAngle + Math.sin(t * sp.speed + i * 1.4) * sp.sway;
          const beamW = w * (0.14 + beat * 0.03);

          // Bright lamp source flare at top truss
          const flare = ctx.createRadialGradient(originX, h * 0.02, 0, originX, h * 0.02, w * (0.14 + beat * 0.04));
          flare.addColorStop(0, 'rgba(255, 255, 245, 0.92)');
          flare.addColorStop(0.35, `${sp.color} ${0.46 + beat * 0.25})`);
          flare.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = flare;
          ctx.fillRect(originX - w * 0.18, 0, w * 0.36, w * 0.2);

          // Sweeping volumetric cone
          ctx.save();
          ctx.translate(originX, originY);
          ctx.rotate(angle);
          const coneGrad = ctx.createLinearGradient(0, 0, 0, h * 1.35);
          const intensity = 0.24 + beat * 0.2 + 0.08 * Math.sin(t * 1.3 + i * 2.1);
          coneGrad.addColorStop(0, `${sp.color} ${Math.min(0.9, intensity * 1.65)})`);
          coneGrad.addColorStop(0.55, `${sp.color} ${intensity * 0.72})`);
          coneGrad.addColorStop(1, `${sp.color} 0)`);
          ctx.fillStyle = coneGrad;
          ctx.beginPath();
          ctx.moveTo(-beamW * 0.13, 0);
          ctx.lineTo(beamW * 0.13, 0);
          ctx.lineTo(beamW * 1.48, h * 1.35);
          ctx.lineTo(-beamW * 1.48, h * 1.35);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // 3D depth-drifting glowing haze particles
        for (const s of stars3D) {
          s.z -= 0.011;
          if (s.z < 0.25) {
            s.z = 3.0;
            s.x = (Math.random() - 0.5) * 2.4;
            s.y = (Math.random() - 0.5) * 1.5;
          }
          const sx = w * 0.5 + (s.x / s.z) * w * 0.44;
          const sy = h * 0.52 + (s.y / s.z) * h * 0.42;
          if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
          const prox = Math.max(0, 1 - s.z / 3.0);
          ctx.fillStyle =
            s.hue === 40
              ? `rgba(255, 236, 165, ${prox * 0.92})`
              : `rgba(147, 226, 255, ${prox * 0.84})`;
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(1.0, s.size * prox * (w / 580)), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === 'golden-rays') {
        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#130b04');
        bg.addColorStop(0.5, '#2b1908');
        bg.addColorStop(1, '#0e0703');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Warm sanctuary glow top center-left
        const gx = w * (0.35 + Math.sin(t * 0.25) * 0.12);
        const gy = h * 0.1;
        const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, Math.max(w, h) * 0.85);
        glow.addColorStop(0, 'rgba(255, 214, 128, 0.42)');
        glow.addColorStop(0.35, 'rgba(217, 138, 43, 0.22)');
        glow.addColorStop(1, 'rgba(18, 10, 4, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);

        // Volumetric sunbeams
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < 6; i++) {
          const angle = -0.35 + i * 0.16 + Math.sin(t * 0.22 + i * 1.1) * 0.05;
          const beamWidth = w * (0.08 + (i % 3) * 0.035);
          ctx.save();
          ctx.translate(gx, -h * 0.15);
          ctx.rotate(angle);
          const beamGrad = ctx.createLinearGradient(0, 0, 0, h * 1.5);
          const intensity = 0.07 + 0.045 * Math.sin(t * 0.45 + i * 1.7);
          beamGrad.addColorStop(0, `rgba(255, 224, 150, ${intensity * 1.6})`);
          beamGrad.addColorStop(0.5, `rgba(240, 170, 68, ${intensity})`);
          beamGrad.addColorStop(1, 'rgba(240, 170, 68, 0)');
          ctx.fillStyle = beamGrad;
          ctx.beginPath();
          ctx.moveTo(-beamWidth * 0.25, 0);
          ctx.lineTo(beamWidth * 0.25, 0);
          ctx.lineTo(beamWidth * 1.4, h * 1.5);
          ctx.lineTo(-beamWidth * 1.4, h * 1.5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Golden floating dust motes
        for (const p of particles) {
          p.x += p.vx + Math.sin(t * 0.6 + p.phase) * 0.00018;
          p.y += p.vy * 0.7;
          if (p.y < -0.05) {
            p.y = 1.05;
            p.x = Math.random();
          }
          if (p.x < -0.05) p.x = 1.05;
          if (p.x > 1.05) p.x = -0.05;

          const shimmer = 0.4 + 0.6 * Math.sin(t * 1.8 + p.phase);
          const radius = p.r * (w / 700);
          ctx.fillStyle = `rgba(255, 226, 154, ${p.alpha * shimmer * 0.75})`;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, Math.max(0.8, radius), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === 'aurora-worship') {
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#040b18');
        bg.addColorStop(0.55, '#091a33');
        bg.addColorStop(1, '#050814');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const ribbons = [
          { color: 'rgba(16, 185, 165, 0.22)', yBase: 0.35, amp: 0.12, freq: 2.1, speed: 0.32 },
          { color: 'rgba(56, 189, 248, 0.2)', yBase: 0.48, amp: 0.14, freq: 1.7, speed: -0.26 },
          { color: 'rgba(139, 92, 246, 0.22)', yBase: 0.58, amp: 0.11, freq: 2.5, speed: 0.21 },
          { color: 'rgba(99, 102, 241, 0.18)', yBase: 0.42, amp: 0.16, freq: 1.3, speed: 0.18 },
        ];

        for (const r of ribbons) {
          ctx.beginPath();
          const steps = 28;
          for (let i = 0; i <= steps; i++) {
            const nx = i / steps;
            const wave =
              Math.sin(nx * Math.PI * r.freq + t * r.speed) * r.amp +
              Math.cos(nx * Math.PI * (r.freq * 0.6) - t * r.speed * 0.8) * (r.amp * 0.5);
            const y = (r.yBase + wave) * h;
            if (i === 0) ctx.moveTo(0, y);
            else ctx.lineTo(nx * w, y);
          }
          ctx.lineTo(w, h);
          ctx.lineTo(0, h);
          ctx.closePath();

          const grad = ctx.createLinearGradient(0, h * 0.12, 0, h * 0.92);
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(0.35, r.color);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.fill();
        }

        // Subtle starlight
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          const twinkle = 0.25 + 0.75 * Math.abs(Math.sin(t * 1.1 + p.phase));
          ctx.fillStyle = `rgba(215, 244, 255, ${twinkle * 0.45})`;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h * 0.7, Math.max(0.6, p.r * 0.45), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === 'celestial-nebula') {
        ctx.fillStyle = '#050512';
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const clouds = [
          { x: 0.28 + Math.sin(t * 0.16) * 0.1, y: 0.36 + Math.cos(t * 0.14) * 0.08, r: 0.52, c: 'rgba(99, 44, 179, 0.36)' },
          { x: 0.72 + Math.cos(t * 0.13) * 0.12, y: 0.58 + Math.sin(t * 0.17) * 0.09, r: 0.55, c: 'rgba(37, 99, 235, 0.32)' },
          { x: 0.5 + Math.sin(t * 0.11 + 2) * 0.14, y: 0.45 + Math.cos(t * 0.15 + 1) * 0.1, r: 0.42, c: 'rgba(190, 56, 134, 0.24)' },
        ];
        for (const c of clouds) {
          const rad = ctx.createRadialGradient(c.x * w, c.y * h, 0, c.x * w, c.y * h, Math.max(w, h) * c.r);
          rad.addColorStop(0, c.c);
          rad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = rad;
          ctx.fillRect(0, 0, w, h);
        }

        for (const p of particles) {
          p.x += p.vx * 0.2;
          p.y += p.vy * 0.15;
          if (p.y < 0) p.y = 1;
          if (p.x < 0) p.x = 1;
          if (p.x > 1) p.x = 0;

          const twinkle = 0.3 + 0.7 * Math.sin(t * 2.1 + p.phase);
          ctx.fillStyle = `rgba(235, 240, 255, ${p.alpha * twinkle})`;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, Math.max(0.6, p.r * (w / 1000)), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === 'sacred-embers') {
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#100507');
        bg.addColorStop(0.6, '#290b0b');
        bg.addColorStop(1, '#4a160c');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const fireGlow = ctx.createRadialGradient(
          w * (0.5 + Math.sin(t * 0.35) * 0.1),
          h * 1.05,
          0,
          w * 0.5,
          h * 0.9,
          Math.max(w, h) * 0.75
        );
        fireGlow.addColorStop(0, 'rgba(255, 140, 52, 0.45)');
        fireGlow.addColorStop(0.45, 'rgba(185, 45, 24, 0.22)');
        fireGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = fireGlow;
        ctx.fillRect(0, 0, w, h);

        for (const p of particles) {
          p.y += p.vy * 1.45;
          p.x += Math.sin(t * 1.2 + p.phase) * 0.00065;
          if (p.y < -0.05) {
            p.y = 1.05;
            p.x = Math.random();
          }
          const lifeAlpha = Math.sin(Math.max(0, Math.min(1, p.y)) * Math.PI);
          const size = Math.max(1, p.r * (w / 620));
          const rad = ctx.createRadialGradient(p.x * w, p.y * h, 0, p.x * w, p.y * h, size * 3.2);
          rad.addColorStop(0, `rgba(255, 232, 165, ${p.alpha * lifeAlpha})`);
          rad.addColorStop(0.4, `rgba(255, 118, 36, ${p.alpha * lifeAlpha * 0.65})`);
          rad.addColorStop(1, 'rgba(255, 70, 10, 0)');
          ctx.fillStyle = rad;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, size * 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === 'living-waters') {
        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#03101d');
        bg.addColorStop(0.5, '#072a45');
        bg.addColorStop(1, '#041a2e');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let layer = 0; layer < 7; layer++) {
          ctx.beginPath();
          const yOffset = (0.16 + layer * 0.12) * h;
          const amp = h * (0.025 + (layer % 3) * 0.015);
          for (let i = 0; i <= 32; i++) {
            const nx = i / 32;
            const y =
              yOffset +
              Math.sin(nx * Math.PI * (2 + layer * 0.35) + t * (0.45 + layer * 0.08) + layer) * amp +
              Math.cos(nx * Math.PI * 1.5 - t * 0.35) * (amp * 0.45);
            if (i === 0) ctx.moveTo(0, y);
            else ctx.lineTo(nx * w, y);
          }
          ctx.lineTo(w, h);
          ctx.lineTo(0, h);
          ctx.closePath();

          const g = ctx.createLinearGradient(0, yOffset - amp, 0, yOffset + h * 0.25);
          g.addColorStop(0, `rgba(56, 189, 248, ${0.11 + (layer % 2) * 0.05})`);
          g.addColorStop(0.4, `rgba(20, 184, 166, 0.06)`);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fill();
        }

        // Top soft moonlight reflection
        const moon = ctx.createRadialGradient(w * 0.5, 0, 0, w * 0.5, 0, Math.max(w, h) * 0.7);
        moon.addColorStop(0, 'rgba(186, 230, 253, 0.24)');
        moon.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = moon;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      } else if (presetId === 'heavenly-bokeh') {
        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#140b20');
        bg.addColorStop(0.5, '#2b1433');
        bg.addColorStop(1, '#181024');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const palette = [
          'rgba(251, 191, 120, ',
          'rgba(244, 143, 177, ',
          'rgba(196, 181, 253, ',
          'rgba(255, 243, 214, ',
        ];

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (const orb of bokehOrbs) {
          orb.x += orb.vx;
          orb.y += orb.vy;
          if (orb.x < -0.15) orb.x = 1.15;
          if (orb.x > 1.15) orb.x = -0.15;
          if (orb.y < -0.15) orb.y = 1.15;
          if (orb.y > 1.15) orb.y = -0.15;

          const pulse = 0.08 + 0.09 * Math.sin(t * 0.7 + orb.phase);
          const radPx = orb.radius * Math.min(w, h);
          const cx = orb.x * w;
          const cy = orb.y * h;
          const grad = ctx.createRadialGradient(cx, cy, radPx * 0.1, cx, cy, radPx);
          const base = palette[orb.colorIndex];
          grad.addColorStop(0, `${base}${pulse * 1.4})`);
          grad.addColorStop(0.65, `${base}${pulse * 0.9})`);
          grad.addColorStop(1, `${base}0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy, radPx, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === 'cross-radiance') {
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#090918');
        bg.addColorStop(0.55, '#1d1636');
        bg.addColorStop(1, '#2f1c18');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'screen';

        const cx = w * 0.5;
        const cy = h * 0.44;
        const pulse = 1 + Math.sin(t * 0.6) * 0.06;

        // Soft radiant halo
        const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.52 * pulse);
        halo.addColorStop(0, 'rgba(255, 224, 163, 0.32)');
        halo.addColorStop(0.32, 'rgba(217, 139, 67, 0.15)');
        halo.addColorStop(0.7, 'rgba(110, 72, 165, 0.08)');
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, w, h);

        // Subtle luminous vertical & horizontal cross beams
        const vGrad = ctx.createLinearGradient(cx, 0, cx, h);
        vGrad.addColorStop(0, 'rgba(255, 232, 180, 0)');
        vGrad.addColorStop(0.44, 'rgba(255, 232, 180, 0.24)');
        vGrad.addColorStop(1, 'rgba(255, 196, 120, 0)');
        ctx.fillStyle = vGrad;
        const vWidth = Math.max(6, w * 0.018);
        ctx.fillRect(cx - vWidth / 2, h * 0.08, vWidth, h * 0.84);

        const hGrad = ctx.createLinearGradient(w * 0.15, cy, w * 0.85, cy);
        hGrad.addColorStop(0, 'rgba(255, 232, 180, 0)');
        hGrad.addColorStop(0.5, 'rgba(255, 232, 180, 0.22)');
        hGrad.addColorStop(1, 'rgba(255, 232, 180, 0)');
        ctx.fillStyle = hGrad;
        const hThick = Math.max(5, h * 0.022);
        ctx.fillRect(w * 0.22, cy - hThick / 2, w * 0.56, hThick);

        // Soft drifting light particles
        for (const p of particles) {
          p.y += p.vy * 0.5;
          if (p.y < -0.05) {
            p.y = 1.05;
            p.x = Math.random();
          }
          const alpha = p.alpha * (0.35 + 0.65 * Math.sin(t * 1.4 + p.phase));
          ctx.fillStyle = `rgba(255, 228, 175, ${alpha * 0.55})`;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, Math.max(0.8, p.r * (w / 850)), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else {
        // midnight-grace
        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#070b14');
        bg.addColorStop(0.5, '#0f1b2e');
        bg.addColorStop(1, '#08101d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const orb1 = ctx.createRadialGradient(
          w * (0.25 + Math.sin(t * 0.18) * 0.12),
          h * (0.3 + Math.cos(t * 0.15) * 0.1),
          0,
          w * 0.3,
          h * 0.3,
          Math.max(w, h) * 0.65
        );
        orb1.addColorStop(0, 'rgba(56, 107, 192, 0.26)');
        orb1.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = orb1;
        ctx.fillRect(0, 0, w, h);

        const orb2 = ctx.createRadialGradient(
          w * (0.78 + Math.cos(t * 0.2) * 0.1),
          h * (0.72 + Math.sin(t * 0.16) * 0.1),
          0,
          w * 0.75,
          h * 0.75,
          Math.max(w, h) * 0.6
        );
        orb2.addColorStop(0, 'rgba(99, 102, 241, 0.2)');
        orb2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = orb2;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
    };
  }, [presetId, isPreview]);

  if (presetId === 'custom-video' && customUrl) {
    return (
      <video
        key={customUrl}
        src={customUrl}
        autoPlay
        loop
        muted
        playsInline
        className={`absolute inset-0 h-full w-full object-cover ${className}`}
      />
    );
  }

  if (presetId === 'custom-image' && customUrl) {
    return (
      <div className={`absolute inset-0 overflow-hidden bg-black ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={customUrl}
          alt="Worship background"
          className="h-full w-full object-cover animate-ken-burns"
        />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      className={`absolute inset-0 h-full w-full block ${className}`}
    />
  );
};
