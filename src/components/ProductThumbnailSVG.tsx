import React, { useMemo } from 'react';
import { buildViewGeometry2D, Arc2D } from '../engine/geometry2d';
import { ProductId, ProductParams } from '../types/engineering';

interface ProductThumbnailSVGProps {
  productId: ProductId;
  params: ProductParams;
  className?: string;
}

function arcPath(a: Arc2D): string {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  let start = a.startDeg;
  let end = a.endDeg;
  if (end < start) end += 360;
  const sweepDeg = end - start;
  const x1 = a.cx + a.r * Math.cos(rad(start));
  const y1 = -(a.cy + a.r * Math.sin(rad(start)));
  const x2 = a.cx + a.r * Math.cos(rad(end));
  const y2 = -(a.cy + a.r * Math.sin(rad(end)));
  const largeArc = sweepDeg > 180 ? 1 : 0;
  // Because Y is flipped, CCW in math space is sweep=0 in SVG
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${a.r.toFixed(2)} ${a.r.toFixed(2)} 0 ${largeArc} 0 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export const ProductThumbnailSVG: React.FC<ProductThumbnailSVGProps> = React.memo(
  ({ productId, params, className }) => {
    const geom = useMemo(
      () => buildViewGeometry2D(productId, params, 'front'),
      [productId, params]
    );

    const { minX, minY, maxX, maxY } = geom.bounds;
    const width = Math.max(10, maxX - minX);
    const height = Math.max(10, maxY - minY);
    const pad = Math.max(width, height) * 0.16;
    const vx = minX - pad;
    const vy = -maxY - pad;
    const vw = width + 2 * pad;
    const vh = height + 2 * pad;
    const strokeW = Math.max(vw, vh) * 0.028;

    return (
      <svg
        viewBox={`${vx.toFixed(2)} ${vy.toFixed(2)} ${vw.toFixed(2)} ${vh.toFixed(2)}`}
        className={className}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        {geom.centerlines.map((c, idx) => (
          <line
            key={`cl-${idx}`}
            x1={c.x1}
            y1={-c.y1}
            x2={c.x2}
            y2={-c.y2}
            stroke="currentColor"
            strokeOpacity={0.3}
            strokeWidth={strokeW * 0.45}
            strokeDasharray={`${strokeW * 2.5} ${strokeW * 1.2} ${strokeW * 0.6} ${strokeW * 1.2}`}
          />
        ))}
        {geom.outlines.map((l, idx) => (
          <line
            key={`ol-${idx}`}
            x1={l.x1}
            y1={-l.y1}
            x2={l.x2}
            y2={-l.y2}
            stroke="currentColor"
            strokeWidth={strokeW}
            strokeLinecap="round"
          />
        ))}
        {geom.outlineArcs.map((a, idx) => (
          <path
            key={`oa-${idx}`}
            d={arcPath(a)}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeW}
            strokeLinecap="round"
          />
        ))}
        {geom.outlineCircles.map((c, idx) => (
          <circle
            key={`oc-${idx}`}
            cx={c.cx}
            cy={-c.cy}
            r={c.r}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeW}
          />
        ))}
      </svg>
    );
  }
);
