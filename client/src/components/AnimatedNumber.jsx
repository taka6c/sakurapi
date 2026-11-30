import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { formatCompactRp, formatRp } from '../lib/formatters.js';

export default function AnimatedNumber({
  value = 0,
  masked = false,
  compact = false,
  signed = false,
  prefix = '',
  className = '',
  style
}) {
  const prefersReduced = useReducedMotion();
  const target = Number(value) || 0;
  const [displayValue, setDisplayValue] = useState(target);
  const prevValueRef = useRef(target);

  useEffect(() => {
    if (prefersReduced || masked) {
      setDisplayValue(target);
      prevValueRef.current = target;
      return;
    }

    const start = prevValueRef.current;
    const diff = target - start;
    if (Math.abs(diff) < 1) {
      setDisplayValue(target);
      prevValueRef.current = target;
      return;
    }

    const duration = 420;
    const startTime = performance.now();
    let rafId = null;

    function tick(now) {
      const elapsed = Math.min(1, (now - startTime) / duration);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplayValue(start + diff * eased);
      if (elapsed < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplayValue(target);
        prevValueRef.current = target;
      }
    }

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [target, masked, prefersReduced]);

  const text = compact
    ? formatCompactRp(displayValue, { masked })
    : formatRp(displayValue, { masked, signed });

  return (
    <span className={className} style={style}>
      {prefix}{text}
    </span>
  );
}
