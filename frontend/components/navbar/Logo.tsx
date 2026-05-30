interface LogoProps {
  iconOnly?: boolean
}

/**
 * Gavel logo — pivot at (34, 38), rotated -30° CCW.
 * All pre-rotation coords verified to land within viewBox 0 0 44 44.
 *
 * rotate(-30, 34, 38) formula:
 *   result_x = 34 + dx*cos30 + dy*sin30
 *   result_y = 38 - dx*sin30 + dy*cos30   (cos30=0.866, sin30=0.5)
 */
export function Logo({ iconOnly = false }: LogoProps) {
  return (
    <div className={`flex items-center ${iconOnly ? 'justify-center' : 'gap-3'}`}>
      <svg
        width="36"
        height="36"
        viewBox="0 0 44 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="TheJudgement"
      >
        {/* ── Subtle strike glow ── */}
        <circle cx="34" cy="38" r="8" fill="#1D9BF0" opacity="0.07" />

        {/* ── Sounding block ── */}
        <rect x="5" y="37" width="30" height="5.5" rx="2" fill="#1D9BF0" />
        {/* hairline crack = impact */}
        <line
          x1="6" y1="39.5" x2="34" y2="39.5"
          stroke="#074e7d" strokeWidth="0.75" opacity="0.45"
        />

        {/* ── Gavel group (rotate -30° around strike pivot) ── */}
        <g transform="rotate(-30, 34, 38)">
          {/* Handle end-cap knob */}
          <circle cx="34" cy="11" r="3.25" fill="#074e7d" />
          {/* Handle */}
          <rect x="32" y="13" width="4" height="25" rx="2" fill="#0a68a8" />
          {/* Head — main body */}
          <rect x="18" y="3" width="28" height="11" rx="3.5" fill="#1D9BF0" />
          {/* Head — center collar band */}
          <rect x="27" y="3" width="9" height="11" fill="#0c82d3" />
          {/* Head — left rounded end re-cover (keeps rx on left side) */}
          <rect x="18" y="3" width="6" height="11" rx="3.5" fill="#1D9BF0" />
          {/* Head — right rounded end re-cover */}
          <rect x="40" y="3" width="6" height="11" rx="3.5" fill="#1D9BF0" />
          {/* Head — top specular highlight */}
          <rect x="18" y="3" width="28" height="2.5" rx="3.5" fill="white" opacity="0.13" />
        </g>

        {/* ── Impact rays (radiate from strike point ~34, 37) ── */}
        <line
          x1="35" y1="35.5" x2="41" y2="29"
          stroke="#1D9BF0" strokeWidth="1.75" strokeLinecap="round" opacity="0.65"
        />
        <line
          x1="36.5" y1="37" x2="43.5" y2="36.5"
          stroke="#1D9BF0" strokeWidth="1.75" strokeLinecap="round" opacity="0.65"
        />
        <line
          x1="35" y1="39.5" x2="41" y2="43.5"
          stroke="#1D9BF0" strokeWidth="1.75" strokeLinecap="round" opacity="0.65"
        />
      </svg>

      {!iconOnly && (
        <span className="text-[1.15rem] font-black tracking-[-0.03em] text-text-primary whitespace-nowrap select-none">
          The<span className="text-twitter-500">Judgement</span>
        </span>
      )}
    </div>
  )
}
