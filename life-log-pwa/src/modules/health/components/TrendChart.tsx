import { ChartNoAxesColumn } from 'lucide-react';
import type { ChartPoint } from '../lib/stats';
import { formatNumber } from '../lib/stats';

export interface TrendSeries {
  label: string;
  color: string;
  points: ChartPoint[];
}

interface TrendChartProps {
  series: TrendSeries[];
  unit: string;
  emptyHint?: string;
}

const WIDTH = 320;
const HEIGHT = 180;
const PAD_LEFT = 38;
const PAD_RIGHT = 12;
const PAD_TOP = 16;
const PAD_BOTTOM = 26;

function shortDate(ms: number): string {
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

/**
 * 自绘 SVG 折线图：不引入图表库。
 * - 单点只画圆点，不画「假线」；
 * - 双序列（血压）用两种颜色并给图例；
 * - 线宽用 non-scaling-stroke，viewBox 缩放时不变形。
 */
export function TrendChart({ series, unit, emptyHint }: TrendChartProps) {
  const allPoints = series.flatMap((item) => item.points);
  if (allPoints.length === 0) {
    return (
      <div className="chart-empty">
        <ChartNoAxesColumn size={22} aria-hidden="true" />
        <span>{emptyHint ?? '该区间暂无记录'}</span>
      </div>
    );
  }

  const xs = allPoints.map((point) => point.x);
  const ys = allPoints.map((point) => point.y);
  let minX = Math.min(...xs);
  let maxX = Math.max(...xs);
  let minY = Math.min(...ys);
  let maxY = Math.max(...ys);

  if (minX === maxX) {
    // 只有一个时间点时，给一个 1 小时的窗口把点放在中间
    minX -= 1800000;
    maxX += 1800000;
  }
  if (minY === maxY) {
    const pad = Math.abs(minY) * 0.05 || 1;
    minY -= pad;
    maxY += pad;
  } else {
    const pad = (maxY - minY) * 0.12;
    minY -= pad;
    maxY += pad;
  }

  const innerW = WIDTH - PAD_LEFT - PAD_RIGHT;
  const innerH = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const scaleX = (x: number) => PAD_LEFT + ((x - minX) / (maxX - minX)) * innerW;
  const scaleY = (y: number) => PAD_TOP + innerH - ((y - minY) / (maxY - minY)) * innerH;

  const gridLines = [0, 0.5, 1];

  return (
    <div className="chart-wrap">
      <svg
        className="trend-svg"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`${unit}趋势折线图`}
      >
        <text x={PAD_LEFT} y={11} className="chart-axis-text">
          {unit}
        </text>
        {gridLines.map((ratio) => {
          const y = PAD_TOP + innerH * ratio;
          const value = maxY - (maxY - minY) * ratio;
          return (
            <g key={ratio}>
              <line
                x1={PAD_LEFT}
                x2={WIDTH - PAD_RIGHT}
                y1={y}
                y2={y}
                stroke="var(--border)"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
              <text x={PAD_LEFT - 6} y={y + 4} textAnchor="end" className="chart-axis-text">
                {formatNumber(value)}
              </text>
            </g>
          );
        })}

        {series.map((item) => {
          if (item.points.length === 0) return null;
          const coords = item.points.map((point) => `${scaleX(point.x)},${scaleY(point.y)}`);
          if (item.points.length === 1) {
            const point = item.points[0];
            return (
              <circle
                key={item.label}
                cx={scaleX(point.x)}
                cy={scaleY(point.y)}
                r={4}
                fill={item.color}
              />
            );
          }
          return (
            <polyline
              key={item.label}
              points={coords.join(' ')}
              fill="none"
              stroke={item.color}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          );
        })}

        <text x={PAD_LEFT} y={HEIGHT - 8} className="chart-axis-text">
          {shortDate(minX)}
        </text>
        <text x={WIDTH - PAD_RIGHT} y={HEIGHT - 8} textAnchor="end" className="chart-axis-text">
          {shortDate(maxX)}
        </text>
      </svg>

      {series.length > 1 && (
        <div className="chart-legend">
          {series.map((item) => (
            <span key={item.label} className="legend-item">
              <span className="legend-dot" style={{ backgroundColor: item.color }} />
              {item.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
