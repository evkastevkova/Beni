import React from 'react';
import {motion} from 'motion/react';
import {CompanionId} from '../types/game';

interface AnimatedCompanionProps {
  companion: CompanionId;
  message?: string;
  mood?: 'happy' | 'encourage' | 'celebrate';
  size?: 'sm' | 'md' | 'lg';
}

const COMPANION_NAMES: Record<CompanionId, string> = {
  bystrik: 'Prieskumník Bystrík',
  bylinka: 'Víla Bylinka',
  bubi: 'Býček Bubi',
  sovicka: 'Sovička Bystruška',
};

export const CompanionAvatarSvg: React.FC<{companion: CompanionId; mood?: 'happy' | 'encourage' | 'celebrate'; className?: string}> = ({
  companion,
  mood = 'happy',
  className = 'w-16 h-16',
}) => {
  const bounceY = mood === 'celebrate' ? [0, -8, 0] : [0, -4, 0];

  return (
    <motion.div
      animate={{y: bounceY}}
      transition={{repeat: Infinity, duration: mood === 'celebrate' ? 0.9 : 2.2, ease: 'easeInOut'}}
      className={className}
    >
      {companion === 'bylinka' && (
        <svg viewBox="0 0 100 100" className="h-full w-full drop-shadow-sm" aria-hidden="true">
          {/* Animated translucent fairy wings */}
          <motion.ellipse
            cx="24"
            cy="52"
            rx="16"
            ry="24"
            fill="#BBF7D0"
            stroke="#15803D"
            strokeWidth="2.5"
            animate={{rotate: [-12, -2, -12]}}
            transition={{repeat: Infinity, duration: 0.7, ease: 'easeInOut'}}
            style={{transformOrigin: '38px 56px'}}
          />
          <motion.ellipse
            cx="76"
            cy="52"
            rx="16"
            ry="24"
            fill="#BBF7D0"
            stroke="#15803D"
            strokeWidth="2.5"
            animate={{rotate: [12, 2, 12]}}
            transition={{repeat: Infinity, duration: 0.7, ease: 'easeInOut'}}
            style={{transformOrigin: '62px 56px'}}
          />
          {/* Leaf dress */}
          <path d="M35 64 Q50 56 65 64 L70 90 Q50 96 30 90 Z" fill="#16A34A" stroke="#14532D" strokeWidth="2.5" />
          {/* Head */}
          <circle cx="50" cy="44" r="21" fill="#FDE68A" stroke="#78350F" strokeWidth="2.5" />
          {/* Green leaf hair */}
          <path d="M29 41 Q36 19 50 21 Q64 19 71 41 Q60 32 50 35 Q40 32 29 41 Z" fill="#22C55E" stroke="#14532D" strokeWidth="2.2" />
          {/* Flower crown */}
          <circle cx="38" cy="24" r="5" fill="#FFFBEB" stroke="#D97706" strokeWidth="1.8" />
          <circle cx="38" cy="24" r="2" fill="#F59E0B" />
          <circle cx="50" cy="20" r="6" fill="#FFFBEB" stroke="#D97706" strokeWidth="1.8" />
          <circle cx="50" cy="20" r="2.4" fill="#F59E0B" />
          <circle cx="62" cy="24" r="5" fill="#FFFBEB" stroke="#D97706" strokeWidth="1.8" />
          <circle cx="62" cy="24" r="2" fill="#F59E0B" />
          {/* Eyes */}
          <circle cx="43" cy="45" r="2.8" fill="#1E293B" />
          <circle cx="57" cy="45" r="2.8" fill="#1E293B" />
          <circle cx="42" cy="44" r="1" fill="#FFFFFF" />
          <circle cx="56" cy="44" r="1" fill="#FFFFFF" />
          {/* Rosy cheeks & smile */}
          <circle cx="37" cy="50" r="3" fill="#FCA5A5" opacity="0.7" />
          <circle cx="63" cy="50" r="3" fill="#FCA5A5" opacity="0.7" />
          <path d="M44 52 Q50 58 56 52" fill="none" stroke="#78350F" strokeWidth="2.3" strokeLinecap="round" />
        </svg>
      )}

      {companion === 'sovicka' && (
        <svg viewBox="0 0 100 100" className="h-full w-full drop-shadow-sm" aria-hidden="true">
          {/* Body */}
          <ellipse cx="50" cy="58" rx="28" ry="30" fill="#92400E" stroke="#451A03" strokeWidth="2.5" />
          <ellipse cx="50" cy="66" rx="18" ry="20" fill="#FEF3C7" />
          {/* Wings */}
          <motion.ellipse
            cx="22"
            cy="58"
            rx="8"
            ry="17"
            fill="#78350F"
            stroke="#451A03"
            strokeWidth="2.2"
            animate={{rotate: [8, -10, 8]}}
            transition={{repeat: Infinity, duration: 1.6, ease: 'easeInOut'}}
            style={{transformOrigin: '26px 46px'}}
          />
          <motion.ellipse
            cx="78"
            cy="58"
            rx="8"
            ry="17"
            fill="#78350F"
            stroke="#451A03"
            strokeWidth="2.2"
            animate={{rotate: [-8, 10, -8]}}
            transition={{repeat: Infinity, duration: 1.6, ease: 'easeInOut'}}
            style={{transformOrigin: '74px 46px'}}
          />
          {/* Ear tufts */}
          <polygon points="27,32 36,20 42,33" fill="#78350F" stroke="#451A03" strokeWidth="2" />
          <polygon points="73,32 64,20 58,33" fill="#78350F" stroke="#451A03" strokeWidth="2" />
          {/* Big wise owl eyes */}
          <circle cx="40" cy="44" r="10" fill="#FFFBEB" stroke="#451A03" strokeWidth="2" />
          <circle cx="60" cy="44" r="10" fill="#FFFBEB" stroke="#451A03" strokeWidth="2" />
          <circle cx="41" cy="44" r="4.5" fill="#1E293B" />
          <circle cx="59" cy="44" r="4.5" fill="#1E293B" />
          <circle cx="42.5" cy="42.5" r="1.5" fill="#FFFFFF" />
          <circle cx="60.5" cy="42.5" r="1.5" fill="#FFFFFF" />
          {/* Beak */}
          <polygon points="46,49 54,49 50,57" fill="#F59E0B" stroke="#78350F" strokeWidth="1.8" />
          {/* Feather spots */}
          <path d="M43 66 Q50 70 57 66" fill="none" stroke="#B45309" strokeWidth="2" strokeLinecap="round" />
          <path d="M40 74 Q50 78 60 74" fill="none" stroke="#B45309" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}

      {companion === 'bubi' && (
        <svg viewBox="0 0 100 100" className="h-full w-full drop-shadow-sm" aria-hidden="true">
          {/* Ears */}
          <ellipse cx="22" cy="42" rx="11" ry="6" fill="#D97706" stroke="#78350F" strokeWidth="2.2" transform="rotate(-18 22 42)" />
          <ellipse cx="78" cy="42" rx="11" ry="6" fill="#D97706" stroke="#78350F" strokeWidth="2.2" transform="rotate(18 78 42)" />
          {/* Little golden horns */}
          <path d="M33 28 Q26 16 35 14 Q39 20 40 26" fill="#FDE68A" stroke="#92400E" strokeWidth="2" />
          <path d="M67 28 Q74 16 65 14 Q61 20 60 26" fill="#FDE68A" stroke="#92400E" strokeWidth="2" />
          {/* Body / shoulders */}
          <path d="M30 68 Q50 62 70 68 L74 92 Q50 96 26 92 Z" fill="#FFFBEB" stroke="#78350F" strokeWidth="2.4" />
          {/* Flower garland */}
          <circle cx="38" cy="74" r="4" fill="#F59E0B" />
          <circle cx="50" cy="76" r="4.5" fill="#22C55E" />
          <circle cx="62" cy="74" r="4" fill="#F59E0B" />
          {/* Head */}
          <rect x="26" y="26" width="48" height="44" rx="20" fill="#FFFBEB" stroke="#78350F" strokeWidth="2.5" />
          {/* Brown spot */}
          <circle cx="38" cy="36" r="9" fill="#B45309" opacity="0.85" />
          {/* Eyes */}
          <circle cx="40" cy="44" r="3.2" fill="#1E293B" />
          <circle cx="60" cy="44" r="3.2" fill="#1E293B" />
          <circle cx="39" cy="42.8" r="1.1" fill="#FFFFFF" />
          <circle cx="59" cy="42.8" r="1.1" fill="#FFFFFF" />
          {/* Snout */}
          <ellipse cx="50" cy="59" rx="18" ry="11" fill="#FECACA" stroke="#78350F" strokeWidth="2" />
          <circle cx="43" cy="57" r="2.2" fill="#78350F" />
          <circle cx="57" cy="57" r="2.2" fill="#78350F" />
          <path d="M44 63 Q50 67 56 63" fill="none" stroke="#78350F" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}

      {companion === 'bystrik' && (
        <svg viewBox="0 0 100 100" className="h-full w-full drop-shadow-sm" aria-hidden="true">
          {/* Explorer backpack straps behind shoulders */}
          <rect x="24" y="61" width="52" height="24" rx="8" fill="#78350F" stroke="#451A03" strokeWidth="2.2" />
          {/* Blocky Roblox-style Ranger Torso */}
          <rect x="29" y="59" width="42" height="33" rx="7" fill="#15803D" stroke="#052E16" strokeWidth="2.5" />
          {/* Collar & Ranger Shirt */}
          <polygon points="41,59 59,59 50,70" fill="#FEF3C7" stroke="#052E16" strokeWidth="1.8" />
          {/* Leather Belt & Gold Buckle */}
          <rect x="29" y="80" width="42" height="6" fill="#78350F" />
          <rect x="44" y="79" width="12" height="8" rx="2" fill="#FBBF24" stroke="#78350F" strokeWidth="1.6" />
          {/* Blocky Arms */}
          <rect x="17" y="60" width="12" height="25" rx="5" fill="#16A34A" stroke="#052E16" strokeWidth="2.2" />
          <rect x="71" y="60" width="12" height="25" rx="5" fill="#16A34A" stroke="#052E16" strokeWidth="2.2" />
          <rect x="18" y="80" width="10" height="8" rx="3" fill="#FDE68A" stroke="#78350F" strokeWidth="1.8" />
          <rect x="72" y="80" width="10" height="8" rx="3" fill="#FDE68A" stroke="#78350F" strokeWidth="1.8" />
          {/* Blocky Roblox Rounded-Square Head */}
          <rect x="31" y="25" width="38" height="35" rx="10" fill="#FDE68A" stroke="#78350F" strokeWidth="2.5" />
          {/* Ranger Hat (Horársky klobúk) */}
          <path d="M29 29 L35 12 Q50 9 65 12 L71 29 Z" fill="#14532D" stroke="#052E16" strokeWidth="2.4" strokeLinejoin="round" />
          {/* Hat Brim */}
          <rect x="19" y="26" width="62" height="7" rx="3.5" fill="#166534" stroke="#052E16" strokeWidth="2.2" />
          {/* Gold Hat Band & Oak Leaf Emblem (matching app icon) */}
          <rect x="31" y="22" width="38" height="4" fill="#F59E0B" />
          <path d="M62 14 C65 16 66 20 62 23 C58 20 59 16 62 14 Z" fill="#4ADE80" stroke="#FEF3C7" strokeWidth="1.2" />
          {/* Confident Eyes, Brows & Smile */}
          <path d="M38 38 L45 39.5" stroke="#78350F" strokeWidth="2" strokeLinecap="round" />
          <path d="M62 38 L55 39.5" stroke="#78350F" strokeWidth="2" strokeLinecap="round" />
          <circle cx="42" cy="43" r="2.9" fill="#1E293B" />
          <circle cx="58" cy="43" r="2.9" fill="#1E293B" />
          <circle cx="41" cy="41.8" r="1" fill="#FFFFFF" />
          <circle cx="57" cy="41.8" r="1" fill="#FFFFFF" />
          <path d="M44 51 Q50 56 56 51" fill="none" stroke="#78350F" strokeWidth="2.3" strokeLinecap="round" />
        </svg>
      )}
    </motion.div>
  );
};

export const AnimatedCompanion: React.FC<AnimatedCompanionProps> = ({
  companion,
  message,
  mood = 'happy',
  size = 'md',
}) => {
  const sizeClass = size === 'sm' ? 'w-12 h-12' : size === 'lg' ? 'w-20 h-20' : 'w-16 h-16';

  return (
    <div className="flex items-center gap-3.5 rounded-2xl border border-emerald-900/15 bg-[#FAF7F0] p-3.5 shadow-sm">
      <div className="shrink-0 rounded-xl bg-emerald-100/80 p-1.5">
        <CompanionAvatarSvg companion={companion} mood={mood} className={sizeClass} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-display text-sm font-bold text-emerald-950">{COMPANION_NAMES[companion]}</p>
        {message && <p className="mt-0.5 text-sm leading-snug text-emerald-900">{message}</p>}
      </div>
    </div>
  );
};

export const AnimatedResetPointerSvg: React.FC<{className?: string}> = ({className = 'h-20 w-24'}) => {
  return (
    <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
      {/* Circular reset target on the right */}
      <circle cx="88" cy="48" r="24" fill="#FEF3C7" stroke="#D97706" strokeWidth="3" />
      <motion.circle
        cx="88"
        cy="48"
        r="24"
        fill="none"
        stroke="#F59E0B"
        strokeWidth="3"
        animate={{scale: [1, 1.28, 1], opacity: [0.85, 0, 0.85]}}
        transition={{repeat: Infinity, duration: 1.5, ease: 'easeOut'}}
        style={{transformOrigin: '88px 48px'}}
      />
      {/* Circular restart arrow inside target */}
      <motion.g
        animate={{rotate: [0, -360]}}
        transition={{repeat: Infinity, duration: 6, ease: 'linear'}}
        style={{transformOrigin: '88px 48px'}}
      >
        <path
          d="M88 33 A15 15 0 1 1 74 52"
          fill="none"
          stroke="#B45309"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <polygon points="88,28 81,35 90,38" fill="#B45309" />
      </motion.g>
      <text
        x="88"
        y="53"
        textAnchor="middle"
        fill="#78350F"
        fontSize="14"
        fontWeight="800"
        fontFamily="Outfit, sans-serif"
      >
        1
      </text>

      {/* Animated pointing hand / little finger (prštek) pointing right toward the reset target */}
      <motion.g
        animate={{x: [0, 9, 0]}}
        transition={{repeat: Infinity, duration: 1.1, ease: 'easeInOut'}}
      >
        {/* Sleeve cuff */}
        <rect x="6" y="42" width="14" height="22" rx="5" fill="#15803D" stroke="#052E16" strokeWidth="2.2" />
        {/* Palm & curled fingers */}
        <path
          d="M20 41 C26 37 36 37 41 42 L61 42 C64.5 42 67 44.5 67 47.5 C67 50.5 64.5 53 61 53 L43 53 C45 55 45 58 42 60 C44 62 43 65 40 66 C41 68 38 70 33 70 L20 67 Z"
          fill="#FDE68A"
          stroke="#78350F"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Highlight on pointing finger tip */}
        <circle cx="62" cy="47.5" r="2.2" fill="#FFFBEB" />
        {/* Fold lines for curled fingers */}
        <path d="M34 55 L42 55 M33 61 L40 61" stroke="#B45309" strokeWidth="2" strokeLinecap="round" />
      </motion.g>
    </svg>
  );
};

