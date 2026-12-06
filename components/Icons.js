// Ek hi consistent icon set (24px grid, 1.8 stroke, currentColor): emoji ki jagah.
// Use: <Icon.Volume size={16} />  (colour parent ke text colour se aata hai)
const make = (body, { fill = false } = {}) =>
  function IconSvg({ size = 16, className = "", strokeWidth = 1.8, ...rest }) {
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill={fill ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        className={`shrink-0 ${className}`}
        {...rest}
      >
        {body}
      </svg>
    );
  };

const STAR = "M12 3.2l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17.2l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3.2z";

export const Icon = {
  Volume: make(<><path d="M11 5 6.5 8.8H3.5v6.4h3L11 19V5z" /><path d="M15 9a4.2 4.2 0 0 1 0 6" /><path d="M17.8 6.2a8 8 0 0 1 0 11.6" /></>),
  Stop: make(<rect x="6.5" y="6.5" width="11" height="11" rx="2.2" />, { fill: true }),
  Spinner: make(<path d="M21 12a9 9 0 1 1-6.2-8.55" />),
  Sliders: make(<><path d="M3 6h9M16 6h5M3 12h3M10 12h11M3 18h11M18 18h3" /><circle cx="14" cy="6" r="2" /><circle cx="8" cy="12" r="2" /><circle cx="16" cy="18" r="2" /></>),
  Star: make(<path d={STAR} />),
  StarFilled: make(<path d={STAR} />, { fill: true }),
  Check: make(<path d="M5 12.5l4.5 4.5L19 7.5" />),
  X: make(<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />),
  Minus: make(<path d="M6 12h12" />),
  Bulb: make(<><path d="M9.5 18h5M10.5 21h3" /><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z" /></>),
  Image: make(<><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10" r="1.6" /><path d="M21 16l-5-5-8 8" /></>),
  Scan: make(<><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /><path d="M8 12h8" /></>),
  Refresh: make(<><path d="M20 11a8 8 0 0 0-14.5-4M4 4v4h4" /><path d="M4 13a8 8 0 0 0 14.5 4M20 20v-4h-4" /></>),
  ChevronLeft: make(<path d="M15 6l-6 6 6 6" />),
  ChevronRight: make(<path d="M9 6l6 6-6 6" />),
  ArrowLeft: make(<path d="M19 12H5M11 6l-6 6 6 6" />),
  ArrowRight: make(<path d="M5 12h14M13 6l6 6-6 6" />),
  Trash: make(<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />),
  Plus: make(<path d="M12 5v14M5 12h14" />),
  Diagram: make(<><rect x="3" y="3" width="7" height="7" rx="1.6" /><rect x="14" y="14" width="7" height="7" rx="1.6" /><path d="M10 6.5h4a3 3 0 0 1 3 3V14" /></>),
  File: make(<><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></>),
  Chart: make(<path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />),
  Calendar: make(<><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 10h18M8 3v4M16 3v4" /></>),
  Eye: make(<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>),
  Alert: make(<><path d="M12 4l9 16H3L12 4z" /><path d="M12 10v4M12 17.2v.1" /></>),
};

// Bolte waqt chalne wala equaliser (CSS: .eq in globals.css)
export const Eq = ({ className = "" }) => (
  <span className={`eq ${className}`} aria-hidden="true"><i /><i /><i /></span>
);
