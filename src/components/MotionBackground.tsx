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

    const startTime = performance.now();

    const draw = (now: number) => {
      const t = (now - startTime) * 0.001;
      const w = width;
      const h = height;

      if (presetId === 'golden-rays') {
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
