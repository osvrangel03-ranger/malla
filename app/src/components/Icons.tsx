type IconProps = {
  size?: number;
  className?: string;
};

function svgProps(size: number, className?: string) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true,
  };
}

export function MenuIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="M4 7h16M4 12h16M4 17h10" />
    </svg>
  );
}

export function BellIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15L6 16.5Z" />
      <path d="M10 20.5h4" />
    </svg>
  );
}

export function HomeIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="M4 10.6 12 4l8 6.6V19a1.6 1.6 0 0 1-1.6 1.6h-3.6v-5.4a2.8 2.8 0 0 0-5.6 0v5.4H5.6A1.6 1.6 0 0 1 4 19v-8.4Z" />
    </svg>
  );
}

export function ProfileIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <circle cx="12" cy="8" r="3.2" />
      <path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" />
    </svg>
  );
}

export function EyeIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </svg>
  );
}

export function HeartIcon({ size = 22, className, filled = false }: IconProps & { filled?: boolean }) {
  return (
    <svg {...svgProps(size, className)} fill={filled ? 'currentColor' : 'none'}>
      <path d="M12 20.2S3.4 15.4 3.4 9.3A4.7 4.7 0 0 1 12 6.7a4.7 4.7 0 0 1 8.6 2.6c0 6.1-8.6 10.9-8.6 10.9Z" />
    </svg>
  );
}

export function CommentIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="M6 4.2h12A2.3 2.3 0 0 1 20.3 6.5v8.2a2.3 2.3 0 0 1-2.3 2.3h-7l-4.6 3.5V17H6a2.3 2.3 0 0 1-2.3-2.3V6.5A2.3 2.3 0 0 1 6 4.2Z" />
    </svg>
  );
}

export function OfficialIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="M8.7 4.1A3.6 3.6 0 0 1 15.3 4.1A3.6 3.6 0 0 1 19.9 8.7A3.6 3.6 0 0 1 19.9 15.3A3.6 3.6 0 0 1 15.3 19.9A3.6 3.6 0 0 1 8.7 19.9A3.6 3.6 0 0 1 4.1 15.3A3.6 3.6 0 0 1 4.1 8.7A3.6 3.6 0 0 1 8.7 4.1Z" />
      <path d="m8.6 12.2 2.4 2.4 4.5-4.8" />
    </svg>
  );
}

export function SendIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="M4 11.8 20.5 4 15 20.5l-3.6-6.6L4 11.8Z" />
      <path d="M20.5 4 11.4 13.9" />
    </svg>
  );
}

export function ImageIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <circle cx="8.7" cy="9.5" r="1.5" />
      <path d="m4 17 5-4.5 3.5 3 3-2.5 5 4.5" />
    </svg>
  );
}

export function MapIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2V6Z" />
      <path d="M9 4v14M15 6v14" />
    </svg>
  );
}

/** Un camino que va de un punto a otro: Rutas Públicas y su lista de rutas. */
export function RoutesIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <circle cx="5.6" cy="18.6" r="2.3" />
      <circle cx="18.4" cy="5.4" r="2.3" />
      <path d="M7.9 18.6h7.8a3.3 3.3 0 0 0 0-6.6H8.3a3.3 3.3 0 0 1 0-6.6h7.8" />
    </svg>
  );
}

export function PushpinIcon({ size = 22, className, filled = false }: IconProps & { filled?: boolean }) {
  return (
    <svg {...svgProps(size, className)} fill={filled ? 'currentColor' : 'none'}>
      <path d="M8.5 3.5h7l-1 6.2 3.5 3.6v1.9H6v-1.9l3.5-3.6-1-6.2Z" />
      <path d="M12 15.2v5.6" />
    </svg>
  );
}

export function PlusIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
      <path d="M12 8.2v7.6M8.2 12h7.6" />
    </svg>
  );
}

export function TrashIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10.2 10.5v5.5M13.8 10.5v5.5" />
    </svg>
  );
}

export function SwapIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="M8 4v15M4.5 15.5 8 19l3.5-3.5M16 20V5M12.5 8.5 16 5l3.5 3.5" />
    </svg>
  );
}

export function NewsIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="M4 5h13v14H6a2 2 0 0 1-2-2V5Z" />
      <path d="M17 8h2a1 1 0 0 1 1 1v8a2 2 0 0 1-2 2h-1" />
      <path d="M7 9h7M7 13h7M7 17h4" />
    </svg>
  );
}

export function SearchIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <circle cx="11" cy="11" r="7" />
      <path d="m16.5 16.5 4 4" />
    </svg>
  );
}

export function ArrowRightIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

export function PinIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.6" />
    </svg>
  );
}

export function LocateIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="2.4" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </svg>
  );
}

export function ShareIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <circle cx="18" cy="5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="19" r="2.5" />
      <path d="m8.3 10.8 7.4-4.5M8.3 13.2l7.4 4.5" />
    </svg>
  );
}

export function FlagIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="M5 21V4" />
      <path d="M5 4c4-2 8 2 14 0v9c-6 2-10-2-14 0" />
    </svg>
  );
}

export function ChevronRightIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="m9 5 7 7-7 7" />
    </svg>
  );
}

export function CloseIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}

export function CheckIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="m5 12 4.5 4.5L19 7" />
    </svg>
  );
}

export function ChevronLeftIcon({ size = 24, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="m15 5-7 7 7 7" />
    </svg>
  );
}

export function MoreIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)} fill="currentColor" stroke="none">
      <circle cx="5" cy="12" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="19" cy="12" r="1.8" />
    </svg>
  );
}

export function VerifiedIcon({ size = 17, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)} stroke="none">
      <circle cx="12" cy="12" r="10" fill="currentColor" />
      <path d="m7.6 12.3 3 3 5.8-6.2" stroke="#ffffff" strokeWidth={2.4} />
    </svg>
  );
}

export function GroupIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3 19c0-3.2 2.7-5.2 6-5.2s6 2 6 5.2M15.5 5.8a3 3 0 0 1 0 5.4M17.5 14.2c2.1.7 3.5 2.4 3.5 4.8" />
    </svg>
  );
}

export function StoreIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="M4 10v9.4h16V10M3 9.2 4.8 4.6h14.4L21 9.2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM9.5 19.4v-5h5v5" />
    </svg>
  );
}

export function InboxIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <rect x="3.2" y="5.4" width="17.6" height="13.2" rx="2" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  );
}

export function ShieldIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="M12 3.5 5 6.2v5.2c0 4.3 2.9 7.4 7 9.1 4.1-1.7 7-4.8 7-9.1V6.2l-7-2.7Z" />
    </svg>
  );
}

export function StoryIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <circle cx="12" cy="12" r="8.6" strokeDasharray="4.2 2.6" />
      <path d="M12 8.6v6.8M8.6 12h6.8" />
    </svg>
  );
}

export function BookmarkIcon({ size = 22, className, filled = false }: IconProps & { filled?: boolean }) {
  return (
    <svg {...svgProps(size, className)} fill={filled ? 'currentColor' : 'none'}>
      <path d="M6.4 4h11.2v16L12 15.8 6.4 20V4Z" />
    </svg>
  );
}

export function FilterIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </svg>
  );
}

export function WhatsAppIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <path d="M4 20.2 5.3 16A8.4 8.4 0 1 1 8.4 19L4 20.2Z" />
      <path d="M9.2 8.4c-.7 2.6 3.4 7 6.3 6.3l.6-1.8-2-1-1 .9c-1-.4-1.9-1.3-2.3-2.3l.9-1-1-2-1.5.9Z" />
    </svg>
  );
}

/** Una página: su foto, su nombre y lo que publica. */
export function PageIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...svgProps(size, className)}>
      <rect x="4" y="3.5" width="16" height="17" rx="2.4" />
      <circle cx="9" cy="9" r="2" />
      <path d="M13.6 8h3M13.6 10.6h2M7.4 14.4h9.2M7.4 17.2h5.6" />
    </svg>
  );
}
