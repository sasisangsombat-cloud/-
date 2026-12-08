import { useState } from 'react';
import { CategorySummary, DailyPoint, MonthlyPoint } from '../utils/analytics';
import { formatTHB } from '../utils/format';

interface BarChartProps {
  data: { label: string; income: number; expense: number; subLabel?: string }[];
  height?: number;
  emptyText?: string;
}

export function IncomeExpenseBarChart({
  data,
  height = 240,
  emptyText = 'ยังไม่มีข้อมูลรายรับรายจ่ายในช่วงเวลานี้',
}: BarChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const hasValues = data.some((d) => d.income > 0 || d.expense > 0);
  if (!hasValues) {
    return (
      <div
        className="flex items-center justify-center text-sm text-slate-400 dark:text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl"
        style={{ height }}
      >
        {emptyText}
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [d.income, d.expense])
  );
  const svgW = 680;
  const svgH = height;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const groupW = plotW / Math.max(1, data.length);
  const barW = Math.min(18, Math.max(4, groupW * 0.34));
  const labelStep = data.length > 16 ? Math.ceil(data.length / 8) : data.length > 10 ? 2 : 1;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => ({
    val: maxVal * r,
    y: padT + plotH * (1 - r),
  }));

  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="relative w-full">
      {hovered && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 text-xs">
          <span className="font-medium text-slate-700 dark:text-slate-200">
            {hovered.subLabel || hovered.label}
          </span>
          <div className="flex items-center gap-4 tabular-nums font-mono-num">
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
              รายรับ: +{formatTHB(hovered.income)}
            </span>
            <span className="text-rose-600 dark:text-rose-400 font-medium">
              รายจ่าย: -{formatTHB(hovered.expense)}
            </span>
          </div>
        </div>
      )}

      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full h-auto overflow-visible select-none"
        role="img"
        aria-label="กราฟเปรียบเทียบรายรับและรายจ่าย"
      >
        {yTicks.map((t, i) => (
          <g key={i}>
            <line
              x1={padL}
              y1={t.y}
              x2={svgW - padR}
              y2={t.y}
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth={1}
              strokeDasharray={i === 0 ? undefined : '3 3'}
            />
            <text
              x={padL - 8}
              y={t.y + 4}
              textAnchor="end"
              className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono-num"
            >
              {t.val >= 1000 ? `${(t.val / 1000).toFixed(t.val >= 10000 ? 0 : 1)}k` : Math.round(t.val)}
            </text>
          </g>
        ))}

        {data.map((d, idx) => {
          const cx = padL + idx * groupW + groupW / 2;
          const incH = (d.income / maxVal) * plotH;
          const expH = (d.expense / maxVal) * plotH;
          const isHovered = hoveredIdx === idx;

          return (
            <g
              key={idx}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => setHoveredIdx(isHovered ? null : idx)}
              className="cursor-pointer"
            >
              <rect
                x={padL + idx * groupW}
                y={padT}
                width={groupW}
                height={plotH}
                fill={isHovered ? 'rgba(148, 163, 184, 0.12)' : 'transparent'}
                rx={4}
              />
              {/* Income Bar */}
              <rect
                x={cx - barW - 1.5}
                y={padT + plotH - incH}
                width={barW}
                height={Math.max(incH, d.income > 0 ? 2 : 0)}
                rx={3}
                className="fill-emerald-500 dark:fill-emerald-400 transition-opacity"
                opacity={hoveredIdx !== null && !isHovered ? 0.45 : 1}
              />
              {/* Expense Bar */}
              <rect
                x={cx + 1.5}
                y={padT + plotH - expH}
                width={barW}
                height={Math.max(expH, d.expense > 0 ? 2 : 0)}
                rx={3}
                className="fill-rose-500 dark:fill-rose-400 transition-opacity"
                opacity={hoveredIdx !== null && !isHovered ? 0.45 : 1}
              />
              {idx % labelStep === 0 && (
                <text
                  x={cx}
                  y={svgH - 10}
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px]"
                >
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex items-center justify-center gap-6 text-xs text-slate-600 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 dark:bg-emerald-400" />
          รายรับ
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 dark:bg-rose-400" />
          รายจ่าย
        </span>
      </div>
    </div>
  );
}

export function CategoryDonutChart({
  data,
  emptyText = 'ยังไม่มีรายจ่ายในช่วงเวลานี้',
}: {
  data: CategorySummary[];
  emptyText?: string;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-56 text-sm text-slate-400 dark:text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
        {emptyText}
      </div>
    );
  }

  const total = data.reduce((s, d) => s + d.amount, 0);
  const size = 192;
  const strokeWidth = 28;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let accumulated = 0;
  const segments = data.map((item) => {
    const fraction = total > 0 ? item.amount / total : 0;
    const dashArray = `${fraction * circumference} ${circumference}`;
    const dashOffset = -accumulated * circumference;
    accumulated += fraction;
    return { ...item, dashArray, dashOffset };
  });

  const activeItem = activeIdx !== null ? segments[activeIdx] : null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            className="stroke-slate-100 dark:stroke-slate-800"
            strokeWidth={strokeWidth}
          />
          {segments.map((seg, idx) => (
            <circle
              key={seg.category}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={activeIdx === idx ? strokeWidth + 5 : strokeWidth}
              strokeDasharray={seg.dashArray}
              strokeDashoffset={seg.dashOffset}
              className="cursor-pointer transition-all duration-150"
              opacity={activeIdx !== null && activeIdx !== idx ? 0.45 : 1}
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              onClick={() => setActiveIdx(activeIdx === idx ? null : idx)}
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[110px]">
            {activeItem ? activeItem.category : 'รายจ่ายรวม'}
          </span>
          <span className="text-sm font-bold text-slate-900 dark:text-slate-100 font-mono-num tabular-nums mt-0.5">
            {formatTHB(activeItem ? activeItem.amount : total)}
          </span>
          {activeItem && (
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 font-mono-num">
              {activeItem.percent.toFixed(1)}%
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 w-full space-y-2 max-h-56 overflow-y-auto pr-1">
        {segments.map((seg, idx) => (
          <button
            key={seg.category}
            type="button"
            onMouseEnter={() => setActiveIdx(idx)}
            onMouseLeave={() => setActiveIdx(null)}
            onClick={() => setActiveIdx(activeIdx === idx ? null : idx)}
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors ${
              activeIdx === idx
                ? 'bg-slate-100 dark:bg-slate-800'
                : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: seg.color }}
              />
              <span className="truncate text-slate-700 dark:text-slate-200 font-medium">
                {seg.category}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0 tabular-nums font-mono-num">
              <span className="text-slate-900 dark:text-slate-100 font-semibold">
                {formatTHB(seg.amount)}
              </span>
              <span className="text-slate-400 dark:text-slate-500 w-11 text-right">
                {seg.percent.toFixed(1)}%
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

export function SavingsLineChart({
  data,
  height = 220,
}: {
  data: MonthlyPoint[] | DailyPoint[];
  height?: number;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const points = data.map((d) => ({
    label: d.label,
    value: 'savings' in d ? d.savings : d.net,
  }));

  if (points.length === 0 || points.every((p) => p.value === 0)) {
    return (
      <div
        className="flex items-center justify-center text-sm text-slate-400 dark:text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl"
        style={{ height }}
      >
        ยังไม่มีข้อมูลแนวโน้มการออมสุทธิ
      </div>
    );
  }

  const values = points.map((p) => p.value);
  const minVal = Math.min(0, ...values);
  const maxVal = Math.max(0, ...values);
  const span = Math.max(1, maxVal - minVal);

  const svgW = 680;
  const svgH = height;
  const padL = 56;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const getY = (val: number) => padT + ((maxVal - val) / span) * plotH;
  const getX = (idx: number) =>
    points.length === 1 ? padL + plotW / 2 : padL + (idx / (points.length - 1)) * plotW;

  const zeroY = getY(0);
  const polyPoints = points.map((p, i) => `${getX(i)},${getY(p.value)}`).join(' ');
  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="w-full">
      {hovered && (
        <div className="mb-2 flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 text-xs">
          <span className="font-medium text-slate-700 dark:text-slate-200">{hovered.label}</span>
          <span
            className={`font-semibold tabular-nums font-mono-num ${
              hovered.value >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            ออมสุทธิ: {hovered.value >= 0 ? '+' : ''}
            {formatTHB(hovered.value)}
          </span>
        </div>
      )}

      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto overflow-visible select-none">
        {/* Zero baseline */}
        <line
          x1={padL}
          y1={zeroY}
          x2={svgW - padR}
          y2={zeroY}
          className="stroke-slate-300 dark:stroke-slate-700"
          strokeWidth={1.25}
          strokeDasharray="4 3"
        />
        <text
          x={padL - 8}
          y={zeroY + 4}
          textAnchor="end"
          className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono-num"
        >
          0
        </text>
        <text
          x={padL - 8}
          y={padT + 6}
          textAnchor="end"
          className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono-num"
        >
          {maxVal >= 1000 ? `${(maxVal / 1000).toFixed(1)}k` : Math.round(maxVal)}
        </text>
        {minVal < 0 && (
          <text
            x={padL - 8}
            y={padT + plotH}
            textAnchor="end"
            className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono-num"
          >
            {minVal <= -1000 ? `${(minVal / 1000).toFixed(1)}k` : Math.round(minVal)}
          </text>
        )}

        <polyline
          fill="none"
          stroke="#10b981"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polyPoints}
        />

        {points.map((p, i) => {
          const cx = getX(i);
          const cy = getY(p.value);
          const isPositive = p.value >= 0;
          return (
            <g
              key={i}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => setHoveredIdx(hoveredIdx === i ? null : i)}
              className="cursor-pointer"
            >
              <circle cx={cx} cy={cy} r={14} fill="transparent" />
              <circle
                cx={cx}
                cy={cy}
                r={hoveredIdx === i ? 6 : 4}
                className={
                  isPositive
                    ? 'fill-emerald-500 stroke-white dark:stroke-slate-900'
                    : 'fill-rose-500 stroke-white dark:stroke-slate-900'
                }
                strokeWidth={2}
              />
              <text
                x={cx}
                y={svgH - 10}
                textAnchor="middle"
                className="fill-slate-500 dark:fill-slate-400 text-[10px]"
              >
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
