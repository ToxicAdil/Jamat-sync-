import type { HadithItem, QuickReadArticle } from "@/lib/types";

export const DAILY_HADITHS: HadithItem[] = [
  {
    id: "h-1",
    category: "VIRTUES OF JAMA'AH",
    text: "“Prayer in congregation is twenty-seven times superior to prayer offered alone.”",
    source: "Sahih al-Bukhari 645 • Sahih Muslim 650",
  },
  {
    id: "h-2",
    category: "WALKING TO THE MASJID",
    text: "“Whoever purifies himself in his house and walks to a house of Allah to fulfill an obligation, one step erases a sin and the other raises a rank.”",
    source: "Sahih Muslim 666",
  },
  {
    id: "h-3",
    category: "FAJR & ISHA IN CONGREGATION",
    text: "“Whoever prays Isha in congregation is as if he stood in prayer for half the night, and whoever prays Fajr in congregation is as if he prayed the entire night.”",
    source: "Sahih Muslim 656",
  },
];

export const QUICK_READS: QuickReadArticle[] = [
  {
    id: "qr-khushu",
    title: "How to Build Khushu (Focus) in Salah",
    readTime: "2 min read",
    icon: "check_circle",
    summary: "Practical steps to quiet distractions before stepping onto the prayer mat.",
    paragraphs: [
      "Khushu begins before Takbir. When you hear the Adhan, pause your screen or conversation for 60 seconds and make unhurried Wudu, reminding yourself whom you are about to stand before.",
      "Keep your gaze fixed on the spot of Sujood during Qiyam and recite slowly enough to pause briefly after every verse of Surah Al-Fatihah.",
      "Pray as if this Salah were your farewell prayer—unrushed in Ruku and calm for at least three heartbeats in Qaumah and Jalsa.",
    ],
    takeaway: "Slow down your transitions; stillness of the limbs invites stillness of the heart.",
  },
  {
    id: "qr-missed-rakah",
    title: "Catching a Missed Rak'ah in Jama'ah",
    readTime: "3 min read",
    icon: "menu_book",
    summary: "Clear rules on what counts as a rak'ah when you join the Imam late.",
    paragraphs: [
      "If you join the Imam while he is in Ruku and settle calmly into Ruku before the Imam rises into Qaumah, that entire rak'ah counts for you.",
      "If you join after the Imam has already risen from Ruku, say Takbir al-Ihram standing, then immediately follow the Imam into Sujood without delaying.",
      "When the Imam gives Salam to close the prayer, do not give Salam—stand up after his second Salam and complete only the rak'ahs you missed.",
    ],
    takeaway: "Walk calmly to the row—never run—and follow the Imam's current posture immediately.",
  },
  {
    id: "qr-masjid-etiquettes",
    title: "Etiquettes of Entering the Masjid",
    readTime: "2 min read",
    icon: "mosque",
    summary: "Sunnah duas, phone silence, and straightening rows.",
    paragraphs: [
      "Step inside with your right foot first and recite: 'Allahumma aftah li abwaba rahmatik' (O Allah, open for me the gates of Your mercy).",
      "Before sitting down, offer two brief rak'ahs of Tahiyyatul Masjid unless the Iqamah is already being called, and silence your phone before joining the saf.",
      "Stand shoulder-to-shoulder and fill gaps from the center outward so the congregation remains united.",
    ],
    takeaway: "Right foot in with mercy dua, silent phone, and straight, gap-free rows.",
  },
];
