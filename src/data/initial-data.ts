import type {
  ChatMessage,
  DailyAdhanTimes,
  MasjidRecord,
  PollChoice,
  SquadMember,
} from "@/lib/types";

export const DEFAULT_SQUAD_NAME = "Hostel Squad";
export const DEFAULT_INVITE_CODE = "FAJR42";

export const INITIAL_SQUAD_MEMBERS: SquadMember[] = [
  { id: "m-adil", name: "Adil", initials: "A", choice: "joining", tone: "secondary" },
  { id: "m-hamza", name: "Hamza", initials: "H", choice: "joining", tone: "primary" },
  { id: "m-bilal", name: "Bilal", initials: "B", choice: "joining", tone: "neutral" },
  { id: "m-zaid", name: "Zaid", initials: "Z", choice: "joining", tone: "secondary" },
  { id: "m-omar", name: "Omar", initials: "O", choice: "late", tone: "primary" },
  { id: "m-yusuf", name: "Yusuf", initials: "Y", choice: "out", tone: "neutral" },
];

export const INITIAL_MY_POLL_CHOICE: PollChoice = "joining";

export const INITIAL_MASJIDS: MasjidRecord[] = [
  {
    id: "noor-masjid",
    name: "Noor Masjid",
    area: "Ashoka Garden",
    city: "Bhopal",
    lat: 23.2575,
    lng: 77.4368,
    distanceLabel: "350 m away",
    walkLabel: "4 min walk",
    isLinked: true,
    verified: true,
    updatedLabel: "Updated 2d ago",
    confirmCount: 8,
    flagCount: 0,
    timetable: {
      fajr: "5:45 AM",
      dhuhr: "1:30 PM",
      asr: "4:45 PM",
      maghribOffset: 7,
      isha: "8:30 PM",
      jumuah: "1:15 PM",
    },
    previousTimetable: {
      fajr: "5:40 AM",
      dhuhr: "1:30 PM",
      asr: "4:45 PM",
      maghribOffset: 7,
      isha: "8:30 PM",
      jumuah: "1:15 PM",
    },
    pendingProposal: null,
  },
  {
    id: "masjid-e-bilal",
    name: "Masjid-e-Bilal",
    area: "MP Nagar",
    city: "Bhopal",
    lat: 23.2314,
    lng: 77.4342,
    distanceLabel: "800 m away",
    walkLabel: "10 min walk",
    isLinked: false,
    verified: true,
    updatedLabel: "Updated 4d ago",
    confirmCount: 4,
    flagCount: 0,
    timetable: {
      fajr: "5:50 AM",
      dhuhr: "1:45 PM",
      asr: "5:00 PM",
      maghribOffset: 5,
      isha: "8:45 PM",
      jumuah: "1:30 PM",
    },
    previousTimetable: {
      fajr: "5:45 AM",
      dhuhr: "1:45 PM",
      asr: "5:00 PM",
      maghribOffset: 5,
      isha: "8:45 PM",
      jumuah: "1:30 PM",
    },
    pendingProposal: null,
  },
  {
    id: "masjid-al-falah",
    name: "Masjid Al-Falah",
    area: "Ashoka Garden",
    city: "Bhopal",
    lat: 23.255,
    lng: 77.4395,
    distanceLabel: "620 m away",
    walkLabel: "8 min walk",
    isLinked: false,
    verified: false,
    updatedLabel: "Updated 1d ago",
    confirmCount: 1,
    flagCount: 0,
    timetable: {
      fajr: "5:40 AM",
      dhuhr: "1:15 PM",
      asr: "4:40 PM",
      maghribOffset: 6,
      isha: "8:15 PM",
      jumuah: "1:00 PM",
    },
    pendingProposal: null,
  },
];

export const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: "c-1",
    sender: "Adil",
    initials: "AD",
    text: "Heading out from Block B in 5 mins, anyone need a ride?",
    timestamp: "4:31 PM",
    tone: "secondary",
  },
  {
    id: "c-2",
    sender: "Hamza",
    initials: "HZ",
    text: "Wait for me at the main gate, just finishing wudu!",
    timestamp: "4:33 PM",
    tone: "primary",
  },
  {
    id: "c-3",
    sender: "Bilal",
    initials: "BL",
    text: "Already at Noor Masjid, front row still has space.",
    timestamp: "4:35 PM",
    tone: "neutral",
  },
];

export const FALLBACK_ADHAN_TIMES: DailyAdhanTimes = {
  dateReadable: "Friday, Dec 11",
  hijriDate: "2 Jumada al-Akhirah 1448",
  fajr: "5:18 AM",
  sunrise: "6:41 AM",
  dhuhr: "12:18 PM",
  asr: "4:18 PM",
  maghrib: "5:51 PM",
  isha: "7:12 PM",
};
