import { DiagramSpec, NumberLineOption } from '../types';

export function MathDiagram({ spec }: { spec: DiagramSpec }) {
  return (
    <div className="my-4 bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center justify-center">
      {spec.type === 'right-triangle' && (
        <svg viewBox="0 0 320 200" className="w-full max-w-[300px] h-auto" aria-label="Diagram segitiga siku-siku">
          <polygon
            points="60,160 250,160 60,40"
            fill="#EFF6FF"
            stroke="#1D4ED8"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polyline
            points="60,142 78,142 78,160"
            fill="none"
            stroke="#1D4ED8"
            strokeWidth="2"
          />
          <text x="155" y="182" textAnchor="middle" className="fill-slate-800 text-[14px] font-mono font-semibold">
            {spec.labels.base}
          </text>
          <text x="36" y="104" textAnchor="middle" className="fill-slate-800 text-[14px] font-mono font-semibold">
            {spec.labels.height}
          </text>
          <text x="172" y="88" textAnchor="middle" className="fill-blue-700 text-[15px] font-mono font-bold">
            {spec.labels.hypotenuse}
          </text>
        </svg>
      )}

      {spec.type === 'special-triangle' && (
        <svg viewBox="0 0 330 210" className="w-full max-w-[310px] h-auto" aria-label="Diagram segitiga siku-siku sudut khusus">
          <polygon
            points="65,165 255,165 65,40"
            fill="#EFF6FF"
            stroke="#1D4ED8"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polyline points="65,147 83,147 83,165" fill="none" stroke="#1D4ED8" strokeWidth="2" />
          <text x="220" y="156" textAnchor="end" className="fill-amber-700 text-[12px] font-mono font-bold">
            {spec.angleA}
          </text>
          <text x="74" y="75" textAnchor="start" className="fill-amber-700 text-[12px] font-mono font-bold">
            {spec.angleB}
          </text>
          <text x="160" y="186" textAnchor="middle" className="fill-slate-800 text-[13px] font-mono font-semibold">
            {spec.base}
          </text>
          <text x="38" y="108" textAnchor="middle" className="fill-slate-800 text-[13px] font-mono font-semibold">
            {spec.height}
          </text>
          <text x="178" y="92" textAnchor="middle" className="fill-blue-700 text-[14px] font-mono font-bold">
            {spec.hypotenuse}
          </text>
        </svg>
      )}

      {spec.type === 'rectangle-diagonal' && (
        <svg viewBox="0 0 330 200" className="w-full max-w-[310px] h-auto" aria-label="Diagram diagonal persegi panjang">
          <rect
            x="60"
            y="40"
            width="200"
            height="120"
            fill="#EFF6FF"
            stroke="#1D4ED8"
            strokeWidth="2.5"
          />
          <line
            x1="60"
            y1="160"
            x2="260"
            y2="40"
            stroke="#DC2626"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
          <polyline points="60,144 76,144 76,160" fill="none" stroke="#1D4ED8" strokeWidth="2" />
          <text x="160" y="182" textAnchor="middle" className="fill-slate-800 text-[13px] font-mono font-semibold">
            {spec.widthLabel}
          </text>
          <text x="282" y="105" textAnchor="middle" className="fill-slate-800 text-[13px] font-mono font-semibold">
            {spec.heightLabel}
          </text>
          <text x="150" y="92" textAnchor="middle" className="fill-red-600 text-[15px] font-mono font-bold">
            {spec.diagonalLabel}
          </text>
        </svg>
      )}

      {spec.type === 'ladder-wall' && (
        <svg viewBox="0 0 320 210" className="w-full max-w-[300px] h-auto" aria-label="Diagram tangga bersandar pada dinding">
          <rect x="46" y="25" width="14" height="145" fill="#CBD5E1" stroke="#475569" strokeWidth="1.5" />
          <line x1="40" y1="170" x2="280" y2="170" stroke="#475569" strokeWidth="2.5" />
          <line x1="60" y1="45" x2="225" y2="170" stroke="#D97706" strokeWidth="4" strokeLinecap="round" />
          <polyline points="60,154 76,154 76,170" fill="none" stroke="#1D4ED8" strokeWidth="2" />
          <text x="28" y="110" textAnchor="middle" className="fill-slate-800 text-[13px] font-mono font-semibold">
            {spec.wallLabel}
          </text>
          <text x="142" y="190" textAnchor="middle" className="fill-slate-800 text-[13px] font-mono font-semibold">
            {spec.groundLabel}
          </text>
          <text x="160" y="96" textAnchor="middle" className="fill-amber-700 text-[14px] font-mono font-bold">
            {spec.ladderLabel}
          </text>
        </svg>
      )}

      {spec.type === 'compass-path' && (
        <svg viewBox="0 0 330 200" className="w-full max-w-[310px] h-auto" aria-label="Diagram jalur pelayaran kapal">
          <line x1="55" y1="155" x2="255" y2="155" stroke="#0284C7" strokeWidth="2.5" />
          <line x1="255" y1="155" x2="255" y2="50" stroke="#0284C7" strokeWidth="2.5" />
          <line x1="55" y1="155" x2="255" y2="50" stroke="#DC2626" strokeWidth="2.5" strokeDasharray="6 4" />
          <circle cx="55" cy="155" r="5" fill="#0F172A" />
          <circle cx="255" cy="50" r="5" fill="#0284C7" />
          <polyline points="239,155 239,139 255,139" fill="none" stroke="#0284C7" strokeWidth="2" />
          <text x="155" y="177" textAnchor="middle" className="fill-slate-800 text-[12px] font-mono font-semibold">
            {spec.leg1Dir}: {spec.leg1Label}
          </text>
          <text x="288" y="105" textAnchor="middle" className="fill-slate-800 text-[12px] font-mono font-semibold">
            {spec.leg2Label}
          </text>
          <text x="145" y="90" textAnchor="middle" className="fill-red-600 text-[14px] font-mono font-bold">
            {spec.resultLabel}
          </text>
        </svg>
      )}

      {spec.type === 'isosceles-triangle' && (
        <svg viewBox="0 0 320 200" className="w-full max-w-[300px] h-auto" aria-label="Diagram segitiga sama kaki">
          <polygon
            points="50,160 270,160 160,40"
            fill="#EFF6FF"
            stroke="#1D4ED8"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <line x1="160" y1="40" x2="160" y2="160" stroke="#DC2626" strokeWidth="2" strokeDasharray="5 4" />
          <polyline points="160,146 174,146 174,160" fill="none" stroke="#DC2626" strokeWidth="1.8" />
          <text x="160" y="182" textAnchor="middle" className="fill-slate-800 text-[13px] font-mono font-semibold">
            {spec.baseLabel}
          </text>
          <text x="92" y="92" textAnchor="middle" className="fill-blue-700 text-[13px] font-mono font-semibold">
            {spec.slantLabel}
          </text>
          <text x="228" y="92" textAnchor="middle" className="fill-blue-700 text-[13px] font-mono font-semibold">
            {spec.slantLabel}
          </text>
          <text x="174" y="114" textAnchor="start" className="fill-red-600 text-[14px] font-mono font-bold">
            {spec.heightLabel}
          </text>
        </svg>
      )}

      {spec.type === 'composite-trapezoid' && (
        <svg viewBox="0 0 340 200" className="w-full max-w-[310px] h-auto" aria-label="Diagram trapesium siku-siku">
          <polygon
            points="60,45 190,45 275,160 60,160"
            fill="#EFF6FF"
            stroke="#1D4ED8"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <line x1="190" y1="45" x2="190" y2="160" stroke="#64748B" strokeWidth="1.8" strokeDasharray="5 4" />
          <polyline points="60,144 76,144 76,160" fill="none" stroke="#1D4ED8" strokeWidth="2" />
          <text x="125" y="34" textAnchor="middle" className="fill-slate-800 text-[13px] font-mono font-semibold">
            {spec.topLabel}
          </text>
          <text x="168" y="182" textAnchor="middle" className="fill-slate-800 text-[13px] font-mono font-semibold">
            {spec.bottomLabel}
          </text>
          <text x="248" y="95" textAnchor="middle" className="fill-blue-700 text-[13px] font-mono font-bold">
            {spec.slantLabel}
          </text>
          <text x="178" y="110" textAnchor="end" className="fill-red-600 text-[13px] font-mono font-bold">
            {spec.heightLabel}
          </text>
        </svg>
      )}

      {spec.type === 'rectangle-perimeter' && (
        <svg viewBox="0 0 330 190" className="w-full max-w-[300px] h-auto" aria-label="Diagram persegi panjang aljabar">
          <rect x="60" y="38" width="200" height="105" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="2.5" />
          <text x="160" y="168" textAnchor="middle" className="fill-slate-900 text-[13px] font-mono font-semibold">
            p = {spec.lengthLabel}
          </text>
          <text x="272" y="95" textAnchor="start" className="fill-slate-900 text-[13px] font-mono font-semibold">
            l = {spec.widthLabel}
          </text>
        </svg>
      )}
    </div>
  );
}

export function NumberLineGraphic({ option }: { option: NumberLineOption }) {
  const isRight = option.operator === '>' || option.operator === '>=';
  const isClosed = option.operator === '<=' || option.operator === '>=';
  const ticks = [0, 1, 2, 3, 4, 5, 6];
  const xFor = (n: number) => 28 + n * 38;
  const targetX = xFor(option.value);

  return (
    <svg viewBox="0 0 280 54" className="w-full max-w-[260px] h-auto mt-2" aria-label={option.label}>
      {/* Base axis */}
      <line x1="16" y1="26" x2="264" y2="26" stroke="#94A3B8" strokeWidth="2" />
      <polygon points="10,26 18,22 18,30" fill="#94A3B8" />
      <polygon points="270,26 262,22 262,30" fill="#94A3B8" />

      {/* Highlighted ray */}
      {isRight ? (
        <>
          <line x1={targetX} y1="26" x2="262" y2="26" stroke="#1D4ED8" strokeWidth="4" />
          <polygon points="270,26 259,20 259,32" fill="#1D4ED8" />
        </>
      ) : (
        <>
          <line x1="18" y1="26" x2={targetX} y2="26" stroke="#1D4ED8" strokeWidth="4" />
          <polygon points="10,26 21,20 21,32" fill="#1D4ED8" />
        </>
      )}

      {/* Ticks */}
      {ticks.map((t) => {
        const tx = xFor(t);
        return (
          <g key={t}>
            <line x1={tx} y1="21" x2={tx} y2="31" stroke="#64748B" strokeWidth="1.5" />
            <text x={tx} y="46" textAnchor="middle" className="fill-slate-700 text-[11px] font-mono">
              {t}
            </text>
          </g>
        );
      })}

      {/* Boundary dot */}
      <circle
        cx={targetX}
        cy="26"
        r="5.5"
        fill={isClosed ? '#1D4ED8' : '#FFFFFF'}
        stroke="#1D4ED8"
        strokeWidth="2.5"
      />
    </svg>
  );
}
