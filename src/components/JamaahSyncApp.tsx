"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AddMasjidSheet } from "@/components/AddMasjidSheet";
import type { CommsTarget, IncomingCallEvent } from "@/lib/comms-signaling";
import { AppIcon } from "@/components/AppIcon";
import { BottomNav } from "@/components/BottomNav";
import { FriendsSheet } from "@/components/FriendsSheet";
import { HadithScreen } from "@/components/HadithScreen";
import { LearnNamazScreen } from "@/components/LearnNamazScreen";
import { MasjidsScreen } from "@/components/MasjidsScreen";
import { QuickChatSheet } from "@/components/QuickChatSheet";
import { SquadOnboardingSheet } from "@/components/SquadOnboardingSheet";
import { TodayScreen } from "@/components/TodayScreen";
import { UpdateMasjidSheet } from "@/components/UpdateMasjidSheet";
import { WelcomeNameModal } from "@/components/WelcomeNameModal";
import {
  DEFAULT_INVITE_CODE,
  DEFAULT_SQUAD_NAME,
  FALLBACK_ADHAN_TIMES,
  INITIAL_CHAT_MESSAGES,
  INITIAL_MY_POLL_CHOICE,
  INITIAL_SQUAD_MEMBERS,
} from "@/data/initial-data";
import {
  getOrCreateDeviceUserCode,
  getSavedDeviceProfileId,
  getSavedDisplayName,
  saveDeviceProfileId,
  saveDisplayName,
} from "@/lib/device-profile";
import {
  playAdhanAlertClip,
  playAdhanChime,
  stopAdhanAlertClip,
  unlockAdhanAlertAudio,
} from "@/lib/adhan-audio";
import {
  fetchAndCacheMonthlyAdhan,
  getCachedMonthlyAdhan,
  getNextJamaahTarget,
  parseTimeToMinutes,
} from "@/lib/aladhan";
import {
  DEFAULT_ENABLED_PRAYERS,
  subscribeBrowserToSalahPush,
  syncPushPreferencesIfSubscribed,
  type EnabledPrayersMap,
} from "@/lib/push-client";
import {
  applyMasjidTimetableUpdate,
  confirmMasjidRecord,
  flagMasjidWrongTime,
} from "@/lib/masjid-validation";
import {
  addFriendToSquad,
  addUserMasjid,
  broadcastMasjidUpdate,
  broadcastSquadNudge,
  ensureUserProfile,
  fetchFriendships,
  fetchMasjidsForUserAndFriends,
  fetchSquadBootstrap,
  getTodayDateKey,
  insertGroupMessage,
  joinSquadInSupabase,
  makeInitials,
  respondToFriendRequest,
  sendFriendRequest,
  subscribeSquadPresence,
  subscribeToFriendships,
  subscribeToSquadAndMasjids,
  syncConfirmMasjid,
  syncCreateMasjid,
  syncFlagMasjid,
  syncUpdateMasjidTimetable,
  updateGroupLinkedMasjid,
  updateUserProfileAndMemberName,
  upsertSalahPoll,
} from "@/lib/supabase";
import type {
  ChatMessage,
  DailyAdhanTimes,
  FriendshipItem,
  MasjidRecord,
  MemberProfile,
  NavTab,
  NudgeBroadcastPayload,
  PollChoice,
  PrayerName,
  PrayerTimetable,
  SquadMember,
  ThemeId,
  UserProfileRecord,
} from "@/lib/types";

const FriendCommsDrawer = dynamic(
  () =>
    import("@/components/FriendCommsDrawer").then(
      (m) => m.FriendCommsDrawer
    ),
  { ssr: false }
);

const STORAGE_KEYS = {
  memberProfile: "jamaah_member_profile",
  iosTipDismissed: "jamaah_ios_tip_dismissed",
  theme: "jamaah_sync_theme",
  pollChoice: "jamaah_sync_poll_choice",
  squadMembers: "jamaah_sync_squad_members",
  masjids: "jamaah_sync_masjids",
  chat: "jamaah_sync_chat",
  adhanAudio: "jamaah_sync_adhan_audio",
  enabledPrayers: "jamaah_sync_enabled_prayers",
  bookmarks: "jamaah_sync_bookmarks",
  completedReads: "jamaah_sync_completed_reads",
};

function mergeLocalMasjidFlags(
  incoming: MasjidRecord[],
  existing: MasjidRecord[]
): MasjidRecord[] {
  const existingMap = new Map(existing.map((m) => [m.id, m]));
  return incoming.map((m) => {
    const prev = existingMap.get(m.id);
    if (!prev) return m;
    return {
      ...m,
      confirmedByMe: prev.confirmedByMe,
      flaggedByMe: prev.flaggedByMe,
    };
  });
}

function detectIosSafariNonStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent || "";
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === "MacIntel" &&
      window.navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  if (isOtherIosBrowser) return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const isStandalone =
    nav.standalone === true ||
    window.matchMedia?.("(display-mode: standalone)").matches;
  return !isStandalone;
}

export function JamaahSyncApp() {
  const [activeTab, setActiveTab] = useState<NavTab>("today");
  const [theme, setTheme] = useState<ThemeId>("emerald");
  const [adhanTimes, setAdhanTimes] =
    useState<DailyAdhanTimes>(FALLBACK_ADHAN_TIMES);
  const [adhanAudioEnabled, setAdhanAudioEnabled] = useState(true);
  const [enabledPrayers, setEnabledPrayers] = useState<EnabledPrayersMap>(
    DEFAULT_ENABLED_PRAYERS
  );
  const [adhanAlertBanner, setAdhanAlertBanner] = useState<{
    prayer: PrayerName;
    time: string;
  } | null>(null);
  const [pushStatusLabel, setPushStatusLabel] = useState<string | null>(null);

  const [memberProfile, setMemberProfile] = useState<MemberProfile | null>(null);
  const [deviceUserCode, setDeviceUserCode] = useState<string>("");
  const [deviceProfileId, setDeviceProfileId] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [isWelcomeNameOpen, setIsWelcomeNameOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [initialJoinCode, setInitialJoinCode] = useState("");
  const [initialFriendCode, setInitialFriendCode] = useState("");
  const [nudgeAlert, setNudgeAlert] = useState<NudgeBroadcastPayload | null>(null);
  const [showIosInstallTip, setShowIosInstallTip] = useState(false);

  const [groupId, setGroupId] = useState<string | null>(null);
  const [squadName, setSquadName] = useState<string>(DEFAULT_SQUAD_NAME);
  const [inviteCode, setInviteCode] = useState<string>(DEFAULT_INVITE_CODE);
  const [currentMemberId, setCurrentMemberId] = useState<string>("");
  const [squadMembers, setSquadMembers] = useState<SquadMember[]>(
    INITIAL_SQUAD_MEMBERS
  );
  const [myChoice, setMyChoice] = useState<PollChoice>(INITIAL_MY_POLL_CHOICE);
  const [masjids, setMasjids] = useState<MasjidRecord[]>([]);
  const [suggestedMasjids, setSuggestedMasjids] = useState<MasjidRecord[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>(
    INITIAL_CHAT_MESSAGES
  );
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const [completedReadIds, setCompletedReadIds] = useState<string[]>([
    "qr-khushu",
  ]);
  const [memberCount, setMemberCount] = useState<number>(
    INITIAL_SQUAD_MEMBERS.length
  );
  const [isLivePresence, setIsLivePresence] = useState(false);
  const [isSupabaseSynced, setIsSupabaseSynced] = useState(false);

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isFriendsOpen, setIsFriendsOpen] = useState(false);
  const [commsDrawer, setCommsDrawer] = useState<{
    target: CommsTarget;
    initialTab: "chat" | "call";
    autoAcceptCall?: IncomingCallEvent | null;
  } | null>(null);
  const [incomingCall, setIncomingCall] = useState<IncomingCallEvent | null>(null);
  const [friendships, setFriendships] = useState<FriendshipItem[]>([]);
  const [editingMasjid, setEditingMasjid] = useState<MasjidRecord | null>(null);
  const [isAddMasjidOpen, setIsAddMasjidOpen] = useState(false);
  const [locationLabel] = useState<string>("Bhopal");
  const [localTimetable] = useState<PrayerTimetable | undefined>(undefined);

  const linkedMasjid = masjids.find((m) => m.isLinked);
  const nextTarget = getNextJamaahTarget(
    linkedMasjid,
    adhanTimes,
    localTimetable
  );

  const activeCoordsRef = useRef<{ lat: number; lng: number }>({
    lat: 23.2599,
    lng: 77.4126,
  });

  const activePrayerRef = useRef<PrayerName>(nextTarget.prayer);
  activePrayerRef.current = nextTarget.prayer;

  const linkedMasjidIdRef = useRef<string | null>(linkedMasjid?.id ?? null);
  linkedMasjidIdRef.current = linkedMasjid?.id ?? null;

  const currentMemberIdRef = useRef<string>(currentMemberId);
  currentMemberIdRef.current = currentMemberId;

  const memberProfileRef = useRef<MemberProfile | null>(memberProfile);
  memberProfileRef.current = memberProfile;

  const deviceUserCodeRef = useRef<string>(deviceUserCode);
  deviceUserCodeRef.current = deviceUserCode;

  const deviceProfileIdRef = useRef<string | null>(deviceProfileId);
  deviceProfileIdRef.current = deviceProfileId;

  const displayNameRef = useRef<string | null>(displayName);
  displayNameRef.current = displayName;

  const pendingDeepLinkRef = useRef<"join" | "friend" | null>(null);

  const commsOpenChannelRef = useRef<string | null>(null);
  commsOpenChannelRef.current = commsDrawer?.target.channelId ?? null;

  const adhanAudioEnabledRef = useRef<boolean>(adhanAudioEnabled);
  adhanAudioEnabledRef.current = adhanAudioEnabled;

  const clearUrlDeepLinkParam = useCallback((param: "join" | "friend") => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.has(param)) {
      url.searchParams.delete(param);
      const nextUrl = url.pathname + (url.search ? url.search : "");
      window.history.replaceState({}, "", nextUrl);
    }
  }, []);

  const refreshUserAndFriendMasjids = useCallback(
    async (overrideUserCode?: string | null, overrideProfileId?: string | null) => {
      const userCode =
        overrideUserCode ??
        memberProfileRef.current?.friendCode ??
        deviceUserCodeRef.current;
      const profileId =
        overrideProfileId ??
        memberProfileRef.current?.profileId ??
        deviceProfileIdRef.current;
      const res = await fetchMasjidsForUserAndFriends({
        userCode,
        profileId,
        linkedMasjidId: linkedMasjidIdRef.current,
      });
      if (!res) return;

      setMasjids((prev) => {
        const merged = mergeLocalMasjidFlags(res.myMasjids, prev);
        try {
          window.localStorage.setItem(
            STORAGE_KEYS.masjids,
            JSON.stringify(merged)
          );
        } catch {
          // ignore
        }
        return merged;
      });
      setSuggestedMasjids((prev) =>
        mergeLocalMasjidFlags(res.suggestedMasjids, prev)
      );
    },
    []
  );

  const loadSquadBootstrap = useCallback(
    async (
      targetInviteCode: string,
      bootPrayer: PrayerName,
      preferredMemberId?: string,
      isSwitchingSquad = false,
      overrideUserCode?: string | null,
      overrideProfileId?: string | null
    ) => {
      const effectiveUserCode =
        overrideUserCode !== undefined
          ? overrideUserCode
          : memberProfileRef.current?.friendCode ?? deviceUserCodeRef.current;
      const effectiveProfileId =
        overrideProfileId !== undefined
          ? overrideProfileId
          : memberProfileRef.current?.profileId ?? deviceProfileIdRef.current;

      const bootstrap = await fetchSquadBootstrap(
        targetInviteCode,
        bootPrayer,
        preferredMemberId,
        effectiveUserCode,
        effectiveProfileId
      );
      if (!bootstrap) return;

      setGroupId(bootstrap.groupId);
      setSquadName(bootstrap.squadName);
      setInviteCode(bootstrap.inviteCode);
      setCurrentMemberId(bootstrap.currentMemberId);
      currentMemberIdRef.current = bootstrap.currentMemberId;
      setIsSupabaseSynced(true);

      if (bootstrap.members.length > 0) {
        setSquadMembers(bootstrap.members);
        setMemberCount(bootstrap.members.length);
        const selfChoice =
          bootstrap.pollsByPrayer[bootPrayer]?.[bootstrap.currentMemberId];
        setMyChoice(selfChoice ?? "joining");
        try {
          window.localStorage.setItem(
            STORAGE_KEYS.squadMembers,
            JSON.stringify(bootstrap.members)
          );
        } catch {
          // ignore
        }
      }

      linkedMasjidIdRef.current = bootstrap.linkedMasjidId;
      setMasjids((prev) => {
        const merged = mergeLocalMasjidFlags(bootstrap.masjids, prev);
        try {
          window.localStorage.setItem(
            STORAGE_KEYS.masjids,
            JSON.stringify(merged)
          );
        } catch {
          // ignore
        }
        return merged;
      });
      setSuggestedMasjids((prev) =>
        mergeLocalMasjidFlags(bootstrap.suggestedMasjids, prev)
      );

      if (isSwitchingSquad || bootstrap.messages.length > 0) {
        setMessages(bootstrap.messages);
        try {
          window.localStorage.setItem(
            STORAGE_KEYS.chat,
            JSON.stringify(bootstrap.messages)
          );
        } catch {
          // ignore
        }
      }
    },
    []
  );

  // Hydrate persisted state + saved profile + live Supabase rows + SW
  useEffect(() => {
    let initialMasjids: MasjidRecord[] = [];
    let savedProfile: MemberProfile | null = null;
    let bootEnabledPrayers: EnabledPrayersMap = DEFAULT_ENABLED_PRAYERS;
    const bootDeviceCode = getOrCreateDeviceUserCode();
    const storedDeviceProfileId = getSavedDeviceProfileId();
    let savedDisplayName = getSavedDisplayName();

    setDeviceUserCode(bootDeviceCode);
    deviceUserCodeRef.current = bootDeviceCode;
    if (storedDeviceProfileId) {
      setDeviceProfileId(storedDeviceProfileId);
      deviceProfileIdRef.current = storedDeviceProfileId;
    }

    try {
      const rawProfile = window.localStorage.getItem(
        STORAGE_KEYS.memberProfile
      );
      if (rawProfile) {
        const parsed = JSON.parse(rawProfile) as MemberProfile;
        if (parsed?.inviteCode && parsed?.memberId && parsed?.userName) {
          savedProfile = {
            ...parsed,
            friendCode: bootDeviceCode,
            profileId: storedDeviceProfileId ?? parsed.profileId,
          };
          setMemberProfile(savedProfile);
          memberProfileRef.current = savedProfile;
          setSquadName(parsed.groupName);
          setInviteCode(parsed.inviteCode);
          setCurrentMemberId(parsed.memberId);
          currentMemberIdRef.current = parsed.memberId;
          if (parsed.groupId && parsed.groupId !== "local-demo") {
            setGroupId(parsed.groupId);
          }
          if (!savedDisplayName && parsed.userName.trim()) {
            savedDisplayName = saveDisplayName(parsed.userName);
          }
        }
      }

      if (savedDisplayName) {
        setDisplayName(savedDisplayName);
        displayNameRef.current = savedDisplayName;
      }

      const params = new URLSearchParams(window.location.search);
      const joinParam = params.get("join")?.trim().toUpperCase() ?? "";
      const friendParam = params.get("friend")?.trim().toUpperCase() ?? "";

      if (joinParam && /^[A-Z0-9]{6}$/.test(joinParam)) {
        setInitialJoinCode(joinParam);
        if (savedDisplayName) {
          setIsOnboardingOpen(true);
        } else {
          pendingDeepLinkRef.current = "join";
          setIsWelcomeNameOpen(true);
        }
      } else if (friendParam && /^[A-Z0-9-]{4,20}$/.test(friendParam)) {
        setInitialFriendCode(friendParam);
        if (savedDisplayName) {
          setIsFriendsOpen(true);
        } else {
          pendingDeepLinkRef.current = "friend";
          setIsWelcomeNameOpen(true);
        }
      } else if (!savedDisplayName) {
        setIsWelcomeNameOpen(true);
      }

      const tipDismissed =
        window.localStorage.getItem(STORAGE_KEYS.iosTipDismissed) === "true";
      if (!tipDismissed && detectIosSafariNonStandalone()) {
        setShowIosInstallTip(true);
      }

      const savedTheme = window.localStorage.getItem(
        STORAGE_KEYS.theme
      ) as ThemeId | null;
      if (
        savedTheme === "emerald" ||
        savedTheme === "parchment" ||
        savedTheme === "madinah" ||
        savedTheme === "kiswah"
      ) {
        setTheme(savedTheme);
        document.documentElement.dataset.theme = savedTheme;
      }

      const savedChoice = window.localStorage.getItem(
        STORAGE_KEYS.pollChoice
      ) as PollChoice | null;
      if (
        savedChoice === "joining" ||
        savedChoice === "late" ||
        savedChoice === "out"
      ) {
        setMyChoice(savedChoice);
      }

      const savedMembers = window.localStorage.getItem(
        STORAGE_KEYS.squadMembers
      );
      if (savedMembers) {
        const parsed = JSON.parse(savedMembers) as SquadMember[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSquadMembers(parsed);
          setMemberCount(parsed.length);
        }
      }

      const savedMasjids = window.localStorage.getItem(STORAGE_KEYS.masjids);
      if (savedMasjids) {
        const parsed = JSON.parse(savedMasjids) as MasjidRecord[];
        const cleanSaved = Array.isArray(parsed)
          ? parsed.filter((m) => !m.isLiveNearby)
          : [];
        if (cleanSaved.length > 0) {
          initialMasjids = cleanSaved;
          setMasjids(cleanSaved);
        }
      }

      const savedChat = window.localStorage.getItem(STORAGE_KEYS.chat);
      if (savedChat) {
        const parsed = JSON.parse(savedChat) as ChatMessage[];
        if (Array.isArray(parsed) && parsed.length > 0) setMessages(parsed);
      }

      const savedAdhan = window.localStorage.getItem(STORAGE_KEYS.adhanAudio);
      if (savedAdhan !== null) {
        setAdhanAudioEnabled(savedAdhan === "true");
      }

      const savedEnabledPrayers = window.localStorage.getItem(
        STORAGE_KEYS.enabledPrayers
      );
      if (savedEnabledPrayers) {
        const parsed = JSON.parse(savedEnabledPrayers) as Partial<EnabledPrayersMap>;
        bootEnabledPrayers = { ...DEFAULT_ENABLED_PRAYERS, ...parsed };
        setEnabledPrayers(bootEnabledPrayers);
      }

      const savedBookmarks = window.localStorage.getItem(
        STORAGE_KEYS.bookmarks
      );
      if (savedBookmarks) {
        setBookmarkedIds(JSON.parse(savedBookmarks) as string[]);
      }

      const savedReads = window.localStorage.getItem(
        STORAGE_KEYS.completedReads
      );
      if (savedReads) {
        setCompletedReadIds(JSON.parse(savedReads) as string[]);
      }
    } catch {
      // ignore storage errors
    }

    // Immediate cache read + background monthly AlAdhan refresh
    const cached = getCachedMonthlyAdhan("Bhopal", "India", 1);
    setAdhanTimes(cached.today);
    void fetchAndCacheMonthlyAdhan("Bhopal", "India", 1).then((res) => {
      setAdhanTimes(res.today);
    });

    // Hydrate device user profile first, then squad bootstrap + friendships sequentially
    const initialLinked =
      initialMasjids.find((m) => m.isLinked) ?? initialMasjids[0];
    const bootPrayer = getNextJamaahTarget(initialLinked, cached.today).prayer;
    const bootCode = savedProfile?.inviteCode ?? DEFAULT_INVITE_CODE;

    void (async () => {
      try {
        const userProf = await ensureUserProfile({
          userName: savedDisplayName,
          profileId: storedDeviceProfileId,
          friendCode: bootDeviceCode,
        }).catch(() => null);

        if (userProf) {
          saveDeviceProfileId(userProf.id);
          setDeviceProfileId(userProf.id);
          deviceProfileIdRef.current = userProf.id;

          if (savedProfile) {
            const updated: MemberProfile = {
              ...savedProfile,
              userName: savedDisplayName || userProf.userName,
              profileId: userProf.id,
              friendCode: userProf.friendCode,
            };
            memberProfileRef.current = updated;
            setMemberProfile(updated);
            try {
              window.localStorage.setItem(
                STORAGE_KEYS.memberProfile,
                JSON.stringify(updated)
              );
            } catch {
              // ignore
            }
          }
          void fetchFriendships(userProf.id).then((list) => {
            setFriendships(list);
          });
        }

        await loadSquadBootstrap(
          bootCode,
          bootPrayer,
          savedProfile?.memberId,
          false,
          userProf?.friendCode ?? bootDeviceCode,
          userProf?.id ?? storedDeviceProfileId
        );
      } catch {
        // Offline / fallback already rendered from localStorage
      }
    })();

    // Register Service Worker for offline PWA & Web Push (sw.js already bypasses localhost/API/Supabase fetch)
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    if (
      typeof Notification !== "undefined" &&
      Notification.permission === "granted"
    ) {
      setPushStatusLabel("Push alerts active");
      void syncPushPreferencesIfSubscribed({
        userCode: savedProfile?.friendCode ?? bootCode,
        lat: activeCoordsRef.current.lat,
        lng: activeCoordsRef.current.lng,
        masjidId: linkedMasjidIdRef.current,
        enabledPrayers: bootEnabledPrayers,
      });
    }
  }, [loadSquadBootstrap, refreshUserAndFriendMasjids]);

  // Optional Supabase live squad member count presence subscription
  useEffect(() => {
    const unsubscribe = subscribeSquadPresence(
      inviteCode,
      squadMembers.length,
      (count, isLive) => {
        setMemberCount(Math.max(squadMembers.length, count));
        setIsLivePresence(isLive);
      }
    );
    return unsubscribe;
  }, [inviteCode, squadMembers.length]);

  // Supabase Realtime Postgres Changes subscription for live polls, chat, and masjid timings
  useEffect(() => {
    if (!groupId) return;

    return subscribeToSquadAndMasjids({
      groupId,
      currentUserName: memberProfile?.userName,
      onPollChange: ({ prayerName, prayerDate, memberId, status }) => {
        if (
          prayerDate !== getTodayDateKey() ||
          prayerName !== activePrayerRef.current
        ) {
          return;
        }
        if (memberId === currentMemberIdRef.current) {
          setMyChoice(status);
        }
        setSquadMembers((prev) => {
          const existing = prev.find((m) => m.id === memberId);
          if (!existing || existing.choice === status) return prev;
          const next = prev.map((m) =>
            m.id === memberId ? { ...m, choice: status } : m
          );
          try {
            window.localStorage.setItem(
              STORAGE_KEYS.squadMembers,
              JSON.stringify(next)
            );
          } catch {
            // ignore
          }
          return next;
        });
      },
      onNewMessage: (incoming) => {
        setMessages((prev) => {
          if (prev.some((m) => m.id === incoming.id)) return prev;
          const next = [...prev, incoming];
          try {
            window.localStorage.setItem(STORAGE_KEYS.chat, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      },
      onNudgeReceived: (nudge) => {
        if (nudge.senderId === currentMemberIdRef.current) return;
        setNudgeAlert(nudge);
        if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
          navigator.vibrate([200, 100, 200]);
        }
        if (adhanAudioEnabledRef.current) {
          playAdhanChime();
        }
      },
      onMasjidUpdated: (remoteMasjid) => {
        if (remoteMasjid.isLinked) {
          linkedMasjidIdRef.current = remoteMasjid.id;
        }
        setMasjids((prev) => {
          const exists = prev.some((m) => m.id === remoteMasjid.id);
          const base = exists
            ? prev.map((m) => {
                if (m.id === remoteMasjid.id) {
                  return {
                    ...remoteMasjid,
                    isLinked: remoteMasjid.isLinked ?? m.isLinked,
                    confirmedByMe: m.confirmedByMe,
                    flaggedByMe: m.flaggedByMe,
                  };
                }
                return remoteMasjid.isLinked ? { ...m, isLinked: false } : m;
              })
            : remoteMasjid.isLinked
            ? [
                remoteMasjid,
                ...prev.map((m) => ({ ...m, isLinked: false })),
              ]
            : prev;
          try {
            window.localStorage.setItem(STORAGE_KEYS.masjids, JSON.stringify(base));
          } catch {
            // ignore
          }
          return base;
        });
      },
      onGroupMasjidChange: (newMasjidId) => {
        linkedMasjidIdRef.current = newMasjidId;
        setMasjids((prev) => {
          const next = prev.map((m) => ({
            ...m,
            isLinked: newMasjidId ? m.id === newMasjidId : false,
          }));
          try {
            window.localStorage.setItem(STORAGE_KEYS.masjids, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
        void refreshUserAndFriendMasjids();
      },
      onMasjidsRefresh: () => {
        void refreshUserAndFriendMasjids();
      },
    });
  }, [groupId, memberProfile?.userName, refreshUserAndFriendMasjids]);

  // Real-time subscription on friendships for incoming requests & acceptances
  useEffect(() => {
    const profileId = memberProfile?.profileId ?? deviceProfileId;
    if (!profileId) return;

    return subscribeToFriendships(profileId, () => {
      void fetchFriendships(profileId).then((list) => {
        setFriendships(list);
        void refreshUserAndFriendMasjids(
          memberProfileRef.current?.friendCode ?? deviceUserCodeRef.current,
          profileId
        );
      });
    });
  }, [memberProfile?.profileId, deviceProfileId, refreshUserAndFriendMasjids]);

  // Unlock Web Audio cleanly on first user interaction
  useEffect(() => {
    const unlockOnce = () => {
      void import("@/lib/commsAudio").then((m) => m.unlockCommsAudio());
    };
    window.addEventListener("pointerdown", unlockOnce, { once: true });
    window.addEventListener("keydown", unlockOnce, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlockOnce);
      window.removeEventListener("keydown", unlockOnce);
    };
  }, []);

  // Lazy-loaded incoming call listener (group & 1-to-1 ringing)
  useEffect(() => {
    const activeCode = memberProfile?.friendCode || deviceUserCode;
    if (!groupId && !activeCode) return;

    let cancelled = false;
    let cleanup: (() => void) | undefined;

    void import("@/lib/comms-signaling").then(({ subscribeIncomingCalls }) => {
      if (cancelled) return;
      cleanup = subscribeIncomingCalls({
        groupId,
        groupName: squadName,
        userCode: activeCode,
        onIncomingCall: (call) => {
          if (commsOpenChannelRef.current === call.channelId) return;
          setIncomingCall(call);
        },
        onCallEnded: (endedChannelId) => {
          setIncomingCall((prev) =>
            prev?.channelId === endedChannelId ? null : prev
          );
        },
      });
    });

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [groupId, squadName, memberProfile?.friendCode, deviceUserCode]);

  // Auto-dismiss incoming nudge alert banner after 10s
  useEffect(() => {
    if (!nudgeAlert) return;
    const timer = window.setTimeout(() => setNudgeAlert(null), 10000);
    return () => window.clearTimeout(timer);
  }, [nudgeAlert]);

  const handleOnboardingComplete = async (profile: MemberProfile) => {
    const isSwitching =
      profile.inviteCode !== inviteCode ||
      profile.userName.trim().toLowerCase() !==
        (memberProfileRef.current?.userName ?? "").trim().toLowerCase();

    memberProfileRef.current = profile;
    setMemberProfile(profile);
    setSquadName(profile.groupName);
    setInviteCode(profile.inviteCode);
    setCurrentMemberId(profile.memberId);
    currentMemberIdRef.current = profile.memberId;
    if (profile.groupId !== "local-demo") {
      setGroupId(profile.groupId);
    }
    if (isSwitching) {
      linkedMasjidIdRef.current = null;
      setMasjids([]);
      setSuggestedMasjids([]);
      setFriendships([]);
      setSquadMembers([
        {
          id: profile.memberId,
          name: profile.userName,
          initials: makeInitials(profile.userName),
          choice: "joining",
          tone: "secondary",
        },
      ]);
      setMemberCount(1);
      try {
        window.localStorage.removeItem(STORAGE_KEYS.masjids);
      } catch {
        // ignore
      }
    }
    setInitialJoinCode("");
    clearUrlDeepLinkParam("join");

    try {
      window.localStorage.setItem(
        STORAGE_KEYS.memberProfile,
        JSON.stringify(profile)
      );
    } catch {
      // ignore
    }

    const userProf = await ensureUserProfile({
      userName: profile.userName,
      profileId: profile.profileId ?? deviceProfileIdRef.current,
      friendCode: profile.friendCode ?? deviceUserCodeRef.current,
    }).catch(() => null);

    if (userProf) {
      saveDeviceProfileId(userProf.id);
      setDeviceProfileId(userProf.id);
      deviceProfileIdRef.current = userProf.id;
    }
    const cleanUserName = saveDisplayName(profile.userName);
    setDisplayName(cleanUserName);
    displayNameRef.current = cleanUserName;

    const enriched: MemberProfile = userProf
      ? {
          ...profile,
          userName: cleanUserName || userProf.userName,
          profileId: userProf.id,
          friendCode: userProf.friendCode,
        }
      : {
          ...profile,
          friendCode: profile.friendCode ?? deviceUserCodeRef.current,
        };

    memberProfileRef.current = enriched;
    setMemberProfile(enriched);
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.memberProfile,
        JSON.stringify(enriched)
      );
    } catch {
      // ignore
    }

    await Promise.all([
      enriched.profileId
        ? fetchFriendships(enriched.profileId)
            .then((list) => setFriendships(list))
            .catch(() => {})
        : Promise.resolve(),
      loadSquadBootstrap(
        enriched.inviteCode,
        activePrayerRef.current,
        enriched.memberId,
        true,
        enriched.friendCode ?? deviceUserCodeRef.current,
        enriched.profileId ?? deviceProfileIdRef.current
      ).catch(() => {}),
    ]);

    setIsOnboardingOpen(false);
  };

  const handleCompleteWelcomeName = async (enteredName: string) => {
    const cleanName = saveDisplayName(enteredName);
    const code = deviceUserCodeRef.current || getOrCreateDeviceUserCode();
    setDisplayName(cleanName);
    displayNameRef.current = cleanName;
    setIsWelcomeNameOpen(false);

    const activeInvite = memberProfileRef.current?.inviteCode || DEFAULT_INVITE_CODE;
    const joined = await joinSquadInSupabase({
      userName: cleanName,
      inviteCode: activeInvite,
      profileId: deviceProfileIdRef.current,
      friendCode: code,
    }).catch(() => ({ profile: undefined }));

    if (joined.profile) {
      await handleOnboardingComplete(joined.profile);
    } else {
      const updatedProf = await updateUserProfileAndMemberName({
        profileId: deviceProfileIdRef.current,
        friendCode: code,
        displayName: cleanName,
      }).catch(() => null);
      if (updatedProf) {
        saveDeviceProfileId(updatedProf.id);
        setDeviceProfileId(updatedProf.id);
        deviceProfileIdRef.current = updatedProf.id;
      }
    }

    const pending = pendingDeepLinkRef.current;
    pendingDeepLinkRef.current = null;
    if (pending === "join") {
      setIsOnboardingOpen(true);
    } else if (pending === "friend") {
      setIsFriendsOpen(true);
    }
  };

  const handleUpdateDisplayName = async (nextName: string) => {
    const cleanName = saveDisplayName(nextName);
    if (!cleanName) return;

    setDisplayName(cleanName);
    displayNameRef.current = cleanName;

    const code =
      memberProfileRef.current?.friendCode ||
      deviceUserCodeRef.current ||
      getOrCreateDeviceUserCode();
    const profId =
      memberProfileRef.current?.profileId ?? deviceProfileIdRef.current;

    if (memberProfileRef.current) {
      const updatedLocal: MemberProfile = {
        ...memberProfileRef.current,
        userName: cleanName,
        friendCode: code,
      };
      memberProfileRef.current = updatedLocal;
      setMemberProfile(updatedLocal);
      try {
        window.localStorage.setItem(
          STORAGE_KEYS.memberProfile,
          JSON.stringify(updatedLocal)
        );
      } catch {
        // ignore
      }
    }

    setSquadMembers((prev) =>
      prev.map((m) =>
        m.id === currentMemberIdRef.current
          ? { ...m, name: cleanName, initials: makeInitials(cleanName) }
          : m
      )
    );

    const updatedProf = await updateUserProfileAndMemberName({
      profileId: profId,
      friendCode: code,
      displayName: cleanName,
      groupId,
      memberId: currentMemberIdRef.current,
    }).catch(() => null);

    if (updatedProf) {
      saveDeviceProfileId(updatedProf.id);
      setDeviceProfileId(updatedProf.id);
      deviceProfileIdRef.current = updatedProf.id;
    }
  };

  const handleSendFriendRequest = async (
    query: string
  ): Promise<{ ok: boolean; message: string }> => {
    const activeProfileId =
      memberProfile?.profileId ?? deviceProfileIdRef.current;
    if (!activeProfileId) {
      return {
        ok: false,
        message: "Connecting your profile to Supabase — please retry in a moment.",
      };
    }

    const res = await sendFriendRequest({
      requesterId: activeProfileId,
      query,
    });
    if (res.error || !res.friendship) {
      return { ok: false, message: res.error ?? "Could not send request." };
    }

    setFriendships((prev) => {
      if (prev.some((f) => f.id === res.friendship!.id)) return prev;
      return [res.friendship!, ...prev];
    });
    return {
      ok: true,
      message: `Friend request sent to ${res.friendship.friend.userName}!`,
    };
  };

  const handleRespondFriendRequest = (
    friendshipId: string,
    status: "accepted" | "declined"
  ) => {
    // 0 ms optimistic update
    setFriendships((prev) =>
      prev.map((f) => (f.id === friendshipId ? { ...f, status } : f))
    );
    void respondToFriendRequest(friendshipId, status).then((ok) => {
      if (ok && status === "accepted") {
        void refreshUserAndFriendMasjids();
      }
    });
  };

  const handleAddFriendToSquad = async (
    friend: UserProfileRecord
  ): Promise<{ ok: boolean; message: string }> => {
    if (!groupId) {
      return {
        ok: false,
        message: "Connect to a live Supabase squad to add friends.",
      };
    }

    const res = await addFriendToSquad({ groupId, friend });
    if (res.alreadyInSquad) {
      return {
        ok: true,
        message: `${friend.userName} is already in ${squadName}.`,
      };
    }
    if (res.error || !res.member) {
      return { ok: false, message: res.error ?? "Unable to add friend." };
    }

    setSquadMembers((prev) => {
      if (
        prev.some(
          (m) => m.name.trim().toLowerCase() === res.member!.name.toLowerCase()
        )
      ) {
        return prev;
      }
      const next = [...prev, res.member!];
      setMemberCount(next.length);
      try {
        window.localStorage.setItem(
          STORAGE_KEYS.squadMembers,
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      return next;
    });

    return {
      ok: true,
      message: `Added ${friend.userName} to ${squadName}! They now share polls & Quick Chat.`,
    };
  };

  const handleDismissIosTip = () => {
    setShowIosInstallTip(false);
    try {
      window.localStorage.setItem(STORAGE_KEYS.iosTipDismissed, "true");
    } catch {
      // ignore
    }
  };

  const handleSelectTheme = (next: ThemeId) => {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, next);
    } catch {
      // ignore
    }
  };

  const handleSelectPollChoice = (
    choice: PollChoice,
    prayerName: PrayerName = activePrayerRef.current
  ) => {
    // 0 ms optimistic update
    setMyChoice(choice);
    setSquadMembers((prev) => {
      const next = prev.map((m) =>
        m.id === currentMemberId ? { ...m, choice } : m
      );
      try {
        window.localStorage.setItem(
          STORAGE_KEYS.squadMembers,
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      return next;
    });
    try {
      window.localStorage.setItem(STORAGE_KEYS.pollChoice, choice);
    } catch {
      // ignore
    }

    // Background Supabase upsert
    if (groupId) {
      void upsertSalahPoll({
        groupId,
        prayerName,
        memberId: currentMemberId,
        status: choice,
      });
    }
  };

  const handleToggleAdhanAudio = () => {
    const next = !adhanAudioEnabled;
    if (next) {
      unlockAdhanAlertAudio();
    } else {
      stopAdhanAlertClip();
      setAdhanAlertBanner(null);
      setPushStatusLabel(null);
    }

    setAdhanAudioEnabled(next);
    try {
      window.localStorage.setItem(STORAGE_KEYS.adhanAudio, String(next));
    } catch {
      // ignore
    }

    if (next) {
      void subscribeBrowserToSalahPush({
        userCode: memberProfile?.friendCode ?? inviteCode,
        lat: activeCoordsRef.current.lat,
        lng: activeCoordsRef.current.lng,
        masjidId: linkedMasjid?.id ?? null,
        enabledPrayers,
      }).then((res) => {
        if (res.status === "subscribed") {
          setPushStatusLabel("Push alerts active");
        } else if (res.status === "denied") {
          setPushStatusLabel("Notifications blocked • In-app Adhan ON");
        } else {
          setPushStatusLabel("In-app Adhan ON");
        }
      });
    }
  };

  const handleTogglePrayerAlert = (prayer: PrayerName) => {
    setEnabledPrayers((prev) => {
      const next: EnabledPrayersMap = {
        ...prev,
        [prayer]: prev[prayer] === false,
      };
      try {
        window.localStorage.setItem(
          STORAGE_KEYS.enabledPrayers,
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      if (adhanAudioEnabled) {
        void syncPushPreferencesIfSubscribed({
          userCode: memberProfile?.friendCode ?? inviteCode,
          lat: activeCoordsRef.current.lat,
          lng: activeCoordsRef.current.lng,
          masjidId: linkedMasjid?.id ?? null,
          enabledPrayers: next,
        });
      }
      return next;
    });
  };

  const handleTestAdhanAlert = () => {
    unlockAdhanAlertAudio();
    if (!adhanAudioEnabled) {
      setAdhanAudioEnabled(true);
      try {
        window.localStorage.setItem(STORAGE_KEYS.adhanAudio, "true");
      } catch {
        // ignore
      }
    }

    const prayerKeyMap: Record<PrayerName, string> = {
      Fajr: adhanTimes.fajr,
      Dhuhr: adhanTimes.dhuhr,
      Asr: adhanTimes.asr,
      Maghrib: adhanTimes.maghrib,
      Isha: adhanTimes.isha,
    };
    const previewPrayer = nextTarget.prayer;
    const previewTime = prayerKeyMap[previewPrayer] || nextTarget.adhanTime;

    setAdhanAlertBanner({ prayer: previewPrayer, time: previewTime });
    playAdhanAlertClip();

    void subscribeBrowserToSalahPush({
      userCode: memberProfile?.friendCode ?? inviteCode,
      lat: activeCoordsRef.current.lat,
      lng: activeCoordsRef.current.lng,
      masjidId: linkedMasjid?.id ?? null,
      enabledPrayers,
    }).then((res) => {
      if (res.status === "subscribed") {
        setPushStatusLabel("Push alerts active");
      } else if (res.status === "denied") {
        setPushStatusLabel("Notifications blocked • In-app Adhan ON");
      } else {
        setPushStatusLabel("In-app Adhan ON");
      }
    });
  };

  // Foreground 5-Salah live clock alert watcher (fires opening ~6.5s Adhan once per prayer per day)
  useEffect(() => {
    if (!adhanAudioEnabled || typeof window === "undefined") return;

    const prayerSchedule: Array<{ prayer: PrayerName; time: string }> = [
      { prayer: "Fajr", time: adhanTimes.fajr },
      { prayer: "Dhuhr", time: adhanTimes.dhuhr },
      { prayer: "Asr", time: adhanTimes.asr },
      { prayer: "Maghrib", time: adhanTimes.maghrib },
      { prayer: "Isha", time: adhanTimes.isha },
    ];

    const checkSalahClock = () => {
      const now = new Date();
      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      const firedKey = `jamaah_adhan_fired_${getTodayDateKey()}`;

      let firedSet: Record<string, boolean> = {};
      try {
        const raw = window.localStorage.getItem(firedKey);
        if (raw) firedSet = JSON.parse(raw) as Record<string, boolean>;
      } catch {
        firedSet = {};
      }

      for (const entry of prayerSchedule) {
        if (enabledPrayers[entry.prayer] === false) continue;
        if (firedSet[entry.prayer]) continue;
        const targetMinutes = parseTimeToMinutes(entry.time);
        if (targetMinutes === null || targetMinutes !== nowMinutes) continue;

        firedSet[entry.prayer] = true;
        try {
          window.localStorage.setItem(firedKey, JSON.stringify(firedSet));
        } catch {
          // ignore
        }
        setAdhanAlertBanner({ prayer: entry.prayer, time: entry.time });
        playAdhanAlertClip();
        break;
      }
    };

    checkSalahClock();
    const timer = window.setInterval(checkSalahClock, 1000);
    return () => window.clearInterval(timer);
  }, [adhanAudioEnabled, adhanTimes, enabledPrayers]);

  const persistMasjids = (next: MasjidRecord[]) => {
    setMasjids(next);
    try {
      window.localStorage.setItem(STORAGE_KEYS.masjids, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleConfirmMasjid = (masjidId: string) => {
    const prev = masjids.find((m) => m.id === masjidId);
    if (!prev) return;
    const updated = confirmMasjidRecord(prev);

    persistMasjids(masjids.map((m) => (m.id === masjidId ? updated : m)));

    if (updated !== prev) {
      void syncConfirmMasjid(prev, updated);
    }
  };

  const handleFlagMasjid = (masjidId: string) => {
    const prev = masjids.find((m) => m.id === masjidId);
    if (!prev) return;
    const { updated, rolledBack } = flagMasjidWrongTime(prev);

    persistMasjids(masjids.map((m) => (m.id === masjidId ? updated : m)));
    void syncFlagMasjid(updated, rolledBack);
  };

  const handleSubmitMasjidUpdate = (
    masjidId: string,
    update: { name: string; area: string; timetable: PrayerTimetable }
  ): { mode: "applied" | "pending_quorum" } => {
    const prev = masjids.find((m) => m.id === masjidId);
    if (!prev) return { mode: "applied" };

    const author = memberProfile?.userName ?? "You";
    const res = applyMasjidTimetableUpdate(prev, update.timetable, author, {
      name: update.name,
      area: update.area,
    });

    const updatedMasjid = res.updated;
    const nextList = masjids.map((m) => (m.id === masjidId ? updatedMasjid : m));

    persistMasjids(nextList);

    void syncUpdateMasjidTimetable(prev, updatedMasjid, res.mode);
    if (groupId) {
      void broadcastMasjidUpdate(groupId, updatedMasjid);
    }

    return { mode: res.mode };
  };

  const handleCreateMasjid = (masjid: MasjidRecord) => {
    persistMasjids([masjid, ...masjids]);
    setSuggestedMasjids((prev) => prev.filter((m) => m.id !== masjid.id));
    void syncCreateMasjid(masjid, memberProfileRef.current?.friendCode);
  };

  const handleAdoptSuggestedMasjid = (masjid: MasjidRecord) => {
    const adopted: MasjidRecord = {
      ...masjid,
      suggestedByNames: undefined,
    };
    setSuggestedMasjids((prev) => prev.filter((m) => m.id !== masjid.id));
    if (!masjids.some((m) => m.id === masjid.id)) {
      persistMasjids([adopted, ...masjids]);
    }
    const userCode = memberProfileRef.current?.friendCode;
    if (userCode) {
      void addUserMasjid(userCode, masjid.id);
    }
  };

  const handleLinkMasjid = (masjidId: string) => {
    const target = masjids.find((m) => m.id === masjidId);
    if (!target) return;
    linkedMasjidIdRef.current = masjidId;
    const linkedTarget: MasjidRecord = { ...target, isLinked: true };
    persistMasjids(
      masjids.map((m) => ({
        ...m,
        isLinked: m.id === masjidId,
      }))
    );
    if (groupId) {
      void updateGroupLinkedMasjid(groupId, linkedTarget);
      void broadcastMasjidUpdate(groupId, linkedTarget);
    }
  };

  const handleSendMessage = (text: string) => {
    const now = new Date();
    const timeLabel = now.toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
    const newId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `c-${Date.now()}`;

    const senderName =
      memberProfile?.userName || displayNameRef.current || "Member";
    const senderInitials = makeInitials(senderName);

    const newMsg: ChatMessage = {
      id: newId,
      sender: senderName,
      initials: senderInitials,
      text,
      timestamp: timeLabel,
      isSelf: true,
      tone: "self",
    };

    const next = [...messages, newMsg];
    setMessages(next);
    try {
      window.localStorage.setItem(STORAGE_KEYS.chat, JSON.stringify(next));
    } catch {
      // ignore
    }

    if (groupId) {
      void insertGroupMessage({
        id: newId,
        groupId,
        senderName: newMsg.sender,
        senderInitials: newMsg.initials,
        message: text,
      });
    }
  };

  const handleNudgeGroup = (prayerName: PrayerName, pendingCount: number) => {
    const senderName =
      memberProfile?.userName || displayNameRef.current || "Member";
    const pingText = `🔔 ${senderName} nudged pending members for ${prayerName} Jama'ah`;

    handleSendMessage(pingText);

    if (groupId) {
      void broadcastSquadNudge(groupId, {
        senderId: currentMemberId,
        senderName,
        prayerName,
        pendingCount,
        timestamp: new Date().toISOString(),
      });
    }
  };

  const handleToggleBookmark = (hadithId: string) => {
    const next = bookmarkedIds.includes(hadithId)
      ? bookmarkedIds.filter((id) => id !== hadithId)
      : [...bookmarkedIds, hadithId];
    setBookmarkedIds(next);
    try {
      window.localStorage.setItem(STORAGE_KEYS.bookmarks, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleToggleReadComplete = (articleId: string) => {
    const next = completedReadIds.includes(articleId)
      ? completedReadIds
      : [...completedReadIds, articleId];
    setCompletedReadIds(next);
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.completedReads,
        JSON.stringify(next)
      );
    } catch {
      // ignore
    }
  };

  const joiningCount =
    squadMembers.filter(
      (m) => m.id !== currentMemberId && m.choice === "joining"
    ).length + (myChoice === "joining" ? 1 : 0);

  const pendingFriendCount = friendships.filter(
    (f) => f.direction === "incoming" && f.status === "pending"
  ).length;

  const displayFriendCode =
    memberProfile?.friendCode || deviceUserCode;
  const activeDisplayName =
    memberProfile?.userName || displayName || "Member";

  const handleOpenGroupComms = (initialTab: "chat" | "call") => {
    void import("@/lib/commsAudio").then((m) => m.unlockCommsAudio());
    setCommsDrawer({
      target: {
        type: "group",
        channelId: `group:${groupId || inviteCode}`,
        title: squadName,
        subtitle: "Squad chat & voice call",
      },
      initialTab,
      autoAcceptCall: null,
    });
  };

  const handleOpenFriendComms = (
    friend: UserProfileRecord,
    initialTab: "chat" | "call"
  ) => {
    void import("@/lib/commsAudio").then((m) => m.unlockCommsAudio());
    const myCode = (displayFriendCode || "DEVICE").trim().toUpperCase();
    const peerCode = friend.friendCode.trim().toUpperCase();
    const sorted = [myCode, peerCode].sort();
    setIsFriendsOpen(false);
    setCommsDrawer({
      target: {
        type: "dm",
        channelId: `dm:${sorted[0]}_${sorted[1]}`,
        title: friend.userName,
        subtitle: friend.friendCode,
        peerCode,
      },
      initialTab,
      autoAcceptCall: null,
    });
  };

  const handleAcceptIncomingCall = () => {
    if (!incomingCall) return;
    const call = incomingCall;
    setIncomingCall(null);
    void import("@/lib/commsAudio").then((m) => {
      m.unlockCommsAudio();
      m.stopGroupRingtone();
    });
    setCommsDrawer({
      target: {
        type: call.targetType,
        channelId: call.channelId,
        title:
          call.targetType === "group" ? call.targetTitle : call.callerName,
        subtitle:
          call.targetType === "group"
            ? `Incoming group call from ${call.callerName}`
            : `Direct voice call • ${call.callerCode}`,
        peerCode: call.targetType === "dm" ? call.callerCode : undefined,
      },
      initialTab: "call",
      autoAcceptCall: call,
    });
  };

  const handleDeclineIncomingCall = () => {
    const call = incomingCall;
    setIncomingCall(null);
    void import("@/lib/commsAudio").then((m) => m.stopGroupRingtone());
    if (call) {
      void import("@/lib/comms-signaling").then(({ sendRingSignalToChannel }) =>
        sendRingSignalToChannel(`ring:${call.channelId}`, "call-declined", {
          channelId: call.channelId,
          declinerCode: displayFriendCode,
        })
      );
    }
  };

  return (
    <div className="min-h-screen w-full max-w-[390px] mx-auto bg-surface flex flex-col relative">
      {/* Real-Time Nudge Alert Banner */}
      {nudgeAlert && (
        <div
          role="alert"
          aria-live="assertive"
          className="sticky top-0 z-40 mx-page-margin mt-2 rounded-lg bg-primary-container border border-primary/60 text-on-primary-container px-3 py-2.5 flex items-center justify-between gap-gutter-sm stitch-adhan-glow"
        >
          <p className="font-label text-label-md leading-snug">
            🔔 {nudgeAlert.senderName} nudged the squad for {nudgeAlert.prayerName} Jama&apos;ah!
          </p>
          <button
            type="button"
            onClick={() => setNudgeAlert(null)}
            aria-label="Dismiss nudge alert"
            className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-on-primary-container hover:bg-primary/20"
          >
            <AppIcon name="close" className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Foreground 5-Salah Adhan Alert Banner */}
      {adhanAlertBanner && (
        <div
          role="alert"
          aria-live="assertive"
          className="sticky top-0 z-40 mx-page-margin mt-2 rounded-lg bg-secondary/20 border border-secondary/60 text-on-surface px-3 py-2.5 flex items-center justify-between gap-gutter-sm stitch-adhan-glow"
        >
          <p className="font-label text-label-md leading-snug text-secondary">
            🕌 {adhanAlertBanner.prayer} Adhan • {adhanAlertBanner.time}
          </p>
          <button
            type="button"
            onClick={() => {
              stopAdhanAlertClip();
              setAdhanAlertBanner(null);
            }}
            aria-label="Dismiss Adhan alert"
            className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-secondary hover:bg-secondary/20"
          >
            <AppIcon name="close" className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Incoming Group / 1-to-1 Voice Call Banner */}
      {incomingCall && (
        <div
          role="alert"
          aria-live="assertive"
          className="sticky top-0 z-40 mx-page-margin mt-2 rounded-lg bg-surface-container border border-secondary/70 px-3 py-2.5 flex items-center justify-between gap-gutter-sm stitch-adhan-glow"
        >
          <div className="min-w-0">
            <p className="font-label text-label-md text-on-surface truncate">
              {incomingCall.targetType === "group"
                ? `${incomingCall.callerName} is calling the group`
                : `${incomingCall.callerName} is calling you`}
            </p>
            <p className="font-body text-body-sm text-on-surface-muted truncate">
              {incomingCall.targetTitle}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleAcceptIncomingCall}
              className="min-h-[36px] px-3 py-1.5 rounded-md bg-secondary text-on-secondary font-label text-label-sm hover:opacity-90"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={handleDeclineIncomingCall}
              className="min-h-[36px] px-2.5 py-1.5 rounded-md bg-error-container text-on-error-container font-label text-label-sm hover:opacity-90"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {activeTab === "today" && (
        <TodayScreen
          theme={theme}
          onSelectTheme={handleSelectTheme}
          squadName={squadName}
          inviteCode={inviteCode}
          memberCount={memberCount}
          isLivePresence={isLivePresence || isSupabaseSynced}
          linkedMasjid={linkedMasjid}
          localTimetable={localTimetable}
          locationLabel={locationLabel}
          adhanTimes={adhanTimes}
          adhanAudioEnabled={adhanAudioEnabled}
          onToggleAdhanAudio={handleToggleAdhanAudio}
          enabledPrayers={enabledPrayers}
          onTogglePrayerAlert={handleTogglePrayerAlert}
          onTestAdhanAlert={handleTestAdhanAlert}
          pushStatusLabel={pushStatusLabel}
          myChoice={myChoice}
          onSelectPollChoice={handleSelectPollChoice}
          squadMembers={squadMembers}
          currentMemberId={currentMemberId}
          displayName={displayName}
          showIosInstallTip={showIosInstallTip}
          onDismissIosTip={handleDismissIosTip}
          pendingFriendCount={pendingFriendCount}
          onNudgeGroup={handleNudgeGroup}
          onOpenFriends={() => setIsFriendsOpen(true)}
          onOpenSquadSheet={() => setIsOnboardingOpen(true)}
          onOpenChat={() => setIsChatOpen(true)}
          onOpenGroupComms={handleOpenGroupComms}
          onOpenMasjids={() => setActiveTab("masjids")}
        />
      )}

      {activeTab === "masjids" && (
        <MasjidsScreen
          theme={theme}
          onSelectTheme={handleSelectTheme}
          masjids={masjids}
          suggestedMasjids={suggestedMasjids}
          adhanTimes={adhanTimes}
          squadName={squadName}
          isLiveSynced={isSupabaseSynced}
          onConfirmMasjid={handleConfirmMasjid}
          onFlagMasjid={handleFlagMasjid}
          onOpenUpdateSheet={(masjid) => setEditingMasjid(masjid)}
          onOpenAddSheet={() => setIsAddMasjidOpen(true)}
          onLinkMasjid={handleLinkMasjid}
          onAdoptSuggestedMasjid={handleAdoptSuggestedMasjid}
        />
      )}

      {activeTab === "learn" && (
        <LearnNamazScreen theme={theme} onSelectTheme={handleSelectTheme} />
      )}

      {activeTab === "hadith" && (
        <HadithScreen
          theme={theme}
          onSelectTheme={handleSelectTheme}
          adhanTimes={adhanTimes}
          squadName={squadName}
          bookmarkedIds={bookmarkedIds}
          onToggleBookmark={handleToggleBookmark}
          completedReadIds={completedReadIds}
          onToggleReadComplete={handleToggleReadComplete}
          onShareHadithToGroup={(text) =>
            handleSendMessage(`📖 Daily Hadith: ${text}`)
          }
        />
      )}

      <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} />

      {/* First-Time Display Name Setup Modal */}
      {isWelcomeNameOpen && (
        <WelcomeNameModal
          deviceUserCode={deviceUserCode}
          initialName={displayName ?? ""}
          onContinue={handleCompleteWelcomeName}
        />
      )}

      {/* First-Time Onboarding & Squad Switcher Sheet */}
      {isOnboardingOpen && (
        <SquadOnboardingSheet
          currentProfile={memberProfile}
          deviceUserCode={deviceUserCode}
          displayName={displayName}
          defaultMasjidId={null}
          initialInviteCode={initialJoinCode}
          canDismiss={true}
          onComplete={handleOnboardingComplete}
          onClose={() => {
            setIsOnboardingOpen(false);
            setInitialJoinCode("");
            clearUrlDeepLinkParam("join");
          }}
        />
      )}

      {/* Screen 5: Update Masjid Timings Sheet */}
      {editingMasjid && (
        <UpdateMasjidSheet
          masjid={editingMasjid}
          adhanTimes={adhanTimes}
          isLiveSynced={isSupabaseSynced}
          onClose={() => setEditingMasjid(null)}
          onSubmitUpdate={handleSubmitMasjidUpdate}
        />
      )}

      {/* Add Masjid Sheet */}
      {isAddMasjidOpen && (
        <AddMasjidSheet
          adhanTimes={adhanTimes}
          onClose={() => setIsAddMasjidOpen(false)}
          onCreateMasjid={handleCreateMasjid}
        />
      )}

      {/* Screen 6: Group Quick Chat Sheet */}
      {isChatOpen && (
        <QuickChatSheet
          squadName={squadName}
          nextPrayer={nextTarget.prayer}
          activeCount={joiningCount}
          linkedMasjidName={linkedMasjid?.name ?? "Adhan Times"}
          isLiveSynced={isSupabaseSynced}
          pendingFriendCount={pendingFriendCount}
          messages={messages}
          onSendMessage={handleSendMessage}
          onOpenFriends={() => setIsFriendsOpen(true)}
          onClose={() => setIsChatOpen(false)}
        />
      )}

      {/* Friends & Friend-to-Squad Invite Sheet */}
      {isFriendsOpen && (
        <FriendsSheet
          squadName={squadName}
          myUserName={activeDisplayName}
          myFriendCode={displayFriendCode}
          initialFriendCode={initialFriendCode}
          friendships={friendships}
          squadMembers={squadMembers}
          onSendRequest={handleSendFriendRequest}
          onRespondRequest={handleRespondFriendRequest}
          onAddFriendToSquad={handleAddFriendToSquad}
          onUpdateDisplayName={handleUpdateDisplayName}
          onOpenFriendComms={handleOpenFriendComms}
          onClose={() => {
            setIsFriendsOpen(false);
            setInitialFriendCode("");
            clearUrlDeepLinkParam("friend");
          }}
        />
      )}

      {/* Lazy-Loaded 1-to-1 & Group Chat + Voice Call Drawer */}
      {commsDrawer && (
        <FriendCommsDrawer
          target={commsDrawer.target}
          initialTab={commsDrawer.initialTab}
          currentUserCode={displayFriendCode}
          currentUserName={activeDisplayName}
          autoAcceptCall={commsDrawer.autoAcceptCall}
          onClose={() => setCommsDrawer(null)}
        />
      )}
    </div>
  );
}
