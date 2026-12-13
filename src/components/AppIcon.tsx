import React from "react";

export type IconName =
  | "content_copy"
  | "check"
  | "mosque"
  | "volume_up"
  | "volume_off"
  | "wb_twilight"
  | "groups"
  | "notifications_active"
  | "chat_bubble_outline"
  | "check_circle"
  | "schedule"
  | "dark_mode"
  | "today"
  | "menu_book"
  | "auto_stories"
  | "add"
  | "search"
  | "link"
  | "calendar_today"
  | "verified"
  | "photo_camera"
  | "play_arrow"
  | "pause"
  | "send"
  | "bookmark"
  | "bookmark_border"
  | "chevron_right"
  | "close"
  | "light_mode"
  | "wb_sunny"
  | "wb_shade"
  | "flag"
  | "person_add"
  | "notifications_off"
  | "edit"
  | "phone"
  | "phone_off"
  | "mic"
  | "mic_off";

interface AppIconProps {
  name: IconName;
  className?: string;
}

export function AppIcon({ name, className = "w-4 h-4" }: AppIconProps) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: `shrink-0 pointer-events-none ${className}`,
    "aria-hidden": true as const,
  };

  switch (name) {
    case "content_copy":
      return (
        <svg {...common}>
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      );
    case "check":
      return (
        <svg {...common}>
          <path d="M5 12.5l4.5 4.5L19 7" />
        </svg>
      );
    case "mosque":
      return (
        <svg {...common}>
          <path d="M12 4c0 0-5 3.5-5 7.5V20h10v-8.5C17 7.5 12 4 12 4Z" />
          <path d="M10 20v-4a2 2 0 0 1 4 0v4" />
          <path d="M3 20h18" />
          <path d="M4 20v-6.5a1.5 1.5 0 0 1 3 0V20" />
          <path d="M17 20v-6.5a1.5 1.5 0 0 1 3 0V20" />
          <circle cx="12" cy="2.5" r="0.6" fill="currentColor" />
        </svg>
      );
    case "volume_up":
      return (
        <svg {...common}>
          <path d="M11 5L6 9H3v6h3l5 4V5Z" />
          <path d="M15.5 8.5a5 5 0 0 1 0 7" />
          <path d="M18.5 6a8.5 8.5 0 0 1 0 12" />
        </svg>
      );
    case "volume_off":
      return (
        <svg {...common}>
          <path d="M11 5L6 9H3v6h3l5 4V5Z" />
          <path d="M22 9l-6 6" />
          <path d="M16 9l6 6" />
        </svg>
      );
    case "wb_twilight":
      return (
        <svg {...common}>
          <path d="M12 3v3" />
          <path d="M5.6 7.6l2.1 2.1" />
          <path d="M18.4 7.6l-2.1 2.1" />
          <path d="M3 16h18" />
          <path d="M7 16a5 5 0 0 1 10 0" />
          <path d="M5 20h14" />
        </svg>
      );
    case "groups":
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3" />
          <path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
          <circle cx="16.5" cy="9.5" r="2.2" />
          <path d="M16.5 14c2.4 0 4.2 1.6 4.2 4.2" />
        </svg>
      );
    case "notifications_active":
      return (
        <svg {...common}>
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8Z" />
          <path d="M10.3 20a2 2 0 0 0 3.4 0" />
          <path d="M4.5 5A9.5 9.5 0 0 0 2 9" />
          <path d="M19.5 5A9.5 9.5 0 0 1 22 9" />
        </svg>
      );
    case "chat_bubble_outline":
      return (
        <svg {...common}>
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10Z" />
        </svg>
      );
    case "check_circle":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M8.5 12.2l2.3 2.3 4.7-4.8" />
        </svg>
      );
    case "schedule":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3.2 2" />
        </svg>
      );
    case "dark_mode":
      return (
        <svg {...common}>
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5Z" />
        </svg>
      );
    case "today":
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M16 3v4" />
          <path d="M8 3v4" />
          <path d="M3 10h18" />
          <rect x="7.5" y="13.5" width="3" height="3" rx="0.5" fill="currentColor" stroke="none" />
        </svg>
      );
    case "menu_book":
      return (
        <svg {...common}>
          <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H12v16H4.5A2.5 2.5 0 0 0 2 21V5.5Z" />
          <path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H12v16h7.5a2.5 2.5 0 0 1 2.5 2V5.5Z" />
        </svg>
      );
    case "auto_stories":
      return (
        <svg {...common}>
          <path d="M2 6a3 3 0 0 1 3-3h5.5a1.5 1.5 0 0 1 1.5 1.5V19a2 2 0 0 0-2-2H2V6Z" />
          <path d="M22 6a3 3 0 0 0-3-3h-5.5A1.5 1.5 0 0 0 12 4.5V19a2 2 0 0 1 2-2h8V6Z" />
        </svg>
      );
    case "add":
      return (
        <svg {...common}>
          <path d="M12 5v14" />
          <path d="M5 12h14" />
        </svg>
      );
    case "search":
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.8-3.8" />
        </svg>
      );
    case "link":
      return (
        <svg {...common}>
          <path d="M10 13a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7L11.2 6" />
          <path d="M14 11a4 4 0 0 0-5.7 0L5.5 13.8a4 4 0 0 0 5.7 5.7l1.5-1.5" />
        </svg>
      );
    case "calendar_today":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="17" rx="2" />
          <path d="M16 2v4" />
          <path d="M8 2v4" />
          <path d="M3 10h18" />
        </svg>
      );
    case "verified":
      return (
        <svg {...common}>
          <path d="M12 2.8l2.3 1.7 2.8-.2 1 2.7 2.3 1.7-.7 2.8.7 2.8-2.3 1.7-1 2.7-2.8-.2L12 21.2l-2.3-1.7-2.8.2-1-2.7-2.3-1.7.7-2.8-.7-2.8 2.3-1.7 1-2.7 2.8.2L12 2.8Z" />
          <path d="M9 12.2l2 2 4-4.2" />
        </svg>
      );
    case "photo_camera":
      return (
        <svg {...common}>
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2v11Z" />
          <circle cx="12" cy="13" r="4" />
        </svg>
      );
    case "play_arrow":
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <path d="M8 5.5v13l10.5-6.5L8 5.5Z" />
        </svg>
      );
    case "pause":
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <rect x="6.5" y="5" width="4" height="14" rx="1" />
          <rect x="13.5" y="5" width="4" height="14" rx="1" />
        </svg>
      );
    case "send":
      return (
        <svg {...common}>
          <path d="M22 2L11 13" />
          <path d="M22 2L15 22l-4-9-9-4 20-7Z" />
        </svg>
      );
    case "bookmark":
      return (
        <svg {...common} fill="currentColor">
          <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z" />
        </svg>
      );
    case "bookmark_border":
      return (
        <svg {...common}>
          <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z" />
        </svg>
      );
    case "chevron_right":
      return (
        <svg {...common}>
          <path d="M9 6l6 6-6 6" />
        </svg>
      );
    case "close":
      return (
        <svg {...common}>
          <path d="M18 6L6 18" />
          <path d="M6 6l12 12" />
        </svg>
      );
    case "light_mode":
    case "wb_sunny":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2" />
          <path d="M12 20v2" />
          <path d="M4.9 4.9l1.4 1.4" />
          <path d="M17.7 17.7l1.4 1.4" />
          <path d="M2 12h2" />
          <path d="M20 12h2" />
          <path d="M4.9 19.1l1.4-1.4" />
          <path d="M17.7 6.3l1.4-1.4" />
        </svg>
      );
    case "wb_shade":
      return (
        <svg {...common}>
          <path d="M12 4L4 12h16L12 4Z" />
          <path d="M4 16h16" />
          <path d="M7 20h10" />
        </svg>
      );
    case "flag":
      return (
        <svg {...common}>
          <path d="M5 3v18" />
          <path d="M5 4h11l-1.5 4L16 12H5" />
        </svg>
      );
    case "person_add":
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3.2" />
          <path d="M3 19.5c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5" />
          <path d="M19 8v6" />
          <path d="M16 11h6" />
        </svg>
      );
    case "notifications_off":
      return (
        <svg {...common}>
          <path d="M18 8a6 6 0 0 0-9.3-5" />
          <path d="M6.2 6.2A6 6 0 0 0 6 8c0 7-3 8-3 8h13" />
          <path d="M10.3 20a2 2 0 0 0 3.4 0" />
          <path d="M2 2l20 20" />
        </svg>
      );
    case "edit":
      return (
        <svg {...common}>
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      );
    case "phone":
      return (
        <svg {...common}>
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
        </svg>
      );
    case "phone_off":
      return (
        <svg {...common}>
          <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67" />
          <path d="M22 2 2 22" />
          <path d="M5.12 5.12A19.79 19.79 0 0 0 2 13.84 19.5 19.5 0 0 0 5.07 19.8" />
        </svg>
      );
    case "mic":
      return (
        <svg {...common}>
          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
          <line x1="12" x2="12" y1="19" y2="22" />
        </svg>
      );
    case "mic_off":
      return (
        <svg {...common}>
          <line x1="2" x2="22" y1="2" y2="22" />
          <path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2" />
          <path d="M5 10v2a7 7 0 0 0 12 5" />
          <path d="M15 9.34V5a3 3 0 0 0-5.68-1.33" />
          <path d="M9 9v3a3 3 0 0 0 5.12 2.12" />
          <line x1="12" x2="12" y1="19" y2="22" />
        </svg>
      );
  }
}
