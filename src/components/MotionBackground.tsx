'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { BACKGROUND_PRESETS, BackgroundPresetId, extractYouTubeId } from '@/types/worship';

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
  const presetMeta = useMemo(
    () => BACKGROUND_PRESETS.find((b) => b.id === presetId),
    [presetId]
  );
  const builtinVideoUrl = presetMeta?.videoUrl;
  const activeYoutubeId = useMemo(() => {
    if (presetMeta?.youtubeId) return presetMeta.youtubeId;
    if ((presetId === 'custom-video' || presetId === 'custom-image') && customUrl) {
      return extractYouTubeId(customUrl);
    }
    return null;
  }, [presetMeta?.youtubeId, presetId, customUrl]);

  useEffect(() => {
    if (presetId === 'custom-image' || presetId === 'custom-video' || builtinVideoUrl || activeYoutubeId) return;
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

      if (presetId === 'jpcc-kinetic-prism') {
        // JPCC Worship / Modern Stadium LED Wall: kinetic racing neon light bars, 124 BPM bass pulse & anamorphic lens streaks
        const bpm = 124;
        const beatPhase = (t * (bpm / 60)) % 1;
        const kick = Math.pow(1 - beatPhase, 3.2); // crisp musical downbeat thump
        const swell = 0.5 + 0.5 * Math.sin(t * 2.6);

        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#03081c');
        bg.addColorStop(0.45, '#0b1e4d');
        bg.addColorStop(0.82, '#112a6b');
        bg.addColorStop(1, '#040a1f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const cx = w * 0.5;
        const cy = h * 0.5;

        // Center stadium LED core bloom synced to upbeat groove
        const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * (0.62 + kick * 0.14));
        core.addColorStop(0, `rgba(224, 247, 255, ${0.34 + kick * 0.24})`);
        core.addColorStop(0.26, `rgba(14, 165, 233, ${0.32 + kick * 0.16})`);
        core.addColorStop(0.58, `rgba(37, 99, 235, ${0.22 + swell * 0.08})`);
        core.addColorStop(0.85, 'rgba(245, 158, 11, 0.1)');
        core.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = core;
        ctx.fillRect(0, 0, w, h);

        // Racing diagonal kinetic LED chevrons / prism light bars (classic JPCC praise motion)
        const barCount = isPreview ? 10 : 18;
        for (let i = 0; i < barCount; i++) {
          const lane = ((i / barCount + t * 0.22) % 1) * 1.6 - 0.3;
          const xPos = lane * w;
          const bw = w * (0.025 + (i % 3) * 0.018);
          const alpha = (0.14 + kick * 0.14) * (0.55 + 0.45 * Math.sin(t * 3.1 + i));
          const isGold = i % 4 === 0;
          const isCyan = i % 2 === 0;
          const grad = ctx.createLinearGradient(xPos, 0, xPos + w * 0.24, h);
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(
            0.5,
            isGold
              ? `rgba(251, 191, 36, ${alpha * 1.15})`
              : isCyan
              ? `rgba(56, 189, 248, ${alpha * 1.2})`
              : `rgba(99, 102, 241, ${alpha})`
          );
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(xPos, 0);
          ctx.lineTo(xPos + bw, 0);
          ctx.lineTo(xPos + bw + w * 0.22, h);
          ctx.lineTo(xPos + w * 0.22, h);
          ctx.closePath();
          ctx.fill();
        }

        // Expanding kinetic diamond pulse frames flying outward on beat
        const ringCount = isPreview ? 4 : 6;
        for (let i = 0; i < ringCount; i++) {
          const p = (i / ringCount + t * 0.38) % 1;
          const fade = Math.sin(p * Math.PI);
          const rx = w * (0.08 + p * 0.68);
          const ry = h * (0.1 + p * 0.72);
          ctx.strokeStyle =
            i % 2 === 0
              ? `rgba(56, 210, 255, ${fade * (0.42 + kick * 0.3)})`
              : `rgba(253, 224, 71, ${fade * (0.34 + kick * 0.24)})`;
          ctx.lineWidth = Math.max(1.2, (1.5 + p * 2.8) * (w / 950));
          ctx.beginPath();
          ctx.moveTo(cx, cy - ry);
          ctx.lineTo(cx + rx, cy);
          ctx.lineTo(cx, cy + ry);
          ctx.lineTo(cx - rx, cy);
          ctx.closePath();
          ctx.stroke();
        }

        // Sharp horizontal anamorphic concert flare streak
        const streakH = h * (0.045 + kick * 0.035);
        const streak = ctx.createLinearGradient(0, cy - streakH, 0, cy + streakH);
        streak.addColorStop(0, 'rgba(0,0,0,0)');
        streak.addColorStop(0.5, `rgba(186, 230, 253, ${0.22 + kick * 0.26})`);
        streak.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = streak;
        ctx.fillRect(0, cy - streakH, w, streakH * 2);

        // Fast kinetic forward-flying stardust sparks
        for (const s of stars3D) {
          s.z -= 0.024 + kick * 0.012;
          if (s.z < 0.2) {
            s.z = 3.0;
            s.x = (Math.random() - 0.5) * 2.4;
            s.y = (Math.random() - 0.5) * 1.6;
          }
          const sx = cx + (s.x / s.z) * w * 0.45;
          const sy = cy + (s.y / s.z) * h * 0.42;
          if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
          const prox = Math.max(0, 1 - s.z / 3.0);
          ctx.fillStyle =
            s.hue === 40
              ? `rgba(254, 240, 138, ${prox * 0.92})`
              : `rgba(125, 211, 252, ${prox * 0.92})`;
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(1.1, s.size * prox * (w / 560)), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === 'jpcc-arena-pulse') {
        // Arena Celebration — JPCC / Hillsong Conference stadium LED wall with pulsing concentric halos & sweeping magenta-violet-gold concert beams
        const bpm = 126;
        const beatPhase = (t * (bpm / 60)) % 1;
        const kick = Math.pow(1 - beatPhase, 3.0);

        const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
        bg.addColorStop(0, '#3b0d6e');
        bg.addColorStop(0.45, '#1d0b4a');
        bg.addColorStop(1, '#080317');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const cx = w * (0.5 + Math.sin(t * 0.45) * 0.05);
        const cy = h * (0.48 + Math.cos(t * 0.38) * 0.04);

        // Vibrant magenta + royal indigo + gold concert haze
        const haze = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * (0.64 + kick * 0.14));
        haze.addColorStop(0, `rgba(255, 245, 225, ${0.42 + kick * 0.24})`);
        haze.addColorStop(0.24, `rgba(236, 72, 153, ${0.34 + kick * 0.16})`);
        haze.addColorStop(0.55, `rgba(139, 92, 246, ${0.26 + kick * 0.1})`);
        haze.addColorStop(0.84, 'rgba(251, 191, 36, 0.12)');
        haze.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = haze;
        ctx.fillRect(0, 0, w, h);

        // 8 Dynamic stadium spotlight fans rotating smoothly in celebration
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + t * 0.28;
          const spread = 0.08 + (i % 2) * 0.035;
          const alpha = 0.11 + kick * 0.09 + 0.04 * Math.sin(t * 2.2 + i);
          const rayGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.85);
          rayGrad.addColorStop(0, `rgba(255, 250, 230, ${alpha * 1.7})`);
          rayGrad.addColorStop(
            0.48,
            i % 3 === 0
              ? `rgba(244, 114, 182, ${alpha})`
              : i % 3 === 1
              ? `rgba(167, 139, 250, ${alpha})`
              : `rgba(251, 191, 36, ${alpha})`
          );
          rayGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, Math.max(w, h) * 0.88, ang - spread, ang + spread);
          ctx.closePath();
          ctx.fill();
        }

        // Pulsing LED concert halo rings expanding outward on the beat
        const halos = isPreview ? 5 : 8;
        for (let i = 0; i < halos; i++) {
          const p = (i / halos + t * 0.34) % 1;
          const fade = Math.sin(p * Math.PI);
          const radius = Math.max(w, h) * (0.06 + p * 0.68);
          ctx.strokeStyle =
            i % 3 === 0
              ? `rgba(244, 114, 182, ${fade * (0.48 + kick * 0.28)})`
              : i % 3 === 1
              ? `rgba(253, 224, 71, ${fade * (0.38 + kick * 0.24)})`
              : `rgba(167, 139, 250, ${fade * (0.44 + kick * 0.22)})`;
          ctx.lineWidth = Math.max(1.4, (1.8 + p * 4.0) * (w / 960));
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Joyful rising golden & pink celebration sparks
        for (const p of particles) {
          p.y += p.vy * 2.25;
          p.x += Math.sin(t * 2.1 + p.phase) * 0.00085;
          if (p.y < -0.05) {
            p.y = 1.05;
            p.x = Math.random();
          }
          const tw = 0.5 + 0.5 * Math.sin(t * 4.0 + p.phase);
          const r = Math.max(1.1, p.r * (w / 560));
          ctx.fillStyle =
            p.hue > 120
              ? `rgba(251, 207, 232, ${tw * 0.9})`
              : `rgba(254, 240, 138, ${tw * 0.92})`;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === 'jpcc-electric-bars') {
        // Praise Equalizer — modern JPCC Youth / upbeat Sunday vertical LED light pillars dancing musically with stage floor reflection
        const bpm = 128;
        const beatPhase = (t * (bpm / 60)) % 1;
        const kick = Math.pow(1 - beatPhase, 3.0);

        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#02081a');
        bg.addColorStop(0.55, '#081b44');
        bg.addColorStop(0.75, '#0d265c');
        bg.addColorStop(1, '#020612');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const floorY = h * 0.72;

        // Luminous horizon wash behind LED columns
        const wash = ctx.createRadialGradient(
          w * 0.5,
          floorY,
          0,
          w * 0.5,
          floorY,
          Math.max(w, h) * (0.65 + kick * 0.1)
        );
        wash.addColorStop(0, `rgba(56, 189, 248, ${0.42 + kick * 0.2})`);
        wash.addColorStop(0.45, `rgba(124, 58, 237, ${0.26 + kick * 0.1})`);
        wash.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = wash;
        ctx.fillRect(0, 0, w, h);

        // Vertical glowing LED equalizer light pillars moving in rhythmic praise waves
        const cols = isPreview ? 18 : 30;
        const gap = w / cols;
        for (let i = 0; i < cols; i++) {
          const norm = i / (cols - 1);
          const centerWeight = 1 - Math.abs(norm - 0.5) * 0.85;
          const wave =
            0.35 +
            0.32 * Math.sin(t * 4.4 + i * 0.55) +
            0.22 * Math.cos(t * 2.9 - i * 0.85) +
            kick * 0.28;
          const barH = Math.max(h * 0.08, h * 0.58 * centerWeight * Math.min(1.15, Math.max(0.18, wave)));
          const bx = i * gap + gap * 0.18;
          const bw = gap * 0.64;

          const topColor =
            i % 4 === 0
              ? 'rgba(253, 224, 71,'
              : i % 3 === 0
              ? 'rgba(192, 132, 252,'
              : 'rgba(56, 220, 255,';

          // Main upward LED pillar
          const pGrad = ctx.createLinearGradient(bx, floorY - barH, bx, floorY);
          pGrad.addColorStop(0, `${topColor} ${0.78 + kick * 0.2})`);
          pGrad.addColorStop(0.45, `${topColor} 0.32)`);
          pGrad.addColorStop(1, `${topColor} 0.08)`);
          ctx.fillStyle = pGrad;
          ctx.fillRect(bx, floorY - barH, bw, barH);

          // Bright LED cap bar at top of pillar
          ctx.fillStyle = `rgba(255, 255, 255, ${0.75 + kick * 0.22})`;
          ctx.fillRect(bx, floorY - barH - 2, bw, Math.max(2, h * 0.008));

          // Soft mirror reflection on glossy concert stage floor
          const refH = barH * 0.42;
          const rGrad = ctx.createLinearGradient(bx, floorY, bx, floorY + refH);
          rGrad.addColorStop(0, `${topColor} 0.24)`);
          rGrad.addColorStop(1, `${topColor} 0)`);
          ctx.fillStyle = rGrad;
          ctx.fillRect(bx, floorY + 2, bw, refH);
        }

        // Crisp glowing stage floor horizon line
        const lineGrad = ctx.createLinearGradient(0, floorY, w, floorY);
        lineGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        lineGrad.addColorStop(0.5, `rgba(224, 242, 254, ${0.55 + kick * 0.35})`);
        lineGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = lineGrad;
        ctx.fillRect(0, floorY - 1, w, 2.5);

        // Rising joyful sparkles
        for (const p of particles) {
          p.y += p.vy * 1.95;
          p.x += Math.sin(t * 1.8 + p.phase) * 0.0006;
          if (p.y < -0.05) {
            p.y = 1.05;
            p.x = Math.random();
          }
          const tw = 0.45 + 0.55 * Math.sin(t * 3.6 + p.phase);
          ctx.fillStyle = `rgba(186, 243, 255, ${tw * 0.85})`;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, Math.max(1.0, p.r * (w / 620)), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === 'jpcc-victory-flare') {
        // Victory Anthem — triumphant crimson-orange-gold stadium praise sunburst with dynamic sweeping flares & joyful embers
        const bpm = 122;
        const beatPhase = (t * (bpm / 60)) % 1;
        const kick = Math.pow(1 - beatPhase, 3.0);

        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#1a0612');
        bg.addColorStop(0.45, '#591029');
        bg.addColorStop(0.78, '#9a3412');
        bg.addColorStop(1, '#1c0907');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const cx = w * (0.5 + Math.sin(t * 0.4) * 0.08);
        const cy = h * 0.48;

        // Bright golden victory sunburst core
        const sun = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * (0.62 + kick * 0.14));
        sun.addColorStop(0, `rgba(255, 252, 232, ${0.56 + kick * 0.24})`);
        sun.addColorStop(0.24, `rgba(253, 224, 71, ${0.42 + kick * 0.16})`);
        sun.addColorStop(0.55, `rgba(249, 115, 22, ${0.28 + kick * 0.1})`);
        sun.addColorStop(0.84, 'rgba(225, 29, 72, 0.15)');
        sun.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sun;
        ctx.fillRect(0, 0, w, h);

        // 14 Crisp triumphant sunburst beams rotating energetically
        for (let i = 0; i < 14; i++) {
          const ang = (i / 14) * Math.PI * 2 + t * 0.22;
          const spread = 0.065 + (i % 2) * 0.028;
          const alpha = 0.1 + kick * 0.08 + 0.04 * Math.sin(t * 2.1 + i);
          const rayGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.88);
          rayGrad.addColorStop(0, `rgba(255, 250, 215, ${alpha * 1.8})`);
          rayGrad.addColorStop(
            0.5,
            i % 2 === 0 ? `rgba(251, 191, 36, ${alpha})` : `rgba(251, 113, 133, ${alpha})`
          );
          rayGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, Math.max(w, h) * 0.9, ang - spread, ang + spread);
          ctx.closePath();
          ctx.fill();
        }

        // Dynamic horizontal golden-white anamorphic concert streak
        const streakH = h * (0.06 + kick * 0.04);
        const streak = ctx.createLinearGradient(0, cy - streakH, 0, cy + streakH);
        streak.addColorStop(0, 'rgba(0,0,0,0)');
        streak.addColorStop(0.5, `rgba(254, 243, 199, ${0.24 + kick * 0.24})`);
        streak.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = streak;
        ctx.fillRect(0, cy - streakH, w, streakH * 2);

        // Celebratory rising gold-coral sparks
        for (const p of particles) {
          p.y += p.vy * 2.35;
          p.x += Math.sin(t * 2.2 + p.phase) * 0.00095;
          if (p.y < -0.05) {
            p.y = 1.05;
            p.x = Math.random();
          }
          const life = Math.sin(Math.max(0, Math.min(1, p.y)) * Math.PI);
          const sz = Math.max(1.2, p.r * (w / 560));
          ctx.fillStyle =
            p.hue > 120
              ? `rgba(254, 240, 138, ${Math.min(1, life * 0.95)})`
              : `rgba(253, 164, 175, ${Math.min(1, life * 0.88)})`;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, sz, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === 'praise-pulse-3d') {
        // Authentic CMG-style upbeat church praise: vibrant electric blue + purple + radiant gold rays, 3D flowing ribbons & joyful rising bokeh
        const groove = 0.5 + 0.5 * Math.sin(t * 2.8); // smooth musical swell, zero harsh strobe!
        const shimmer = 0.5 + 0.5 * Math.sin(t * 5.6 + 0.8);

        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#09143d');
        bg.addColorStop(0.42, '#1d2b7a');
        bg.addColorStop(0.75, '#431b73');
        bg.addColorStop(1, '#120d36');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const cx = w * (0.5 + Math.sin(t * 0.35) * 0.08);
        const cy = h * (0.44 + Math.cos(t * 0.28) * 0.05);

        // Warm radiant heavenly glow + anamorphic church lens flare
        const coreGlow = ctx.createRadialGradient(
          cx,
          cy,
          0,
          cx,
          cy,
          Math.max(w, h) * (0.62 + groove * 0.1)
        );
        coreGlow.addColorStop(0, `rgba(255, 248, 214, ${0.46 + groove * 0.16})`);
        coreGlow.addColorStop(0.24, `rgba(251, 191, 36, ${0.32 + groove * 0.12})`);
        coreGlow.addColorStop(0.52, `rgba(56, 189, 248, ${0.26 + groove * 0.1})`);
        coreGlow.addColorStop(0.8, 'rgba(168, 85, 247, 0.16)');
        coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = coreGlow;
        ctx.fillRect(0, 0, w, h);

        // Horizontal anamorphic worship flare streak
        const flareH = h * (0.11 + groove * 0.03);
        const anamorphic = ctx.createLinearGradient(0, cy - flareH, 0, cy + flareH);
        anamorphic.addColorStop(0, 'rgba(0,0,0,0)');
        anamorphic.addColorStop(0.5, `rgba(186, 238, 255, ${0.2 + groove * 0.12})`);
        anamorphic.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = anamorphic;
        ctx.fillRect(0, cy - flareH, w, flareH * 2);

        // 10 Smooth sweeping volumetric celebration rays (graceful church motion)
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * Math.PI * 2 + t * 0.16;
          const spread = 0.09 + (i % 2) * 0.04;
          const rayGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.85);
          const alpha = 0.1 + 0.07 * Math.sin(t * 1.4 + i * 1.2) + groove * 0.05;
          const color =
            i % 3 === 0
              ? `rgba(253, 224, 71, ${alpha})`
              : i % 3 === 1
              ? `rgba(56, 205, 255, ${alpha})`
              : `rgba(192, 132, 252, ${alpha})`;
          rayGrad.addColorStop(0, `rgba(255, 252, 232, ${alpha * 1.5})`);
          rayGrad.addColorStop(0.5, color);
          rayGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, Math.max(w, h) * 0.86, ang - spread, ang + spread);
          ctx.closePath();
          ctx.fill();
        }

        // Flowing luminous 3D celebration ribbons gliding brightly across the canvas
        const ribbonConfigs = [
          { yBase: 0.34, amp: 0.12, speed: 1.15, freq: 1.8, color: 'rgba(56, 210, 255, 0.24)' },
          { yBase: 0.52, amp: 0.14, speed: -0.95, freq: 1.5, color: 'rgba(251, 191, 36, 0.22)' },
          { yBase: 0.66, amp: 0.11, speed: 0.85, freq: 2.1, color: 'rgba(192, 132, 252, 0.24)' },
        ];
        for (const rb of ribbonConfigs) {
          ctx.beginPath();
          const steps = 28;
          for (let i = 0; i <= steps; i++) {
            const nx = i / steps;
            const y =
              (rb.yBase +
                Math.sin(nx * Math.PI * rb.freq + t * rb.speed) * rb.amp +
                Math.cos(nx * Math.PI * 1.2 - t * rb.speed * 0.7) * (rb.amp * 0.45)) *
              h;
            if (i === 0) ctx.moveTo(0, y);
            else ctx.lineTo(nx * w, y);
          }
          ctx.strokeStyle = rb.color;
          ctx.lineWidth = Math.max(12, h * (0.09 + groove * 0.025));
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        // Soft glowing floating bokeh circles (classic church praise warmth)
        const praisePalette = [
          'rgba(254, 240, 138, ',
          'rgba(103, 232, 249, ',
          'rgba(216, 180, 254, ',
          'rgba(255, 255, 255, ',
        ];
        for (const orb of bokehOrbs) {
          orb.x += orb.vx * 2.2;
          orb.y -= Math.abs(orb.vy) * 1.8 + 0.00025;
          if (orb.y < -0.15) {
            orb.y = 1.15;
            orb.x = Math.random();
          }
          if (orb.x < -0.15) orb.x = 1.15;
          if (orb.x > 1.15) orb.x = -0.15;

          const radPx = orb.radius * Math.min(w, h) * (0.68 + groove * 0.08);
          const ox = orb.x * w;
          const oy = orb.y * h;
          const alpha = 0.09 + 0.07 * Math.sin(t * 1.8 + orb.phase) + shimmer * 0.03;
          const bGrad = ctx.createRadialGradient(ox, oy, radPx * 0.1, ox, oy, radPx);
          const base = praisePalette[orb.colorIndex];
          bGrad.addColorStop(0, `${base}${alpha * 1.5})`);
          bGrad.addColorStop(0.65, `${base}${alpha * 0.75})`);
          bGrad.addColorStop(1, `${base}0)`);
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.arc(ox, oy, Math.max(1, radPx), 0, Math.PI * 2);
          ctx.fill();
        }

        // Joyful sparkling upward-rising golden & cyan stardust particles
        for (const p of particles) {
          p.y += p.vy * 1.65;
          p.x += Math.sin(t * 1.4 + p.phase) * 0.00055;
          if (p.y < -0.05) {
            p.y = 1.05;
            p.x = Math.random();
          }
          const tw = 0.45 + 0.55 * Math.sin(t * 3.2 + p.phase);
          const rad = Math.max(1.0, p.r * (w / 620));
          ctx.fillStyle =
            p.hue > 120
              ? `rgba(186, 243, 255, ${tw * 0.85})`
              : `rgba(255, 240, 175, ${tw * 0.9})`;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === 'praise-stage-strobe') {
        // Modern church praise stage lighting (Hillsong / JPCC style): bright golden & royal blue beams, warm haze & sparkling celebration dust
        const groove = 0.5 + 0.5 * Math.sin(t * 2.4);

        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#071230');
        bg.addColorStop(0.48, '#142c6b');
        bg.addColorStop(0.82, '#2b2048');
        bg.addColorStop(1, '#1a1118');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Warm stage golden-amber glow rising smoothly from horizon
        const stageGlow = ctx.createRadialGradient(
          w * 0.5,
          h * 0.9,
          0,
          w * 0.5,
          h * 0.86,
          Math.max(w, h) * (0.72 + groove * 0.08)
        );
        stageGlow.addColorStop(0, `rgba(254, 215, 102, ${0.42 + groove * 0.14})`);
        stageGlow.addColorStop(0.38, `rgba(56, 189, 248, ${0.26 + groove * 0.08})`);
        stageGlow.addColorStop(0.7, 'rgba(139, 92, 246, 0.14)');
        stageGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = stageGlow;
        ctx.fillRect(0, 0, w, h);

        // 6 Smoothly sweeping church auditorium spotlights (warm gold, sky blue, soft white — zero harsh disco blink!)
        const beams = [
          { x: 0.1, base: 0.34, sway: 0.16, speed: 0.72, color: 'rgba(56, 205, 255,' },
          { x: 0.26, base: 0.18, sway: 0.15, speed: 0.62, color: 'rgba(253, 210, 80,' },
          { x: 0.42, base: 0.05, sway: 0.13, speed: 0.55, color: 'rgba(255, 246, 212,' },
          { x: 0.58, base: -0.05, sway: 0.13, speed: 0.58, color: 'rgba(255, 246, 212,' },
          { x: 0.74, base: -0.18, sway: 0.15, speed: 0.64, color: 'rgba(253, 210, 80,' },
          { x: 0.9, base: -0.34, sway: 0.16, speed: 0.75, color: 'rgba(56, 205, 255,' },
        ];

        for (let i = 0; i < beams.length; i++) {
          const b = beams[i];
          const ox = w * b.x;
          const oy = -h * 0.03;
          const angle = b.base + Math.sin(t * b.speed + i * 1.1) * b.sway;
          const beamPulse = 0.5 + 0.5 * Math.sin(t * 1.9 + i * 0.9);
          const power = 0.2 + beamPulse * 0.12 + groove * 0.06;
          const beamW = w * 0.125;

          // Bright ceiling truss lamp flare
          const flareR = w * (0.11 + beamPulse * 0.025);
          const flare = ctx.createRadialGradient(ox, h * 0.02, 0, ox, h * 0.02, flareR);
          flare.addColorStop(0, 'rgba(255, 253, 240, 0.88)');
          flare.addColorStop(0.35, `${b.color} ${Math.min(0.75, power * 1.4)})`);
          flare.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = flare;
          ctx.fillRect(ox - flareR, 0, flareR * 2, flareR * 1.4);

          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(angle);
          const cone = ctx.createLinearGradient(0, 0, 0, h * 1.35);
          cone.addColorStop(0, `${b.color} ${Math.min(0.75, power * 1.55)})`);
          cone.addColorStop(0.55, `${b.color} ${power * 0.68})`);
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

        // Luminous floating golden & cyan bokeh dots drifting through the stage lights
        for (const orb of bokehOrbs) {
          orb.x += orb.vx * 1.5;
          orb.y -= Math.abs(orb.vy) * 1.2 + 0.00018;
          if (orb.y < -0.12) {
            orb.y = 1.12;
            orb.x = Math.random();
          }
          const radPx = orb.radius * Math.min(w, h) * 0.45;
          const ox = orb.x * w;
          const oy = orb.y * h;
          const alpha = 0.07 + 0.06 * Math.sin(t * 1.6 + orb.phase);
          const bGrad = ctx.createRadialGradient(ox, oy, 0, ox, oy, radPx);
          const c = orb.colorIndex % 2 === 0 ? 'rgba(255, 226, 138, ' : 'rgba(125, 211, 252, ';
          bGrad.addColorStop(0, `${c}${alpha * 1.6})`);
          bGrad.addColorStop(0.6, `${c}${alpha * 0.7})`);
          bGrad.addColorStop(1, `${c}0)`);
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.arc(ox, oy, Math.max(1, radPx), 0, Math.PI * 2);
          ctx.fill();
        }

        // Rising joyful golden-white sparkles
        for (const p of particles) {
          p.y += p.vy * 1.75;
          p.x += Math.sin(t * 1.5 + p.phase) * 0.0006;
          if (p.y < -0.05) {
            p.y = 1.05;
            p.x = Math.random();
          }
          const tw = 0.5 + 0.5 * Math.sin(t * 3.0 + p.phase);
          const r = Math.max(1.0, p.r * (w / 620));
          ctx.fillStyle =
            p.hue > 120
              ? `rgba(186, 238, 255, ${tw * 0.8})`
              : `rgba(255, 238, 168, ${tw * 0.88})`;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === 'praise-eq-waves') {
        // Fresh vibrant youth/Sunday church praise: bright teal + violet + pink glowing 3D silk waves & rising light particles
        const groove = 0.5 + 0.5 * Math.sin(t * 2.5);

        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#071436');
        bg.addColorStop(0.42, '#0f385e');
        bg.addColorStop(0.75, '#3b166e');
        bg.addColorStop(1, '#120b2e');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const horizonY = h * 0.48;

        // Bright radiant teal-magenta-gold horizon aurora glow
        const sunGlow = ctx.createRadialGradient(
          w * (0.5 + Math.sin(t * 0.4) * 0.1),
          horizonY,
          0,
          w * 0.5,
          horizonY,
          Math.max(w, h) * (0.68 + groove * 0.09)
        );
        sunGlow.addColorStop(0, `rgba(255, 248, 220, ${0.44 + groove * 0.14})`);
        sunGlow.addColorStop(0.26, `rgba(45, 212, 191, ${0.34 + groove * 0.12})`);
        sunGlow.addColorStop(0.56, `rgba(236, 72, 153, ${0.24 + groove * 0.1})`);
        sunGlow.addColorStop(0.84, 'rgba(99, 102, 241, 0.16)');
        sunGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = sunGlow;
        ctx.fillRect(0, 0, w, h);

        // Soft diagonal sweeping church light shafts
        for (let i = 0; i < 4; i++) {
          const bx = w * (0.15 + i * 0.24) + Math.sin(t * 0.5 + i * 1.4) * w * 0.08;
          const sGrad = ctx.createLinearGradient(bx - w * 0.16, 0, bx + w * 0.16, h);
          const col =
            i % 2 === 0
              ? `rgba(45, 212, 191, ${0.14 + groove * 0.06})`
              : `rgba(244, 114, 182, ${0.13 + groove * 0.06})`;
          sGrad.addColorStop(0, 'rgba(0,0,0,0)');
          sGrad.addColorStop(0.5, col);
          sGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = sGrad;
          ctx.beginPath();
          ctx.moveTo(bx - w * 0.2, 0);
          ctx.lineTo(bx + w * 0.06, 0);
          ctx.lineTo(bx + w * 0.28, h);
          ctx.lineTo(bx + w * 0.02, h);
          ctx.closePath();
          ctx.fill();
        }

        // Smooth flowing 3D glowing luminous wave mesh (joyful & energetic, never harsh)
        const rows = isPreview ? 12 : 20;
        const cols = isPreview ? 20 : 34;
        const focal = Math.min(w, h) * 0.92;
        const camY = 0.56;

        for (let r = rows - 1; r >= 0; r--) {
          const z = 0.72 + (r / rows) * 4.2;
          const depthRatio = Math.max(0, 1 - r / rows);
          const lineAlpha = 0.2 + depthRatio * 0.62;
          const isTeal = r % 3 === 0;
          const isPink = r % 3 === 1;

          ctx.beginPath();
          for (let c = 0; c <= cols; c++) {
            const x3 = (c / cols - 0.5) * 7.0;
            const wave =
              (Math.sin(x3 * 1.25 + t * 1.9 + z * 0.75) * 0.22 +
                Math.cos(x3 * 0.75 - t * 1.4 + z * 1.1) * 0.14) *
              (1 + groove * 0.22);
            const y3 = camY - wave;
            const scale = focal / z;
            const sx = w * 0.5 + x3 * scale;
            const sy = horizonY + y3 * scale * 0.56;
            if (c === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }

          ctx.strokeStyle = isTeal
            ? `rgba(94, 234, 212, ${Math.min(0.95, lineAlpha * 0.95)})`
            : isPink
            ? `rgba(244, 143, 197, ${Math.min(0.92, lineAlpha * 0.88)})`
            : `rgba(196, 181, 253, ${Math.min(0.92, lineAlpha * 0.88)})`;
          ctx.lineWidth = Math.max(1.0, (1.3 + depthRatio * 2.4) * (w / 1000));
          ctx.stroke();
        }

        // Lively glowing 3D drifting light sparkles
        for (const s of stars3D) {
          s.z -= 0.011;
          if (s.z < 0.25) s.z = 3.0;
          const sx = w * 0.5 + (s.x / s.z) * w * 0.44;
          const sy = horizonY + (s.y / s.z) * h * 0.38;
          if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
          const prox = Math.max(0, 1 - s.z / 3.0);
          ctx.fillStyle =
            s.hue === 40
              ? `rgba(255, 240, 185, ${prox * 0.9})`
              : `rgba(153, 246, 228, ${prox * 0.88})`;
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(1.0, s.size * prox * (w / 600)), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === 'praise-fire-glory') {
        // Authentic glorious golden-amber church sunburst praise (warm, bright, triumphant — smooth rhythmic swell!)
        const groove = 0.5 + 0.5 * Math.sin(t * 2.3);

        const bg = ctx.createRadialGradient(w * 0.5, h * 0.52, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.88);
        bg.addColorStop(0, '#692409');
        bg.addColorStop(0.45, '#3b1109');
        bg.addColorStop(1, '#140505');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const cx = w * (0.5 + Math.sin(t * 0.3) * 0.06);
        const cy = h * 0.48;

        // Radiant warm golden-sun glory halo with smooth musical breathing
        const gloryR = Math.max(w, h) * (0.58 + groove * 0.1);
        const glory = ctx.createRadialGradient(cx, cy, 0, cx, cy, gloryR);
        glory.addColorStop(0, `rgba(255, 250, 220, ${0.56 + groove * 0.16})`);
        glory.addColorStop(0.24, `rgba(253, 200, 56, ${0.44 + groove * 0.14})`);
        glory.addColorStop(0.55, `rgba(249, 115, 22, ${0.28 + groove * 0.1})`);
        glory.addColorStop(0.84, 'rgba(185, 28, 28, 0.14)');
        glory.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glory;
        ctx.fillRect(0, 0, w, h);

        // 12 Graceful volumetric golden sunburst rays rotating smoothly
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2 + t * 0.14;
          const spread = 0.085 + (i % 2) * 0.03;
          const rayGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.86);
          const alpha = 0.11 + 0.06 * Math.sin(t * 1.4 + i * 1.1) + groove * 0.05;
          rayGrad.addColorStop(0, `rgba(255, 248, 205, ${alpha * 1.7})`);
          rayGrad.addColorStop(0.48, `rgba(251, 158, 52, ${alpha})`);
          rayGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, Math.max(w, h) * 0.88, ang - spread, ang + spread);
          ctx.closePath();
          ctx.fill();
        }

        // Warm glowing bokeh circles floating joyfully upward
        for (const orb of bokehOrbs) {
          orb.x += orb.vx * 1.4;
          orb.y -= Math.abs(orb.vy) * 1.5 + 0.0002;
          if (orb.y < -0.14) {
            orb.y = 1.14;
            orb.x = Math.random();
          }
          const radPx = orb.radius * Math.min(w, h) * 0.55;
          const ox = orb.x * w;
          const oy = orb.y * h;
          const alpha = 0.08 + 0.06 * Math.sin(t * 1.5 + orb.phase);
          const bGrad = ctx.createRadialGradient(ox, oy, 0, ox, oy, radPx);
          bGrad.addColorStop(0, `rgba(255, 232, 148, ${alpha * 1.5})`);
          bGrad.addColorStop(0.55, `rgba(251, 146, 60, ${alpha * 0.7})`);
          bGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.arc(ox, oy, Math.max(1, radPx), 0, Math.PI * 2);
          ctx.fill();
        }

        // Lively rising golden embers & sparks of revival joy
        for (const p of particles) {
          p.y += p.vy * 1.85;
          p.x += Math.sin(t * 1.6 + p.phase) * 0.00075;
          if (p.y < -0.05) {
            p.y = 1.05;
            p.x = Math.random();
          }
          const life = Math.sin(Math.max(0, Math.min(1, p.y)) * Math.PI);
          const sz = Math.max(1.2, p.r * (w / 580));
          const rad = ctx.createRadialGradient(p.x * w, p.y * h, 0, p.x * w, p.y * h, sz * 3.2);
          rad.addColorStop(0, `rgba(255, 250, 215, ${Math.min(1, life * 1.05)})`);
          rad.addColorStop(0.38, `rgba(251, 191, 36, ${life * 0.8})`);
          rad.addColorStop(0.75, `rgba(249, 115, 22, ${life * 0.36})`);
          rad.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.fillStyle = rad;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, sz * 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === '3d-worship-waves') {
        // Vibrant glowing 3D sanctuary horizon wave (smooth musical swell)
        const beat = 0.5 + 0.5 * Math.sin(t * 2.0);
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#050c24');
        bg.addColorStop(0.46, '#132766');
        bg.addColorStop(0.68, '#17387a');
        bg.addColorStop(1, '#05091a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Bright radiant volumetric horizon glow with smooth swell
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const horizonY = h * 0.46;
        const hGlow = ctx.createRadialGradient(
          w * (0.5 + Math.sin(t * 0.35) * 0.08),
          horizonY,
          0,
          w * 0.5,
          horizonY,
          Math.max(w, h) * (0.72 + beat * 0.07)
        );
        hGlow.addColorStop(0, `rgba(255, 232, 150, ${0.46 + beat * 0.14})`);
        hGlow.addColorStop(0.28, `rgba(56, 205, 255, ${0.34 + beat * 0.12})`);
        hGlow.addColorStop(0.62, `rgba(129, 140, 248, ${0.2 + beat * 0.06})`);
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
          const lineAlpha = 0.22 + depthRatio * 0.62;
          const isGoldenRibbon = r % 3 === 0;

          ctx.beginPath();
          const pts: { sx: number; sy: number; crest: number }[] = [];
          for (let c = 0; c <= cols; c++) {
            const x3 = ((c / cols) - 0.5) * 6.8;
            const wave =
              (Math.sin(x3 * 1.15 + t * 1.35 + z * 0.65) * 0.25 +
                Math.cos(x3 * 0.62 - t * 0.95 + z * 1.1) * 0.16) *
              (1 + beat * 0.14);
            const y3 = camY - wave;
            const scale = focal / z;
            const sx = w * 0.5 + x3 * scale;
            const sy = horizonY + y3 * scale * 0.58;
            pts.push({ sx, sy, crest: wave });
            if (c === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }

          ctx.strokeStyle = isGoldenRibbon
            ? `rgba(255, 222, 120, ${Math.min(1, lineAlpha * (0.88 + beat * 0.12))})`
            : `rgba(56, 220, 255, ${Math.min(1, lineAlpha * (0.84 + beat * 0.12))})`;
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
          s.z -= 0.0075;
          if (s.z < 0.25) s.z = 3.0;
          const sx = w * 0.5 + (s.x / s.z) * w * 0.42;
          const sy = h * 0.42 + (s.y / s.z) * h * 0.36;
          if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
          const prox = Math.max(0, 1 - s.z / 3.0);
          const rad = Math.max(0.9, s.size * prox * (w / 580));
          ctx.fillStyle =
            s.hue === 40
              ? `rgba(255, 236, 165, ${prox * 0.92})`
              : `rgba(125, 236, 255, ${prox * 0.84})`;
          ctx.beginPath();
          ctx.arc(sx, sy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === '3d-glory-tunnel') {
        // Bright luminous violet-gold 3D cathedral tunnel with smooth majestic motion
        const beat = 0.5 + 0.5 * Math.sin(t * 2.1);
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
        bg.addColorStop(0, '#441a75');
        bg.addColorStop(0.45, '#1d0b42');
        bg.addColorStop(1, '#070312');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const cx = w * (0.5 + Math.sin(t * 0.32) * 0.045);
        const cy = h * (0.5 + Math.cos(t * 0.28) * 0.035);

        // Radiant vanishing-point glory burst with smooth warm swell
        const coreGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * (0.58 + beat * 0.08));
        coreGlow.addColorStop(0, `rgba(255, 252, 225, ${0.58 + beat * 0.16})`);
        coreGlow.addColorStop(0.22, `rgba(255, 192, 68, ${0.4 + beat * 0.14})`);
        coreGlow.addColorStop(0.55, `rgba(168, 85, 247, ${0.22 + beat * 0.08})`);
        coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = coreGlow;
        ctx.fillRect(0, 0, w, h);

        // Volumetric rays radiating smoothly from the 3D tunnel center
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2 + t * 0.14;
          const spread = 0.08 + (i % 2) * 0.03;
          const rayGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.76);
          const pulse = 0.12 + beat * 0.06 + 0.05 * Math.sin(t * 1.2 + i * 1.4);
          rayGrad.addColorStop(0, `rgba(255, 232, 150, ${Math.min(0.82, pulse * 1.9)})`);
          rayGrad.addColorStop(0.55, `rgba(216, 130, 255, ${pulse * 0.85})`);
          rayGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, Math.max(w, h) * 0.78, ang - spread, ang + spread);
          ctx.closePath();
          ctx.fill();
        }

        // 3D perspective rotating glowing octagonal rings gliding smoothly toward the viewer
        const ringCount = isPreview ? 10 : 15;
        const sides = 8;
        const maxZ = 4.2;
        const speed = 0.62;

        for (let i = 0; i < ringCount; i++) {
          const rawZ = ((i / ringCount) * maxZ - ((t * speed) % maxZ) + maxZ) % maxZ;
          const z = Math.max(0.18, rawZ);
          const prox = Math.max(0, 1 - z / maxZ);
          const fade = Math.sin(prox * Math.PI);
          const radius = (Math.min(w, h) * 0.58) / z;
          const rot = t * 0.2 + z * 0.22;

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
            ? `rgba(255, 214, 102, ${Math.min(1, fade * (0.76 + beat * 0.15))})`
            : `rgba(192, 132, 252, ${Math.min(1, fade * (0.7 + beat * 0.15))})`;
          ctx.lineWidth = Math.max(1.2, (1.6 + prox * 4.2) * (w / 1000));
          ctx.stroke();

          // Corner spark highlights on each 3D ring vertex
          for (let s = 0; s < sides; s++) {
            const a = rot + (s / sides) * Math.PI * 2;
            const px = cx + Math.cos(a) * radius * 1.18;
            const py = cy + Math.sin(a) * radius * 0.84;
            if (px < -15 || px > w + 15 || py < -15 || py > h + 15) continue;
            ctx.fillStyle = `rgba(255, 248, 210, ${Math.min(1, fade * 0.92)})`;
            ctx.beginPath();
            ctx.arc(px, py, Math.max(1.2, (1.5 + prox * 2.8) * (w / 1000)), 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 3D streaking light particles flying out of the tunnel
        for (const s of stars3D) {
          s.z -= 0.015;
          if (s.z < 0.18) {
            s.z = 3.0;
            s.x = (Math.random() - 0.5) * 2.2;
            s.y = (Math.random() - 0.5) * 1.5;
          }
          const sx = cx + (s.x / s.z) * w * 0.38;
          const sy = cy + (s.y / s.z) * h * 0.38;
          if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
          const prox = Math.max(0, 1 - s.z / 3.0);
          ctx.fillStyle = `rgba(255, 240, 185, ${Math.min(1, prox * 0.92)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(1.0, s.size * prox * (w / 580)), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === '3d-sacred-prism') {
        // Bright vibrant sapphire-magenta crystal prism stage (smooth majestic shimmer)
        const beat = 0.5 + 0.5 * Math.sin(t * 2.0);
        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#100729');
        bg.addColorStop(0.5, '#341266');
        bg.addColorStop(1, '#120b38');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Bright diagonal glowing prism light bands
        const bandColors = [
          `rgba(192, 102, 255, ${0.3 + beat * 0.1})`,
          `rgba(244, 92, 178, ${0.26 + beat * 0.1})`,
          `rgba(253, 210, 70, ${0.26 + beat * 0.1})`,
          `rgba(56, 210, 255, ${0.26 + beat * 0.1})`,
        ];
        for (let i = 0; i < 4; i++) {
          const offset = Math.sin(t * 0.45 + i * 1.5) * w * 0.14;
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
          const ax = t * pr.rotSpeedX * 1.4 + pr.phase;
          const ay = t * pr.rotSpeedY * 1.4 + pr.phase * 0.7;
          const cosX = Math.cos(ax);
          const sinX = Math.sin(ax);
          const cosY = Math.cos(ay);
          const sinY = Math.sin(ay);

          const driftX = pr.x + Math.sin(t * 0.35 + pr.phase) * 0.14;
          const driftY = pr.y + Math.cos(t * 0.38 + pr.phase) * 0.1;
          const persp = Math.min(w, h) * 0.64;
          const cx = w * 0.5 + (driftX / pr.z) * persp;
          const cy = h * 0.5 + (driftY / pr.z) * persp;
          const rad = (pr.scale * persp) / pr.z;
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
            const facetLight = (0.09 + Math.max(0, (avgZ + 0.8) / 1.8) * 0.24 * depthAlpha) * (1 + beat * 0.18);

            ctx.beginPath();
            ctx.moveTo(pa.x, pa.y);
            ctx.lineTo(pb.x, pb.y);
            ctx.lineTo(pc.x, pc.y);
            ctx.closePath();

            ctx.fillStyle = `hsla(${pr.hue}, 95%, 72%, ${Math.min(0.62, facetLight)})`;
            ctx.fill();
            ctx.strokeStyle = `hsla(${pr.hue}, 100%, 86%, ${Math.min(0.92, depthAlpha * (0.55 + beat * 0.15))})`;
            ctx.lineWidth = Math.max(0.9, (w / 1050) * depthAlpha * 1.7);
            ctx.stroke();
          }
        }

        // Sparkling foreground light motes
        for (const s of stars3D) {
          const sx = w * 0.5 + (s.x / s.z) * w * 0.45 + Math.sin(t * 0.65 + s.phase) * 15;
          const sy = h * 0.5 + (s.y / s.z) * h * 0.45 + Math.cos(t * 0.55 + s.phase) * 11;
          if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
          const tw = 0.45 + 0.55 * Math.sin(t * 2.8 + s.phase);
          ctx.fillStyle = `rgba(255, 245, 215, ${Math.min(1, tw * 0.82)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(1.0, s.size * (w / 820)), 0, Math.PI * 2);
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
      } else if (presetId === 'video-vault-ocean') {
        // Sunset Ocean — seamless peaceful sunset over calm shimmering ocean water (100% offline, zero loop jump)
        const horizonY = h * 0.54;
        const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
        sky.addColorStop(0, '#0f172a');
        sky.addColorStop(0.45, '#334155');
        sky.addColorStop(0.82, '#9a3412');
        sky.addColorStop(1, '#fb923c');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, horizonY + 2);

        const sea = ctx.createLinearGradient(0, horizonY, 0, h);
        sea.addColorStop(0, '#431407');
        sea.addColorStop(0.25, '#1e293b');
        sea.addColorStop(1, '#090d16');
        ctx.fillStyle = sea;
        ctx.fillRect(0, horizonY, w, h - horizonY);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const sunX = w * (0.5 + Math.sin(t * 0.14) * 0.04);
        const sunGlow = ctx.createRadialGradient(
          sunX,
          horizonY,
          0,
          sunX,
          horizonY,
          Math.max(w, h) * 0.55
        );
        sunGlow.addColorStop(0, 'rgba(255, 237, 213, 0.52)');
        sunGlow.addColorStop(0.25, 'rgba(251, 146, 60, 0.34)');
        sunGlow.addColorStop(0.6, 'rgba(194, 65, 12, 0.14)');
        sunGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = sunGlow;
        ctx.fillRect(0, 0, w, h);

        // Soft drifting sunset clouds above horizon
        for (let i = 0; i < 6; i++) {
          const cx = ((i * 0.22 + t * 0.008) % 1.3 - 0.15) * w;
          const cy = h * (0.14 + (i % 3) * 0.11);
          const rx = w * (0.18 + (i % 2) * 0.08);
          const ry = h * 0.055;
          const cGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
          cGrad.addColorStop(0, 'rgba(253, 186, 116, 0.13)');
          cGrad.addColorStop(0.55, 'rgba(148, 163, 184, 0.07)');
          cGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(1, ry / rx);
          ctx.fillStyle = cGrad;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Gentle shimmering golden water ripples below horizon
        const rippleRows = isPreview ? 14 : 26;
        for (let r = 0; r < rippleRows; r++) {
          const p = r / rippleRows;
          const y = horizonY + 4 + Math.pow(p, 1.35) * (h - horizonY - 8);
          const sway = Math.sin(t * 0.9 + r * 0.75) * w * (0.012 + p * 0.025);
          const halfW = w * (0.08 + p * 0.24) * (0.82 + 0.18 * Math.sin(t * 1.2 + r));
          const alpha = (0.34 - p * 0.22) * (0.65 + 0.35 * Math.sin(t * 1.6 + r * 1.1));
          const rGrad = ctx.createLinearGradient(sunX + sway - halfW, y, sunX + sway + halfW, y);
          rGrad.addColorStop(0, 'rgba(251, 146, 60, 0)');
          rGrad.addColorStop(0.5, `rgba(255, 224, 178, ${Math.max(0.03, alpha)})`);
          rGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
          ctx.fillStyle = rGrad;
          ctx.fillRect(sunX + sway - halfW, y, halfW * 2, Math.max(1.5, (1.2 + p * 3.2) * (h / 540)));
        }
        ctx.restore();
      } else if (presetId === 'video-hometown-sky') {
        // Twilight Horizon — serene indigo-violet-rose dusk sky with soft breathing clouds & first stars (100% seamless)
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#0f102b');
        sky.addColorStop(0.38, '#312e81');
        sky.addColorStop(0.68, '#7e22ce');
        sky.addColorStop(0.88, '#be185d');
        sky.addColorStop(1, '#1e1b2e');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        // Warm dusk horizon band
        const duskX = w * (0.5 + Math.sin(t * 0.12) * 0.08);
        const duskGlow = ctx.createRadialGradient(
          duskX,
          h * 0.82,
          0,
          duskX,
          h * 0.82,
          Math.max(w, h) * 0.68
        );
        duskGlow.addColorStop(0, 'rgba(253, 164, 175, 0.36)');
        duskGlow.addColorStop(0.35, 'rgba(192, 132, 252, 0.22)');
        duskGlow.addColorStop(0.75, 'rgba(79, 70, 229, 0.08)');
        duskGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = duskGlow;
        ctx.fillRect(0, 0, w, h);

        // Soft drifting twilight cloud layers
        for (let i = 0; i < 7; i++) {
          const cx = ((i * 0.19 + t * 0.006 * (i % 2 === 0 ? 1 : 0.65)) % 1.35 - 0.175) * w;
          const cy = h * (0.28 + (i % 4) * 0.14);
          const rx = w * (0.22 + (i % 3) * 0.07);
          const ry = h * 0.08;
          const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
          grad.addColorStop(0, i % 2 === 0 ? 'rgba(251, 113, 133, 0.14)' : 'rgba(196, 181, 253, 0.12)');
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(1, ry / rx);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Gentle twinkling evening stars in the upper twilight sky
        for (const p of particles) {
          const py = (p.y * 0.62) % 0.62;
          const twinkle = 0.25 + 0.75 * Math.sin(t * 1.3 + p.phase);
          ctx.fillStyle = `rgba(241, 245, 255, ${twinkle * 0.62})`;
          ctx.beginPath();
          ctx.arc(p.x * w, py * h, Math.max(0.7, p.r * 0.65 * (w / 800)), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (presetId === 'video-glass-glare') {
        // Warm Glass Glare — cinematic amber-gold glass refractions & smooth light leaks (100% seamless)
        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#140904');
        bg.addColorStop(0.45, '#3b1808');
        bg.addColorStop(0.8, '#6b2b0a');
        bg.addColorStop(1, '#1c0b05');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        // Soft breathing warm glass prism flares
        const flares = [
          { x: 0.28 + Math.sin(t * 0.24) * 0.12, y: 0.36 + Math.cos(t * 0.19) * 0.08, r: 0.52, c1: 'rgba(254, 215, 170, 0.32)', c2: 'rgba(245, 158, 11, 0.16)' },
          { x: 0.72 + Math.cos(t * 0.21) * 0.12, y: 0.58 + Math.sin(t * 0.17) * 0.1, r: 0.58, c1: 'rgba(253, 186, 116, 0.28)', c2: 'rgba(234, 88, 12, 0.14)' },
          { x: 0.5 + Math.sin(t * 0.15 + 1.4) * 0.14, y: 0.5 + Math.cos(t * 0.16) * 0.08, r: 0.44, c1: 'rgba(252, 165, 165, 0.2)', c2: 'rgba(217, 119, 6, 0.1)' },
        ];
        for (const f of flares) {
          const rad = Math.max(w, h) * f.r;
          const g = ctx.createRadialGradient(f.x * w, f.y * h, 0, f.x * w, f.y * h, rad);
          g.addColorStop(0, f.c1);
          g.addColorStop(0.45, f.c2);
          g.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
        }

        // Diagonal frosted glass light streaks drifting slowly
        for (let i = 0; i < 4; i++) {
          const offset = Math.sin(t * 0.28 + i * 1.6) * w * 0.16;
          const bx = w * (0.18 + i * 0.22) + offset;
          const sGrad = ctx.createLinearGradient(bx - w * 0.12, 0, bx + w * 0.12, h);
          sGrad.addColorStop(0, 'rgba(255, 237, 213, 0)');
          sGrad.addColorStop(0.5, 'rgba(254, 215, 170, 0.11)');
          sGrad.addColorStop(1, 'rgba(255, 237, 213, 0)');
          ctx.fillStyle = sGrad;
          ctx.beginPath();
          ctx.moveTo(bx - w * 0.14, 0);
          ctx.lineTo(bx + w * 0.04, 0);
          ctx.lineTo(bx + w * 0.22, h);
          ctx.lineTo(bx + w * 0.04, h);
          ctx.closePath();
          ctx.fill();
        }

        // Soft warm bokeh orbs
        for (const orb of bokehOrbs) {
          orb.x += orb.vx * 0.7;
          orb.y += orb.vy * 0.6;
          if (orb.x < -0.15) orb.x = 1.15;
          if (orb.x > 1.15) orb.x = -0.15;
          if (orb.y < -0.15) orb.y = 1.15;
          if (orb.y > 1.15) orb.y = -0.15;
          const radPx = orb.radius * Math.min(w, h) * 0.62;
          const alpha = 0.06 + 0.05 * Math.sin(t * 1.1 + orb.phase);
          const bGrad = ctx.createRadialGradient(orb.x * w, orb.y * h, 0, orb.x * w, orb.y * h, radPx);
          bGrad.addColorStop(0, `rgba(255, 237, 213, ${alpha * 1.5})`);
          bGrad.addColorStop(0.6, `rgba(251, 146, 60, ${alpha * 0.6})`);
          bGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.arc(orb.x * w, orb.y * h, Math.max(1, radPx), 0, Math.PI * 2);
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
  }, [presetId, isPreview, builtinVideoUrl, activeYoutubeId]);

  if (activeYoutubeId) {
    const ytEmbedSrc = `https://www.youtube-nocookie.com/embed/${activeYoutubeId}?autoplay=1&mute=1&loop=1&playlist=${activeYoutubeId}&controls=0&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&fs=0&playsinline=1`;
    return (
      <div
        className={`absolute inset-0 overflow-hidden bg-black ${className}`}
        style={{
          backgroundImage: `url(https://i.ytimg.com/vi/${activeYoutubeId}/hqdefault.jpg)`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <iframe
          key={activeYoutubeId}
          src={ytEmbedSrc}
          title="YouTube Worship Background"
          allow="autoplay; encrypted-media; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 h-full w-full scale-[1.38] origin-center pointer-events-none border-0"
        />
      </div>
    );
  }

  if (builtinVideoUrl) {
    return (
      <div
        className={`absolute inset-0 overflow-hidden bg-black ${className}`}
        style={{ background: presetMeta?.previewGradient }}
      >
        <video
          key={builtinVideoUrl}
          src={builtinVideoUrl}
          poster={presetMeta?.thumbnailUrl}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          controlsList="nodownload noplaybackrate nofullscreen"
          style={{ filter: 'brightness(0.98) contrast(1.02)' }}
          className="h-full w-full object-cover pointer-events-none"
        />
      </div>
    );
  }

  if (presetId === 'custom-video' && customUrl) {
    return (
      <video
        key={customUrl}
        src={customUrl}
        autoPlay
        loop
        muted
        playsInline
        disablePictureInPicture
        controlsList="nodownload noplaybackrate nofullscreen"
        style={{ filter: 'brightness(0.98) contrast(1.02)' }}
        className={`absolute inset-0 h-full w-full object-cover pointer-events-none ${className}`}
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
