export type ThemeId = "emerald" | "parchment" | "madinah" | "kiswah";

export type NavTab = "today" | "masjids" | "learn" | "hadith";

export type PrayerName = "Fajr" | "Dhuhr" | "Asr" | "Maghrib" | "Isha";

export type PollChoice = "joining" | "late" | "out";

export interface PrayerPollCounts {
  joining: number;
  late: number;
  out: number;
}

export interface SquadMember {
  id: string;
  name: string;
  initials: string;
  choice: PollChoice | null;
  tone: "secondary" | "primary" | "neutral";
}

export interface MemberProfile {
  profileId?: string;
  friendCode?: string;
  memberId: string;
  userName: string;
  groupId: string;
  inviteCode: string;
  groupName: string;
}

export interface UserProfileRecord {
  id: string;
  userName: string;
  friendCode: string;
  avatarInitials: string;
}

export interface FriendshipItem {
  id: string;
  direction: "incoming" | "outgoing";
  status: "pending" | "accepted" | "declined";
  friend: UserProfileRecord;
  createdAt: string;
}

export interface NudgeBroadcastPayload {
  senderId: string;
  senderName: string;
  prayerName: PrayerName;
  pendingCount: number;
  timestamp: string;
}

export interface PrayerTimetable {
  fajr: string;
  dhuhr: string;
  asr: string;
  maghrib?: string;
  maghribOffset: number;
  isha: string;
  jumuah: string;
}

export interface PendingMasjidProposal {
  timetable: PrayerTimetable;
  proposedBy: string;
  proposedAt: string;
  confirmations: number;
  confirmedByMe?: boolean;
}

export interface MasjidRecord {
  id: string;
  name: string;
  area: string;
  city?: string;
  lat?: number;
  lng?: number;
  distanceLabel?: string;
  walkLabel?: string;
  distanceKm?: number;
  isLiveNearby?: boolean;
  isLinked: boolean;
  verified: boolean;
  updatedLabel: string;
  confirmCount: number;
  confirmedByMe?: boolean;
  flagCount: number;
  flaggedByMe?: boolean;
  rollbackNotice?: string;
  suggestedByNames?: string[];
  timetable: PrayerTimetable;
  previousTimetable?: PrayerTimetable;
  pendingProposal?: PendingMasjidProposal | null;
}

export interface ChatMessage {
  id: string;
  sender: string;
  initials: string;
  text: string;
  timestamp: string;
  isSelf?: boolean;
  tone?: "secondary" | "primary" | "neutral" | "self";
}

export interface DailyAdhanTimes {
  dateReadable: string;
  hijriDate: string;
  fajr: string;
  sunrise: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
}

export type RakahFilterId = "all" | "fajr" | "maghrib" | "four";

export interface ShortSurahOption {
  id: "ikhlas" | "kawthar" | "asr";
  surahNumber: 112 | 108 | 103;
  name: string;
  arabic: string;
  transliteration: string;
  translation: string;
  durationSec: number;
}

export interface SalahStep {
  step: number;
  title: string;
  shortName: string;
  postureKey:
    | "niyyah"
    | "takbir"
    | "qiyam"
    | "ruku"
    | "qaumah"
    | "sujood"
    | "jalsa"
    | "tashahhud"
    | "salam";
  postureCue: string;
  instructions: string;
  badge: string;
  arabic: string;
  transliteration: string;
  translation: string;
  secondaryLabel?: string;
  secondaryArabic?: string;
  secondaryTransliteration?: string;
  secondaryTranslation?: string;
  quranSurahNumber?: number;
  audioUrls?: string[];
  isChimeOnly?: boolean;
  durationSec: number;
}

export interface WuduStep {
  step: number;
  title: string;
  times: string;
  arabic?: string;
  transliteration?: string;
  detail: string;
}

export interface RakahRow {
  prayer: PrayerName | "Witr";
  sunnahBefore: string;
  fard: string;
  sunnahAfter: string;
  total: string;
}

export interface HadithItem {
  id: string;
  category: string;
  text: string;
  source: string;
}

export interface QuickReadArticle {
  id: string;
  title: string;
  readTime: string;
  icon: "check_circle" | "menu_book" | "mosque";
  summary: string;
  paragraphs: string[];
  takeaway: string;
}
