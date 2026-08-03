/* ===========================
   Laali Cycle Ring: Hero Component
   Canvas-based organic circular visualization
   =========================== */

import { useRef, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import type { CyclePhase, Prediction } from '@/services/CycleEngine';
import { phaseColor, phaseColors } from '@/styles/phaseColors';
import './CycleRing.css';

interface CycleRingProps {
  dayInCycle: number;
  cycleLength: number;
  periodLength: number;
  phase: CyclePhase;
  prediction: Prediction | null;
  daysUntilNextPeriod: number;
  onLogClick: () => void;
}

// Smooth organic radius wobble using low-frequency sine harmonics
function getOrganicRadius(angle: number, baseRadius: number): number {
  const w1 = Math.sin(angle * 3) * 1.8;
  const w2 = Math.cos(angle * 5 + 0.8) * 0.9;
  const w3 = Math.sin(angle * 2 + 2.1) * 1.1;
  return baseRadius + w1 + w2 + w3;
}

export function CycleRing({
  dayInCycle,
  cycleLength,
  periodLength,
  phase,
  prediction,
  daysUntilNextPeriod,
  onLogClick,
}: CycleRingProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const progressRef = useRef<number>(0);
  const markerPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const getPhaseColor = useCallback((p: CyclePhase): string => {
    return phaseColor(p);
  }, []);

  const draw = useCallback((ctx: CanvasRenderingContext2D, width: number, height: number, animationProgress: number) => {
    const dpr = window.devicePixelRatio || 1;
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(cx, cy) - 24;
    const lineWidth = 12;

    ctx.clearRect(0, 0, width * dpr, height * dpr);
    ctx.save();
    ctx.scale(dpr, dpr);

    const startAngle = -Math.PI / 2; // 12 o'clock
    const fullCircle = Math.PI * 2;
    const steps = 180; // High resolution smooth curve steps

    // Helper to get point on organic ring
    const getRingPoint = (frac: number) => {
      const angle = startAngle + frac * fullCircle;
      const r = getOrganicRadius(angle, radius);
      return {
        x: cx + r * Math.cos(angle),
        y: cy + r * Math.sin(angle),
        angle,
        r,
      };
    };

    // ── 1. Base Ring (Full cycle, soft cream-gray) ──
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const pt = getRingPoint(i / steps);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.closePath();
    ctx.strokeStyle = '#EFE6DB';
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // ── 2. Fertile Window Arc (Apricot) ──
    const safeCycleLength = Math.max(1, Number.isFinite(cycleLength) ? cycleLength : 28);
    const safeDayInCycle = Math.min(safeCycleLength, Math.max(1, Number.isFinite(dayInCycle) ? dayInCycle : 1));
    const elapsedFrac = (safeDayInCycle / safeCycleLength) * animationProgress;
    const strokeArc = (from: number, to: number, color: string) => {
      if (to <= from) return;
      const arcSteps = Math.max(10, Math.ceil((to - from) * steps));
      ctx.beginPath();
      for (let i = 0; i <= arcSteps; i++) {
        const pt = getRingPoint(from + (i / arcSteps) * (to - from));
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    };

    const menstrualEnd = Math.min(periodLength, safeCycleLength);
    const ovulationDay = Math.max(menstrualEnd + 1, safeCycleLength - 14);
    const follicularEnd = Math.max(menstrualEnd, ovulationDay - 1);
    const ovulationEnd = Math.min(safeCycleLength, ovulationDay + 1);
    const phaseSegments: Array<{ phase: CyclePhase; from: number; to: number }> = [
      { phase: 'menstrual', from: 0, to: menstrualEnd / safeCycleLength },
      { phase: 'follicular', from: menstrualEnd / safeCycleLength, to: follicularEnd / safeCycleLength },
      { phase: 'ovulation', from: follicularEnd / safeCycleLength, to: ovulationEnd / safeCycleLength },
      { phase: 'luteal', from: ovulationEnd / safeCycleLength, to: 1 },
    ];

    phaseSegments.forEach(({ phase: segmentPhase, from, to }) => {
      strokeArc(from, Math.min(to, elapsedFrac), phaseColor(segmentPhase));
    });

    // A short, spatially blended stroke makes each phase handoff feel gradual.
    const transitionWidth = 7 / (Math.PI * 2 * radius);
    const blendBoundary = (boundary: number, fromColor: string, toColor: string) => {
      if (elapsedFrac <= boundary) return;
      const from = Math.max(0, boundary - transitionWidth);
      const to = Math.min(elapsedFrac, boundary + transitionWidth);
      if (to <= from) return;
      const startPoint = getRingPoint(from);
      const endPoint = getRingPoint(to);
      const blend = ctx.createLinearGradient(startPoint.x, startPoint.y, endPoint.x, endPoint.y);
      blend.addColorStop(0, fromColor);
      blend.addColorStop(1, toColor);
      const blendSteps = Math.max(3, Math.ceil((to - from) * steps));
      ctx.beginPath();
      for (let i = 0; i <= blendSteps; i++) {
        const point = getRingPoint(from + ((to - from) * i) / blendSteps);
        if (i === 0) ctx.moveTo(point.x, point.y); else ctx.lineTo(point.x, point.y);
      }
      ctx.strokeStyle = blend;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.stroke();
    };
    blendBoundary(menstrualEnd / safeCycleLength, phaseColors.menstrual, phaseColors.follicular);
    blendBoundary(follicularEnd / safeCycleLength, phaseColors.follicular, phaseColors.ovulation);
    blendBoundary(ovulationEnd / safeCycleLength, phaseColors.ovulation, phaseColors.luteal);

    const fertileStartDay = Math.max(1, (safeCycleLength - 14) - 5);
    const fertileEndDay = Math.min(safeCycleLength, (safeCycleLength - 14) + 1);

    const fertileStartFrac = (fertileStartDay - 1) / safeCycleLength;
    const fertileEndFrac = Math.min(fertileEndDay / safeCycleLength, elapsedFrac);

    if (false && fertileEndFrac > fertileStartFrac) {
      const fSteps = Math.max(10, Math.floor((fertileEndFrac - fertileStartFrac) * steps));
      ctx.beginPath();
      for (let i = 0; i <= fSteps; i++) {
        const frac = fertileStartFrac + (i / fSteps) * (fertileEndFrac - fertileStartFrac);
        const pt = getRingPoint(frac);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.strokeStyle = '#F3C89A';
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // ── 3. Period Days Arc (Dusty Rose) ──
    // The continuous elapsed arc above already includes period days. Keep this
    // legacy path dormant so it cannot overpaint the fertile-window segment.
    const periodFrac = 0;
    if (periodFrac > 0) {
      const pSteps = Math.max(10, Math.floor(periodFrac * steps));
      ctx.beginPath();
      for (let i = 0; i <= pSteps; i++) {
        const frac = (i / pSteps) * periodFrac;
        const pt = getRingPoint(frac);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.strokeStyle = '#E8879E';
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // ── 4. Day Dot Markers Around the Ring ──
    for (let day = 1; day <= cycleLength; day++) {
      const frac = (day - 1) / cycleLength;
      const pt = getRingPoint(frac);
      const dotPhase: CyclePhase = day <= menstrualEnd ? 'menstrual'
        : day <= follicularEnd ? 'follicular'
          : day <= ovulationEnd ? 'ovulation' : 'luteal';

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 2, 0, fullCircle);
      ctx.fillStyle = phaseColor(dotPhase);
      ctx.fill();
    }

    // ── 5. Current Day Marker ──
    const currentFrac = (Math.max(1, dayInCycle) - 1) / cycleLength;
    const markerPt = getRingPoint(currentFrac);
    markerPosRef.current = { x: markerPt.x, y: markerPt.y };

    // Outer aura
    ctx.beginPath();
    ctx.arc(markerPt.x, markerPt.y, 11 * animationProgress, 0, fullCircle);
    ctx.fillStyle = getPhaseColor(phase) + '35';
    ctx.fill();

    // Inner filled circle
    ctx.beginPath();
    ctx.arc(markerPt.x, markerPt.y, 6.5 * animationProgress, 0, fullCircle);
    ctx.fillStyle = getPhaseColor(phase);
    ctx.fill();

    // White core dot
    ctx.beginPath();
    ctx.arc(markerPt.x, markerPt.y, 2.5 * animationProgress, 0, fullCircle);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    ctx.restore();
  }, [dayInCycle, cycleLength, periodLength, phase, prediction, daysUntilNextPeriod, getPhaseColor]);

  // Animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    progressRef.current = 0;
    const duration = 600;
    let startTime = 0;

    const animate = (time: number) => {
      const rect = canvas.getBoundingClientRect();
      // A page transition can briefly mount the canvas at zero size. Wait for
      // an actual layout box instead of committing an empty drawing buffer.
      if (rect.width === 0 || rect.height === 0) {
        animRef.current = requestAnimationFrame(animate);
        return;
      }
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }
      if (!startTime) startTime = time;
      const elapsed = time - startTime;
      const t = Math.min(elapsed / duration, 1);
      // Smooth cubic ease out
      const easeOut = 1 - Math.pow(1 - t, 3);
      progressRef.current = easeOut;

      draw(ctx, rect.width, rect.height, progressRef.current);

      if (t < 1) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        // Keep a deterministic final paint even if a resize occurred mid-draw.
        progressRef.current = 1;
        draw(ctx, rect.width, rect.height, 1);
      }
    };

    animRef.current = requestAnimationFrame(animate);

    return () => {
      if (animRef.current) {
        cancelAnimationFrame(animRef.current);
      }
    };
  }, [draw]);

  // Handle Resize
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleResize = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      draw(ctx, rect.width, rect.height, progressRef.current);
    };

    window.addEventListener('resize', handleResize);
    const observer = new ResizeObserver(handleResize);
    observer.observe(canvas);
    return () => {
      window.removeEventListener('resize', handleResize);
      observer.disconnect();
    };
  }, [draw]);

  return (
    <div className="cycle-ring">
      <canvas
        ref={canvasRef}
        className="cycle-ring__canvas"
        aria-label={`Cycle day ${dayInCycle} of ${cycleLength}`}
      />

      {/* Center content overlay */}
      <div className="cycle-ring__center">
        <motion.div
          className="cycle-ring__countdown"
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, type: 'spring', stiffness: 220 }}
        >
          {daysUntilNextPeriod > 0 ? (
            <>
              <span className="cycle-ring__countdown-label">Next period in</span>
              <span className="cycle-ring__countdown-number text-hero">
                {daysUntilNextPeriod}
              </span>
              <span className="cycle-ring__countdown-unit">
                {daysUntilNextPeriod === 1 ? 'day' : 'days'}
              </span>
            </>
          ) : (
            <>
              <span className="cycle-ring__countdown-label">Period day</span>
              <span className="cycle-ring__countdown-number text-hero">
                {dayInCycle}
              </span>
            </>
          )}
        </motion.div>

        <motion.button
          className="cycle-ring__log-btn"
          onClick={onLogClick}
          whileTap={{ scale: 0.92 }}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, type: 'spring' }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Log Today
        </motion.button>
      </div>

      {/* Day counter badge */}
      <motion.div
        className="cycle-ring__day-badge"
        initial={{ opacity: 0, scale: 0 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.4, type: 'spring', stiffness: 300 }}
        style={{
          '--badge-color': getPhaseColor(phase),
        } as React.CSSProperties}
      >
        Day {dayInCycle}
      </motion.div>
    </div>
  );
}
