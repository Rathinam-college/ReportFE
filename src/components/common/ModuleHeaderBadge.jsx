import React from 'react';

const MODULE_TITLES = {
  food: 'Food Operations',
  hostel: 'Hostel Operations',
  transport: 'Transport Fleet Operations',
  cctv: 'CCTV & Surveillance',
  audit: 'Audit & Compliance',
  purchase: 'Purchase & Procurement',
  store: 'Store & Inventory',
  asset_audit: 'Asset Audit & Verification'
};

export default function ModuleHeaderBadge({ module = 'food', title }) {
  const badgeTitle = title || MODULE_TITLES[module] || 'Operations';

  return (
    <div
      className={`module-header-badge module-header-badge--${module}`}
      aria-hidden="true"
      title={badgeTitle}
    >
      <span className="module-badge-glow" />
      <svg
        width="28"
        height="28"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ position: 'relative', zIndex: 1 }}
      >
        {module === 'food' && (
          <>
            <path
              className="mhb-steam mhb-steam-1"
              d="M12.5 14.5 C11 12.2, 14 10.2, 12.5 7.8"
              stroke="#F5A524"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <path
              className="mhb-steam mhb-steam-2"
              d="M18 13.8 C16.2 11, 19.8 8.4, 18 5.4"
              stroke="#FFE08A"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              className="mhb-steam mhb-steam-3"
              d="M23.5 14.5 C22 12.2, 25 10.2, 23.5 7.8"
              stroke="#F5A524"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <g className="mhb-float-slow">
              <path d="M11 18.8 C11.6 15.2, 24.4 15.2, 25 18.8 Z" fill="#FFE08A" fillOpacity="0.92" />
              <path d="M7.5 19.5 H28.5 C28.1 25.2, 23.8 28.5, 18 28.5 C12.2 28.5, 7.9 25.2, 7.5 19.5 Z" fill="#F5A524" />
              <rect x="11.5" y="30" width="13" height="2" rx="1" fill="#FFE08A" fillOpacity="0.9" />
            </g>
          </>
        )}

        {module === 'hostel' && (
          <>
            {/* Ambient campus roof beacon */}
            <circle className="mhb-beacon" cx="18" cy="5.5" r="2.2" fill="#FFE08A" />
            {/* Gable roof */}
            <path d="M5.5 14.5 L18 7 L30.5 14.5" stroke="#FFE08A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            {/* Hostel building body */}
            <rect x="8" y="14.5" width="20" height="15.5" rx="2.2" fill="#F5A524" />
            {/* Twinkling lit dorm windows */}
            <rect className="mhb-win mhb-win-1" x="11" y="17.5" width="3.5" height="3.2" rx="0.8" fill="#14245C" />
            <rect className="mhb-win mhb-win-2" x="16.25" y="17.5" width="3.5" height="3.2" rx="0.8" fill="#FFE08A" />
            <rect className="mhb-win mhb-win-3" x="21.5" y="17.5" width="3.5" height="3.2" rx="0.8" fill="#14245C" />
            <rect className="mhb-win mhb-win-4" x="11" y="22.8" width="3.5" height="3.2" rx="0.8" fill="#FFE08A" />
            <rect className="mhb-win mhb-win-5" x="21.5" y="22.8" width="3.5" height="3.2" rx="0.8" fill="#FFE08A" />
            {/* Entrance doorway */}
            <path d="M16.2 30 V24.8 C16.2 24.1 16.8 23.6 17.5 23.6 H18.5 C19.2 23.6 19.8 24.1 19.8 24.8 V30 Z" fill="#14245C" />
          </>
        )}

        {module === 'transport' && (
          <>
            {/* Trailing speed lines */}
            <line className="mhb-speed mhb-speed-1" x1="3" y1="13" x2="8" y2="13" stroke="#FFE08A" strokeWidth="1.6" strokeLinecap="round" />
            <line className="mhb-speed mhb-speed-2" x1="2" y1="18" x2="6.5" y2="18" stroke="#F5A524" strokeWidth="1.6" strokeLinecap="round" />
            {/* Fleet bus gliding */}
            <g className="mhb-bus-glide">
              <rect x="8" y="9" width="21.5" height="16" rx="3.5" fill="#F5A524" />
              {/* Windshield & windows */}
              <rect x="10.2" y="11.5" width="5" height="5" rx="1" fill="#14245C" />
              <rect x="16.3" y="11.5" width="5" height="5" rx="1" fill="#14245C" />
              <rect x="22.4" y="11.5" width="5" height="5" rx="1" fill="#FFE08A" />
              {/* Headlight */}
              <circle className="mhb-beacon" cx="27" cy="21" r="1.4" fill="#FFE08A" />
              {/* Stripe */}
              <rect x="9.5" y="19.5" width="14" height="1.8" rx="0.9" fill="#14245C" fillOpacity="0.45" />
            </g>
            {/* Rotating wheels */}
            <g className="mhb-wheel">
              <circle cx="13" cy="26.5" r="2.8" fill="#14245C" stroke="#FFE08A" strokeWidth="1.7" />
              <line x1="11.3" y1="26.5" x2="14.7" y2="26.5" stroke="#F5A524" strokeWidth="1.1" />
              <line x1="13" y1="24.8" x2="13" y2="28.2" stroke="#F5A524" strokeWidth="1.1" />
            </g>
            <g className="mhb-wheel">
              <circle cx="24.5" cy="26.5" r="2.8" fill="#14245C" stroke="#FFE08A" strokeWidth="1.7" />
              <line x1="22.8" y1="26.5" x2="26.2" y2="26.5" stroke="#F5A524" strokeWidth="1.1" />
              <line x1="24.5" y1="24.8" x2="24.5" y2="28.2" stroke="#F5A524" strokeWidth="1.1" />
            </g>
            {/* Road line */}
            <line x1="6" y1="30.5" x2="30" y2="30.5" stroke="#FFE08A" strokeOpacity="0.55" strokeWidth="1.4" strokeLinecap="round" />
          </>
        )}

        {module === 'cctv' && (
          <>
            {/* Wall mount bracket */}
            <path d="M6 12 H10 V24" stroke="#FFE08A" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="6" y1="22" x2="6" y2="27" stroke="#FFE08A" strokeWidth="2.2" strokeLinecap="round" />
            {/* Scanning camera body */}
            <g className="mhb-cctv-pan">
              <path d="M10 11 L26 8.5 L28 16.5 L12 19 Z" fill="#F5A524" stroke="#FFE08A" strokeWidth="1" strokeLinejoin="round" />
              <rect x="25.5" y="9.5" width="3.5" height="6" rx="1.2" fill="#FFE08A" />
              {/* Recording status LED */}
              <circle className="mhb-rec-dot" cx="15" cy="14" r="1.5" fill="#4ADE80" />
            </g>
            {/* Surveillance signal arcs */}
            <path className="mhb-signal mhb-signal-1" d="M26 21 C28 21.8, 29.2 23.5, 29.2 25.5" stroke="#FFE08A" strokeWidth="1.7" strokeLinecap="round" />
            <path className="mhb-signal mhb-signal-2" d="M26 24 C27 24.4, 27.6 25.3, 27.6 26.4" stroke="#F5A524" strokeWidth="1.7" strokeLinecap="round" />
          </>
        )}

        {module === 'audit' && (
          <>
            {/* Clipboard base */}
            <rect x="8" y="8" width="20" height="23" rx="3" fill="#F5A524" />
            {/* Top metal clip */}
            <rect x="13.5" y="5.5" width="9" height="4.2" rx="1.6" fill="#FFE08A" />
            {/* Checklist rows */}
            <line x1="12.5" y1="14.5" x2="22.5" y2="14.5" stroke="#14245C" strokeWidth="2" strokeLinecap="round" />
            <line x1="12.5" y1="19" x2="21" y2="19" stroke="#14245C" strokeWidth="2" strokeLinecap="round" />
            <line x1="12.5" y1="23.5" x2="18.5" y2="23.5" stroke="#14245C" strokeWidth="2" strokeLinecap="round" />
            {/* Animated compliance scan bar */}
            <line className="mhb-scan-y" x1="10" y1="13" x2="26" y2="13" stroke="#FFFFFF" strokeOpacity="0.75" strokeWidth="1.5" strokeLinecap="round" />
            {/* Verified compliance seal */}
            <g className="mhb-badge-pop">
              <circle cx="24.5" cy="24.5" r="5.2" fill="#18A058" stroke="#FFE08A" strokeWidth="1.4" />
              <path d="M22.2 24.6 L23.8 26.2 L26.9 23" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </>
        )}

        {module === 'purchase' && (
          <>
            {/* Rising PO / sparkle tag */}
            <circle className="mhb-sparkle mhb-sparkle-1" cx="19" cy="7.5" r="2.1" fill="#FFE08A" />
            <circle className="mhb-sparkle mhb-sparkle-2" cx="24" cy="9.5" r="1.4" fill="#F5A524" />
            {/* Gliding procurement cart */}
            <g className="mhb-cart-glide">
              <path
                d="M5.5 10.5 H9.5 L12.5 23.5 H26.2 L29 14 H11.2"
                stroke="#F5A524"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="rgba(245, 165, 36, 0.22)"
              />
              {/* Parcel inside basket */}
              <rect x="14.5" y="11" width="6.5" height="5" rx="1" fill="#FFE08A" />
              {/* Wheels */}
              <circle cx="14" cy="27.8" r="2.2" fill="#FFE08A" />
              <circle cx="24.5" cy="27.8" r="2.2" fill="#FFE08A" />
            </g>
          </>
        )}

        {module === 'store' && (
          <>
            {/* Floating inventory crate */}
            <g className="mhb-float-slow">
              {/* Crate top diamond */}
              <path d="M18 6.5 L28.5 12 L18 17.5 L7.5 12 Z" fill="#FFE08A" />
              {/* Left side face */}
              <path d="M7.5 12 L18 17.5 V29.5 L7.5 24 Z" fill="#F5A524" />
              {/* Right side face */}
              <path d="M28.5 12 L18 17.5 V29.5 L28.5 24 Z" fill="#D98A0C" />
              {/* Tape seal */}
              <path d="M13 9.2 L23.5 14.7" stroke="#14245C" strokeOpacity="0.45" strokeWidth="1.8" strokeLinecap="round" />
            </g>
            {/* Barcode / stock scan laser sweep */}
            <line className="mhb-scan-y" x1="8" y1="15" x2="28" y2="15" stroke="#4ADE80" strokeOpacity="0.9" strokeWidth="1.6" strokeLinecap="round" />
          </>
        )}

        {module === 'asset_audit' && (
          <>
            {/* Asset ledger frame */}
            <rect x="7" y="7.5" width="19" height="22" rx="2.8" fill="#F5A524" />
            {/* Asset tag bars */}
            <rect x="10.5" y="19" width="2.6" height="6.5" rx="0.8" fill="#14245C" />
            <rect x="14.7" y="15.5" width="2.6" height="10" rx="0.8" fill="#14245C" />
            <rect x="18.9" y="12.5" width="2.6" height="13" rx="0.8" fill="#14245C" />
            {/* Orbiting inspection magnifier */}
            <g className="mhb-loupe-scan">
              <circle cx="24" cy="18" r="5" fill="#14245C" fillOpacity="0.85" stroke="#FFE08A" strokeWidth="2" />
              <line x1="27.6" y1="21.6" x2="31" y2="25" stroke="#FFE08A" strokeWidth="2.3" strokeLinecap="round" />
              <path d="M22.2 18 L23.5 19.3 L25.8 16.8" stroke="#4ADE80" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </>
        )}
      </svg>
    </div>
  );
}
