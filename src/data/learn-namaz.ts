import { HISN_SALAH_AUDIO } from "@/lib/salah-audio";
import type {
  RakahFilterId,
  RakahRow,
  SalahStep,
  ShortSurahOption,
  WuduStep,
} from "@/lib/types";

export const RAKAH_FLOW_GUIDES: Array<{
  id: RakahFilterId;
  label: string;
  shortLabel: string;
  summary: string;
  rakahBreakdown: string[];
}> = [
  {
    id: "all",
    label: "Full Walkthrough",
    shortLabel: "Full Guide",
    summary: "Every posture and recitation in order from Takbir to Salam.",
    rakahBreakdown: [
      "Complete 8-step sequence for learning every posture, Arabic phrase, and meaning.",
    ],
  },
  {
    id: "fajr",
    label: "2 Rak'ah (Fajr)",
    shortLabel: "2 Rak'ah Fajr",
    summary: "2 units of prayer with one sitting at the end.",
    rakahBreakdown: [
      "Rak'ah 1: Takbir + Sana → Al-Fatihah + Short Surah → Ruku → Qaumah → 2 Sujood",
      "Rak'ah 2: Al-Fatihah + Short Surah → Ruku → Qaumah → 2 Sujood → Tashahhud + Durood + Dua + Salam",
    ],
  },
  {
    id: "maghrib",
    label: "3 Rak'ah (Maghrib)",
    shortLabel: "3 Rak'ah Maghrib",
    summary: "Includes a brief Tashahhud sitting after Rak'ah 2, then final sitting after Rak'ah 3.",
    rakahBreakdown: [
      "Rak'ah 1 & 2: Al-Fatihah + Short Surah in both → pause after 2nd Rak'ah for Tashahhud only",
      "Rak'ah 3: Al-Fatihah only (no short Surah) → Ruku → 2 Sujood → Tashahhud + Durood + Dua + Salam",
    ],
  },
  {
    id: "four",
    label: "4 Rak'ah (Dhuhr / Asr / Isha)",
    shortLabel: "4 Rak'ah Fard",
    summary: "Short Surah in Rak'ah 1–2, Tashahhud sitting after Rak'ah 2, Al-Fatihah only in Rak'ah 3–4.",
    rakahBreakdown: [
      "Rak'ah 1 & 2: Al-Fatihah + Short Surah → pause after Rak'ah 2 for Tashahhud only",
      "Rak'ah 3 & 4: Al-Fatihah only → Ruku → 2 Sujood → Final Tashahhud + Durood + Dua + Salam",
    ],
  },
];

export const SHORT_SURAH_OPTIONS: ShortSurahOption[] = [
  {
    id: "ikhlas",
    surahNumber: 112,
    name: "Surah Al-Ikhlas",
    arabic:
      "بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ ۝ قُلْ هُوَ اللّٰهُ أَحَدٌ ۝ اللّٰهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ",
    transliteration:
      "Bismillahir-Rahmanir-Rahim. Qul HuwAllahu Ahad. Allahus-Samad. Lam yalid wa lam yulad. Wa lam yakun lahu kufuwan ahad.",
    translation:
      "Say: He is Allah, the One. Allah, the Eternal Refuge. He neither begets nor is born, nor is there to Him any equivalent.",
    durationSec: 12,
  },
  {
    id: "kawthar",
    surahNumber: 108,
    name: "Surah Al-Kawthar",
    arabic:
      "بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ ۝ إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ ۝ فَصَلِّ لِرَبِّكَ وَانْحَرْ ۝ إِنَّ شَانِئَكَ هُوَ الْأَبْتَرُ",
    transliteration:
      "Bismillahir-Rahmanir-Rahim. Inna a'taynaka al-kawthar. Fasalli li-Rabbika wanhar. Inna shani'aka huwal-abtar.",
    translation:
      "Indeed, We have granted you Al-Kawthar (abundance). So pray to your Lord and sacrifice. Indeed, your enemy is the one cut off.",
    durationSec: 10,
  },
  {
    id: "asr",
    surahNumber: 103,
    name: "Surah Al-Asr",
    arabic:
      "بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ ۝ وَالْعَصْرِ ۝ إِنَّ الْإِنسَانَ لَفِي خُسْرٍ ۝ إِلَّا الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ وَتَوَاصَوْا بِالْحَقِّ وَتَوَاصَوْا بِالصَّبْرِ",
    transliteration:
      "Bismillahir-Rahmanir-Rahim. Wal-'asr. Innal-insana lafi khusr. Illal-ladhina amanu wa 'amilus-salihati wa tawasaw bil-haqqi wa tawasaw bis-sabr.",
    translation:
      "By time, indeed mankind is in loss, except for those who believe, do righteous deeds, and advise each other to truth and patience.",
    durationSec: 13,
  },
];

export const SALAH_STEPS: SalahStep[] = [
  {
    step: 1,
    title: "1. Niyyah & Takbirat al-Ihram",
    shortName: "Takbir & Sana",
    postureKey: "takbir",
    postureCue: "Stand facing Qiblah • Raise hands to earlobes • Fold right over left",
    instructions:
      "Stand upright facing the Qiblah, make a sincere intention (Niyyah) in your heart, raise both hands to earlobes with palms forward saying Allahu Akbar, then fold your right hand over your left and recite Sana silently.",
    badge: "Opening Rak'ah 1",
    audioUrls: [...HISN_SALAH_AUDIO.sana],
    arabic:
      "اللّٰهُ أَكْبَرُ ۝ سُبْحَانَكَ اللّٰهُمَّ وَبِحَمْدِكَ وَتَبَارَكَ اسْمُكَ وَتَعَالَى جَدُّكَ وَلَا إِلٰهَ غَيْرُكَ",
    transliteration:
      "Allahu Akbar. SubhanakAllahumma wa bihamdika wa tabarakasmuka wa ta'ala jadduka wa la ilaha ghayruk.",
    translation:
      "Allah is the Greatest. Glory be to You, O Allah, and praise be to You; blessed is Your Name, exalted is Your Majesty, and there is none worthy of worship besides You.",
    durationSec: 10,
  },
  {
    step: 2,
    title: "2. Qiyam — Surah Al-Fatihah + Short Surah",
    shortName: "Al-Fatihah",
    postureKey: "qiyam",
    postureCue: "Hands folded • Gaze calmly at the spot of Sujood",
    instructions:
      "Recite A'udhu billahi minash-shaytanir-rajim and Bismillah quietly, then recite Surah Al-Fatihah in every Rak'ah, followed by a short Surah in Rak'ah 1 and 2.",
    badge: "Every Rak'ah",
    quranSurahNumber: 1,
    arabic:
      "بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ ۝ الْحَمْدُ لِلّٰهِ رَبِّ الْعَالَمِينَ ۝ الرَّحْمٰنِ الرَّحِيمِ ۝ مَالِكِ يَوْمِ الدِّينِ ۝ إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ ۝ اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ ۝ صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ",
    transliteration:
      "Bismillahir-Rahmanir-Rahim. Al-hamdu lillahi Rabbil-'alamin. Ar-Rahmanir-Rahim. Maliki yawmid-din. Iyyaka na'budu wa iyyaka nasta'in. Ihdinas-siratal-mustaqim. Siratal-ladhina an'amta 'alayhim ghayril-maghdubi 'alayhim wa lad-dallin. (Amin)",
    translation:
      "In the name of Allah, the Entirely Merciful, the Especially Merciful. All praise is due to Allah, Lord of the worlds—Master of the Day of Judgment. You alone we worship and You alone we ask for help. Guide us to the straight path, the path of those You have blessed.",
    durationSec: 26,
  },
  {
    step: 3,
    title: "3. Ruku (Bowing)",
    shortName: "Ruku",
    postureKey: "ruku",
    postureCue: "Back flat & level • Hands gripping knees • Fingers spread",
    instructions:
      "Say Allahu Akbar and bow down keeping your back straight and parallel to the floor, head aligned with your spine, palms gripping your knees, and recite Subhana Rabbiyal-Adheem three times.",
    badge: "Recite 3×",
    audioUrls: [...HISN_SALAH_AUDIO.ruku],
    arabic: "سُبْحَانَ رَبِّيَ الْعَظِيمِ",
    transliteration: "Subhana Rabbiyal-Adheem (×3)",
    translation: "Glory be to my Lord, the Most Great.",
    durationSec: 6,
  },
  {
    step: 4,
    title: "4. Qaumah (Standing Back Up)",
    shortName: "Qaumah",
    postureKey: "qaumah",
    postureCue: "Rise fully upright • Hands relaxed at sides • Brief calm pause",
    instructions:
      "Rise smoothly from Ruku back to a fully upright standing posture while saying Sami'Allahu liman hamidah, then pause calmly and say Rabbana wa lakal-hamd.",
    badge: "Recite 1×",
    audioUrls: [...HISN_SALAH_AUDIO.qaumah],
    arabic: "سَمِعَ اللّٰهُ لِمَنْ حَمِدَهُ ۝ رَبَّنَا وَلَكَ الْحَمْدُ",
    transliteration: "Sami'Allahu liman hamidah. Rabbana wa lakal-hamd.",
    translation:
      "Allah hears whoever praises Him. Our Lord, to You belongs all praise.",
    durationSec: 6,
  },
  {
    step: 5,
    title: "5. Sujood (Prostration ×2)",
    shortName: "Sujood ×2",
    postureKey: "sujood",
    postureCue: "7 bones grounded: forehead & nose, 2 palms, 2 knees, toes of both feet",
    instructions:
      "Say Allahu Akbar and go into prostration resting on 7 points (forehead + nose, both palms, both knees, and toes facing Qiblah) with elbows raised off the floor. Recite Subhana Rabbiyal-A'la 3×, sit calmly in Jalsa saying Rabbighfir li, then perform the 2nd Sujood.",
    badge: "2× per Rak'ah",
    audioUrls: [...HISN_SALAH_AUDIO.sujoodAndJalsa],
    arabic: "سُبْحَانَ رَبِّيَ الْأَعْلَى",
    transliteration: "Subhana Rabbiyal-A'la (×3)",
    translation: "Glory be to my Lord, the Most High.",
    secondaryLabel: "Sitting Between Two Sajdahs (Jalsa)",
    secondaryArabic: "رَبِّ اغْفِرْ لِي وَارْحَمْنِي",
    secondaryTransliteration: "Rabbighfir li warhamni (×1–2)",
    secondaryTranslation: "My Lord, forgive me and have mercy on me.",
    durationSec: 8,
  },
  {
    step: 6,
    title: "6. Qa'dah — Tashahhud (At-Tahiyyat)",
    shortName: "Tashahhud",
    postureKey: "tashahhud",
    postureCue: "Sit on left foot • Right foot upright • Raise index finger at Shahadah",
    instructions:
      "Sit calmly with hands resting near your knees. Recite At-Tahiyyat completely. When reaching 'Ash-hadu an la ilaha...', raise your right index finger and lower/settle it gently after 'illAllah'.",
    badge: "Rak'ah 2 & Final",
    audioUrls: [...HISN_SALAH_AUDIO.tashahhud],
    arabic:
      "التَّحِيَّاتُ لِلّٰهِ وَالصَّلَوَاتُ وَالطَّيِّبَاتُ ۝ السَّلَامُ عَلَيْكَ أَيُّهَا النَّبِيُّ وَرَحْمَةُ اللّٰهِ وَبَرَكَاتُهُ ۝ السَّلَامُ عَلَيْنَا وَعَلَى عِبَادِ اللّٰهِ الصَّالِحِينَ ۝ أَشْهَدُ أَنْ لَا إِلٰهَ إِلَّا اللّٰهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ",
    transliteration:
      "At-tahiyyatu lillahi was-salawatu wat-tayyibat. As-salamu 'alayka ayyuhan-Nabiyyu wa rahmatullahi wa barakatuh. As-salamu 'alayna wa 'ala 'ibadillahis-salihin. Ash-hadu an la ilaha illAllahu wa ash-hadu anna Muhammadan 'abduhu wa rasuluh.",
    translation:
      "All greetings, prayers, and pure words belong to Allah. Peace be upon you, O Prophet, and the mercy of Allah and His blessings. Peace be upon us and upon the righteous servants of Allah. I bear witness that there is none worthy of worship except Allah, and I bear witness that Muhammad is His servant and Messenger.",
    durationSec: 16,
  },
  {
    step: 7,
    title: "7. Durood-e-Ibrahim & Dua Masura",
    shortName: "Durood & Dua",
    postureKey: "tashahhud",
    postureCue: "Final sitting only • Recite after Tashahhud before Salam",
    instructions:
      "In the final sitting of your prayer (after At-Tahiyyat), send blessings upon Prophet Muhammad ﷺ and Prophet Ibrahim (AS) with Durood-e-Ibrahim, followed by Dua Masura asking Allah for forgiveness and mercy.",
    badge: "Final sitting",
    audioUrls: [...HISN_SALAH_AUDIO.duroodAndDua],
    arabic:
      "اللّٰهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ ۝ اللّٰهُمَّ بَارِكْ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ",
    transliteration:
      "Allahumma salli 'ala Muhammadin wa 'ala ali Muhammadin kama sallayta 'ala Ibrahima wa 'ala ali Ibrahima innaka Hamidum-Majid. Allahumma barik 'ala Muhammadin wa 'ala ali Muhammadin kama barakta 'ala Ibrahima wa 'ala ali Ibrahima innaka Hamidum-Majid.",
    translation:
      "O Allah, send peace and blessings upon Muhammad and the family of Muhammad, as You sent peace and blessings upon Ibrahim and the family of Ibrahim; indeed You are Praiseworthy and Glorious.",
    secondaryLabel: "Dua Masura (Before Ending Salah)",
    secondaryArabic:
      "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ ۝ اللّٰهُمَّ إِنِّي ظَلَمْتُ نَفْسِي ظُلْمًا كَثِيرًا وَلَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ فَاغْفِرْ لِي مَغْفِرَةً مِنْ عِنْدِكَ وَارْحَمْنِي إِنَّكَ أَنْتَ الْغَفُورُ الرَّحِيمُ",
    secondaryTransliteration:
      "Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina 'adhaban-nar. Allahumma inni zalamtu nafsi zulman kathiran wa la yaghfirudh-dhunuba illa Anta faghfir li maghfiratan min 'indika warhamni innaka Antal-Ghafurur-Rahim.",
    secondaryTranslation:
      "Our Lord, grant us good in this world and good in the Hereafter, and protect us from the torment of the Fire. O Allah, I have wronged myself greatly and none forgives sins except You, so forgive me and have mercy on me.",
    durationSec: 22,
  },
  {
    step: 8,
    title: "8. Tasleem (Salam)",
    shortName: "Tasleem",
    postureKey: "salam",
    postureCue: "Turn head right then left • Concludes the prayer",
    instructions:
      "Turn your head cleanly to look over your right shoulder and say As-salamu 'alaykum wa rahmatullah, then turn your head to look over your left shoulder and repeat the Salam to conclude Salah.",
    badge: "Right & Left",
    isChimeOnly: true,
    arabic: "السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللّٰهِ",
    transliteration: "As-salamu 'alaykum wa rahmatullah (Right, then Left)",
    translation: "Peace and the mercy of Allah be upon you.",
    durationSec: 6,
  },
];

export const WUDU_STEPS: WuduStep[] = [
  {
    step: 1,
    title: "Niyyah & Bismillah",
    times: "Start",
    arabic: "بِسْمِ اللّٰهِ",
    transliteration: "Bismillah",
    detail: "Make sincere intention for purification in your heart and begin with Bismillah.",
  },
  {
    step: 2,
    title: "Wash Both Hands",
    times: "3×",
    detail: "Wash both hands up to the wrists thoroughly, washing between the fingers.",
  },
  {
    step: 3,
    title: "Rinse Mouth & Nose",
    times: "3× each",
    detail: "Swirl water inside the mouth and sniff water gently into the nostrils, blowing out with left hand.",
  },
  {
    step: 4,
    title: "Wash the Face",
    times: "3×",
    detail: "Wash from the hairline to the chin and from earlobe to earlobe.",
  },
  {
    step: 5,
    title: "Wash Forearms to Elbows",
    times: "3× each",
    detail: "Wash the right arm from fingertips past the elbow three times, then the left arm.",
  },
  {
    step: 6,
    title: "Wipe Head & Ears (Masah)",
    times: "1×",
    detail: "Run wet hands over the head front-to-back and back-to-front, then wipe inside and behind the ears.",
  },
  {
    step: 7,
    title: "Wash Feet to Ankles",
    times: "3× each",
    detail: "Wash the right foot including ankles and between toes, then the left foot.",
  },
  {
    step: 8,
    title: "Dua After Wudu",
    times: "1×",
    arabic: "أَشْهَدُ أَنْ لَا إِلٰهَ إِلَّا اللّٰهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ",
    transliteration: "Ash-hadu an la ilaha illAllahu wa ash-hadu anna Muhammadan 'abduhu wa rasuluh",
    detail: "Recite the Shahadah upon completing Wudu.",
  },
];

export const RAKAH_CHART: RakahRow[] = [
  {
    prayer: "Fajr",
    sunnahBefore: "2 Sunnah",
    fard: "2 Fard",
    sunnahAfter: "—",
    total: "4",
  },
  {
    prayer: "Dhuhr",
    sunnahBefore: "4 Sunnah",
    fard: "4 Fard",
    sunnahAfter: "2 Sunnah",
    total: "10",
  },
  {
    prayer: "Asr",
    sunnahBefore: "4 Ghair-Mu'akkadah",
    fard: "4 Fard",
    sunnahAfter: "—",
    total: "4 (or 8)",
  },
  {
    prayer: "Maghrib",
    sunnahBefore: "—",
    fard: "3 Fard",
    sunnahAfter: "2 Sunnah",
    total: "5",
  },
  {
    prayer: "Isha",
    sunnahBefore: "—",
    fard: "4 Fard",
    sunnahAfter: "2 Sunnah + 3 Witr",
    total: "9",
  },
];
