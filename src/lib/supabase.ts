import {
  createClient,
  type RealtimeChannel,
  type SupabaseClient,
} from "@supabase/supabase-js";
import { generateCryptoUserCode } from "@/lib/device-profile";
import type {
  ChatMessage,
  FriendshipItem,
  MasjidRecord,
  MemberProfile,
  NudgeBroadcastPayload,
  PendingMasjidProposal,
  PollChoice,
  PrayerName,
  PrayerTimetable,
  SquadMember,
  UserProfileRecord,
} from "@/lib/types";

let client: SupabaseClient | null = null;
const activeGroupChannels = new Map<string, RealtimeChannel>();

export function getSupabaseClient(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;

  if (!client) {
    client = createClient(url, anonKey);
  }
  return client;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function generateInviteCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

export function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function generateFriendCode(_userName?: string): string {
  return generateCryptoUserCode();
}

export async function ensureUserProfile(params: {
  userName?: string | null;
  profileId?: string | null;
  friendCode?: string | null;
}): Promise<UserProfileRecord | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const cleanInputName = params.userName?.trim() || "";
  const cleanFriendCode = params.friendCode?.trim().toUpperCase() || "";

  let existing: {
    id: string;
    user_name: string;
    friend_code: string;
    avatar_initials: string | null;
  } | null = null;

  if (params.profileId && isUuid(params.profileId)) {
    const { data } = await supabase
      .from("user_profiles")
      .select("id, user_name, friend_code, avatar_initials")
      .eq("id", params.profileId)
      .maybeSingle();
    if (data) existing = data;
  }

  if (!existing && cleanFriendCode) {
    const { data } = await supabase
      .from("user_profiles")
      .select("id, user_name, friend_code, avatar_initials")
      .eq("friend_code", cleanFriendCode)
      .maybeSingle();
    if (data) existing = data;
  }

  if (existing) {
    const shouldUpdateName =
      Boolean(cleanInputName) &&
      cleanInputName !== "Member" &&
      existing.user_name !== cleanInputName;

    if (shouldUpdateName) {
      const nextInitials = makeInitials(cleanInputName);
      await supabase
        .from("user_profiles")
        .update({
          user_name: cleanInputName,
          avatar_initials: nextInitials,
        })
        .eq("id", existing.id);

      return {
        id: existing.id,
        userName: cleanInputName,
        friendCode: existing.friend_code,
        avatarInitials: nextInitials,
      };
    }

    return {
      id: existing.id,
      userName: existing.user_name,
      friendCode: existing.friend_code,
      avatarInitials:
        existing.avatar_initials ?? makeInitials(existing.user_name),
    };
  }

  const insertName = cleanInputName || "Member";
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const code =
      attempt === 0 && cleanFriendCode
        ? cleanFriendCode
        : generateCryptoUserCode();

    const { data: inserted, error } = await supabase
      .from("user_profiles")
      .insert({
        user_name: insertName,
        friend_code: code,
        avatar_initials: makeInitials(insertName),
      })
      .select("id, user_name, friend_code, avatar_initials")
      .single();

    if (!error && inserted) {
      return {
        id: inserted.id,
        userName: inserted.user_name,
        friendCode: inserted.friend_code,
        avatarInitials:
          inserted.avatar_initials ?? makeInitials(inserted.user_name),
      };
    }
  }

  return null;
}

export async function updateUserProfileAndMemberName(params: {
  profileId?: string | null;
  friendCode?: string | null;
  displayName: string;
  groupId?: string | null;
  memberId?: string | null;
}): Promise<UserProfileRecord | null> {
  const cleanName = params.displayName.trim();
  if (!cleanName) return null;

  const profile = await ensureUserProfile({
    userName: cleanName,
    profileId: params.profileId,
    friendCode: params.friendCode,
  });

  const supabase = getSupabaseClient();
  if (
    supabase &&
    params.groupId &&
    isUuid(params.groupId) &&
    params.memberId &&
    isUuid(params.memberId)
  ) {
    await supabase
      .from("group_members")
      .update({
        user_name: cleanName,
        avatar_initials: makeInitials(cleanName),
      })
      .eq("id", params.memberId)
      .eq("group_id", params.groupId);
  }

  return profile;
}

function formatRelativeLabel(isoString?: string | null, prefix = "Updated"): string {
  if (!isoString) return `${prefix} recently`;
  const diffMs = Date.now() - new Date(isoString).getTime();
  if (Number.isNaN(diffMs) || diffMs < 60_000) return `${prefix} just now`;
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${prefix} ${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${prefix} ${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${prefix} ${days}d ago`;
}

function formatChatTime(isoString?: string | null): string {
  if (!isoString) {
    return new Date().toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
  }
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function toneForIndex(index: number): "secondary" | "primary" | "neutral" {
  const tones: Array<"secondary" | "primary" | "neutral"> = [
    "secondary",
    "primary",
    "neutral",
  ];
  return tones[index % tones.length];
}

export interface SquadBootstrapData {
  groupId: string;
  squadName: string;
  inviteCode: string;
  linkedMasjidId: string | null;
  currentMemberId: string;
  members: SquadMember[];
  pollsByPrayer: Record<string, Record<string, PollChoice>>;
  messages: ChatMessage[];
  masjids: MasjidRecord[];
  suggestedMasjids: MasjidRecord[];
}

interface DbMasjidRow {
  id: string;
  name: string;
  area: string;
  city: string | null;
  distance_label: string | null;
  walk_label: string | null;
  is_verified: boolean;
  confirmations_count: number;
  flags_count: number;
  pending_proposal: PendingMasjidProposal | null;
  rollback_notice: string | null;
  created_at: string;
  masjid_timings:
    | {
        fajr: string | null;
        dhuhr: string | null;
        asr: string | null;
        maghrib: string | null;
        maghrib_offset: number | null;
        isha: string | null;
        jumuah: string | null;
        updated_at: string | null;
      }
    | Array<{
        fajr: string | null;
        dhuhr: string | null;
        asr: string | null;
        maghrib: string | null;
        maghrib_offset: number | null;
        isha: string | null;
        jumuah: string | null;
        updated_at: string | null;
      }>
    | null;
}

interface DbHistoryRow {
  masjid_id: string;
  snapshot: PrayerTimetable;
  saved_at: string;
}

function mapMasjidRows(
  rows: DbMasjidRow[],
  historyRows: DbHistoryRow[],
  linkedMasjidId: string | null
): MasjidRecord[] {
  const latestHistoryByMasjid = new Map<string, PrayerTimetable>();
  for (const h of historyRows) {
    if (!latestHistoryByMasjid.has(h.masjid_id) && h.snapshot) {
      latestHistoryByMasjid.set(h.masjid_id, h.snapshot);
    }
  }

  return rows.map((row) => {
    const rawTiming = Array.isArray(row.masjid_timings)
      ? row.masjid_timings[0]
      : row.masjid_timings;
    const timetable: PrayerTimetable = {
      fajr: rawTiming?.fajr ?? "5:45 AM",
      dhuhr: rawTiming?.dhuhr ?? "1:30 PM",
      asr: rawTiming?.asr ?? "4:45 PM",
      maghrib: rawTiming?.maghrib ?? undefined,
      maghribOffset: rawTiming?.maghrib_offset ?? 5,
      isha: rawTiming?.isha ?? "8:30 PM",
      jumuah: rawTiming?.jumuah ?? "1:15 PM",
    };

    return {
      id: row.id,
      name: row.name,
      area: row.area,
      city: row.city ?? undefined,
      isLinked: linkedMasjidId ? row.id === linkedMasjidId : false,
      verified: Boolean(row.is_verified),
      updatedLabel: formatRelativeLabel(rawTiming?.updated_at ?? row.created_at),
      confirmCount: row.confirmations_count ?? 0,
      flagCount: row.flags_count ?? 0,
      rollbackNotice: row.rollback_notice ?? undefined,
      timetable,
      previousTimetable: latestHistoryByMasjid.get(row.id),
      pendingProposal: row.pending_proposal ?? null,
    };
  });
}

export async function fetchMasjidsFromSupabase(
  linkedMasjidId: string | null
): Promise<MasjidRecord[] | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const [{ data: masjidRows, error: masjidErr }, { data: historyRows }] =
    await Promise.all([
      supabase
        .from("masjids")
        .select(
          "id, name, area, city, distance_label, walk_label, is_verified, confirmations_count, flags_count, pending_proposal, rollback_notice, created_at, masjid_timings(fajr, dhuhr, asr, maghrib, maghrib_offset, isha, jumuah, updated_at)"
        )
        .order("confirmations_count", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("masjid_timing_history")
        .select("masjid_id, snapshot, saved_at")
        .order("saved_at", { ascending: false }),
    ]);

  if (masjidErr || !masjidRows) return null;

  return mapMasjidRows(
    masjidRows as unknown as DbMasjidRow[],
    (historyRows ?? []) as DbHistoryRow[],
    linkedMasjidId
  );
}

export async function fetchMasjidsForUserAndFriends(params: {
  userCode?: string | null;
  profileId?: string | null;
  linkedMasjidId?: string | null;
}): Promise<{ myMasjids: MasjidRecord[]; suggestedMasjids: MasjidRecord[] } | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const cleanUserCode = params.userCode?.trim().toUpperCase() || null;
  const linkedId =
    params.linkedMasjidId && isUuid(params.linkedMasjidId)
      ? params.linkedMasjidId
      : null;

  const myMasjidIds = new Set<string>();
  const friendNamesByMasjidId = new Map<string, string[]>();

  if (cleanUserCode) {
    const { data: userRows } = await supabase
      .from("user_masjids")
      .select("masjid_id")
      .eq("user_code", cleanUserCode);
    for (const r of userRows ?? []) {
      if (r.masjid_id) myMasjidIds.add(r.masjid_id);
    }
  }

  if (params.profileId && isUuid(params.profileId)) {
    const { data: friendRows } = await supabase
      .from("friendships")
      .select("requester_id, addressee_id")
      .eq("status", "accepted")
      .or(
        `requester_id.eq.${params.profileId},addressee_id.eq.${params.profileId}`
      );

    const otherProfileIds = Array.from(
      new Set(
        (friendRows ?? []).map((f) =>
          f.requester_id === params.profileId ? f.addressee_id : f.requester_id
        )
      )
    );

    if (otherProfileIds.length > 0) {
      const { data: friendProfiles } = await supabase
        .from("user_profiles")
        .select("user_name, friend_code")
        .in("id", otherProfileIds);

      const nameByCode = new Map<string, string>();
      const friendCodes: string[] = [];
      for (const p of friendProfiles ?? []) {
        const code = p.friend_code?.trim().toUpperCase();
        if (code) {
          friendCodes.push(code);
          nameByCode.set(code, p.user_name);
        }
      }

      if (friendCodes.length > 0) {
        const { data: friendMasjidRows } = await supabase
          .from("user_masjids")
          .select("user_code, masjid_id")
          .in("user_code", friendCodes);

        for (const row of friendMasjidRows ?? []) {
          const fName = nameByCode.get(row.user_code.trim().toUpperCase());
          if (!row.masjid_id || !fName) continue;
          const existingNames = friendNamesByMasjidId.get(row.masjid_id) ?? [];
          if (!existingNames.includes(fName)) {
            friendNamesByMasjidId.set(row.masjid_id, [...existingNames, fName]);
          }
        }
      }
    }
  }

  const allIds = Array.from(
    new Set([
      ...myMasjidIds,
      ...friendNamesByMasjidId.keys(),
      ...(linkedId ? [linkedId] : []),
    ])
  );

  if (allIds.length === 0) {
    return { myMasjids: [], suggestedMasjids: [] };
  }

  const [{ data: masjidRows, error: masjidErr }, { data: historyRows }] =
    await Promise.all([
      supabase
        .from("masjids")
        .select(
          "id, name, area, city, distance_label, walk_label, is_verified, confirmations_count, flags_count, pending_proposal, rollback_notice, created_at, masjid_timings(fajr, dhuhr, asr, maghrib, maghrib_offset, isha, jumuah, updated_at)"
        )
        .in("id", allIds)
        .order("created_at", { ascending: false }),
      supabase
        .from("masjid_timing_history")
        .select("masjid_id, snapshot, saved_at")
        .in("masjid_id", allIds)
        .order("saved_at", { ascending: false }),
    ]);

  if (masjidErr || !masjidRows) return null;

  const mapped = mapMasjidRows(
    masjidRows as unknown as DbMasjidRow[],
    (historyRows ?? []) as DbHistoryRow[],
    linkedId
  );

  const myMasjids: MasjidRecord[] = [];
  const suggestedMasjids: MasjidRecord[] = [];

  for (const m of mapped) {
    if (myMasjidIds.has(m.id) || (linkedId && m.id === linkedId)) {
      myMasjids.push(m);
    } else if (friendNamesByMasjidId.has(m.id)) {
      suggestedMasjids.push({
        ...m,
        suggestedByNames: friendNamesByMasjidId.get(m.id),
      });
    }
  }

  myMasjids.sort((a, b) => Number(b.isLinked) - Number(a.isLinked));

  return { myMasjids, suggestedMasjids };
}

export async function addUserMasjid(
  userCode: string,
  masjidId: string
): Promise<boolean> {
  const supabase = getSupabaseClient();
  const cleanCode = userCode.trim().toUpperCase();
  if (!supabase || !cleanCode || !isUuid(masjidId)) return false;

  const { error } = await supabase.from("user_masjids").upsert(
    {
      user_code: cleanCode,
      masjid_id: masjidId,
    },
    { onConflict: "user_code,masjid_id" }
  );

  return !error;
}

export async function fetchSquadBootstrap(
  inviteCode: string,
  activePrayer: PrayerName,
  preferredMemberId?: string,
  userCode?: string | null,
  profileId?: string | null
): Promise<SquadBootstrapData | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const { data: groupRow, error: groupErr } = await supabase
    .from("groups")
    .select("id, name, invite_code, masjid_id")
    .eq("invite_code", inviteCode.trim().toUpperCase())
    .maybeSingle();

  if (groupErr || !groupRow) return null;

  const today = getTodayDateKey();

  const [
    { data: memberRows },
    { data: pollRows },
    { data: messageRows },
    masjidBuckets,
  ] = await Promise.all([
    supabase
      .from("group_members")
      .select("id, user_name, avatar_initials, role, joined_at")
      .eq("group_id", groupRow.id)
      .order("joined_at", { ascending: true }),
    supabase
      .from("salah_polls")
      .select("prayer_name, member_id, status")
      .eq("group_id", groupRow.id)
      .eq("prayer_date", today),
    supabase
      .from("group_messages")
      .select("id, sender_name, sender_initials, message, created_at")
      .eq("group_id", groupRow.id)
      .order("created_at", { ascending: true })
      .limit(100),
    fetchMasjidsForUserAndFriends({
      userCode,
      profileId,
      linkedMasjidId: groupRow.masjid_id,
    }),
  ]);

  const pollsByPrayer: Record<string, Record<string, PollChoice>> = {};
  for (const row of pollRows ?? []) {
    if (!pollsByPrayer[row.prayer_name]) {
      pollsByPrayer[row.prayer_name] = {};
    }
    pollsByPrayer[row.prayer_name][row.member_id] = row.status as PollChoice;
  }

  const rawMembers = memberRows ?? [];
  const preferredMember = preferredMemberId
    ? rawMembers.find((m) => m.id === preferredMemberId)
    : undefined;
  const selfMember =
    preferredMember ??
    rawMembers.find((m) => m.role === "admin") ??
    rawMembers[0] ??
    null;
  const currentMemberId = selfMember?.id ?? "m-adil";

  const members: SquadMember[] = rawMembers.map((m, idx) => ({
    id: m.id,
    name: m.user_name,
    initials: m.avatar_initials ?? m.user_name.slice(0, 1).toUpperCase(),
    choice: pollsByPrayer[activePrayer]?.[m.id] ?? null,
    tone: toneForIndex(idx),
  }));

  const messages: ChatMessage[] = (messageRows ?? []).map((msg, idx) => {
    const isSelf =
      msg.sender_name === "You" ||
      (selfMember
        ? msg.sender_name.toLowerCase() === selfMember.user_name.toLowerCase()
        : false);
    return {
      id: msg.id,
      sender: msg.sender_name,
      initials:
        msg.sender_initials ?? msg.sender_name.slice(0, 2).toUpperCase(),
      text: msg.message,
      timestamp: formatChatTime(msg.created_at),
      isSelf,
      tone: isSelf ? "self" : toneForIndex(idx),
    };
  });

  return {
    groupId: groupRow.id,
    squadName: groupRow.name,
    inviteCode: groupRow.invite_code,
    linkedMasjidId: groupRow.masjid_id,
    currentMemberId,
    members,
    pollsByPrayer,
    messages,
    masjids: masjidBuckets?.myMasjids ?? [],
    suggestedMasjids: masjidBuckets?.suggestedMasjids ?? [],
  };
}

export async function joinSquadInSupabase(params: {
  userName: string;
  inviteCode: string;
  profileId?: string | null;
  friendCode?: string | null;
}): Promise<{ profile?: MemberProfile; error?: string }> {
  const supabase = getSupabaseClient();
  const cleanName = params.userName.trim();
  const cleanCode = params.inviteCode.trim().toUpperCase();

  if (!cleanName) return { error: "Please enter your name." };
  if (cleanCode.length !== 6) {
    return { error: "Invite code must be 6 characters (e.g., FAJR42)." };
  }

  if (!supabase) {
    if (cleanCode === "FAJR42") {
      return {
        profile: {
          memberId: "m-adil",
          userName: cleanName,
          groupId: "local-demo",
          inviteCode: "FAJR42",
          groupName: "Hostel Squad",
        },
      };
    }
    return { error: "Offline — only cached Demo Squad (FAJR42) is available." };
  }

  const { data: groupRow, error: groupErr } = await supabase
    .from("groups")
    .select("id, name, invite_code")
    .eq("invite_code", cleanCode)
    .maybeSingle();

  if (groupErr) {
    return { error: "Could not reach Supabase. Please try again." };
  }
  if (!groupRow) {
    return {
      error: `No squad found with invite code "${cleanCode}". Double-check or create a new squad.`,
    };
  }

  const { data: existingMembers } = await supabase
    .from("group_members")
    .select("id, user_name")
    .eq("group_id", groupRow.id);

  const matched = (existingMembers ?? []).find(
    (m) => m.user_name.trim().toLowerCase() === cleanName.toLowerCase()
  );

  if (matched) {
    const profileRecord = await ensureUserProfile({
      userName: matched.user_name,
      profileId: params.profileId,
      friendCode: params.friendCode,
    });
    return {
      profile: {
        profileId: profileRecord?.id,
        friendCode: profileRecord?.friendCode ?? params.friendCode ?? undefined,
        memberId: matched.id,
        userName: matched.user_name,
        groupId: groupRow.id,
        inviteCode: groupRow.invite_code,
        groupName: groupRow.name,
      },
    };
  }

  const { data: inserted, error: insertErr } = await supabase
    .from("group_members")
    .insert({
      group_id: groupRow.id,
      user_name: cleanName,
      avatar_initials: makeInitials(cleanName),
      role: "member",
    })
    .select("id, user_name")
    .single();

  if (insertErr || !inserted) {
    return { error: "Could not join squad. Please try again." };
  }

  const profileRecord = await ensureUserProfile({
    userName: inserted.user_name,
    profileId: params.profileId,
    friendCode: params.friendCode,
  });

  return {
    profile: {
      profileId: profileRecord?.id,
      friendCode: profileRecord?.friendCode ?? params.friendCode ?? undefined,
      memberId: inserted.id,
      userName: inserted.user_name,
      groupId: groupRow.id,
      inviteCode: groupRow.invite_code,
      groupName: groupRow.name,
    },
  };
}

export async function createSquadInSupabase(params: {
  userName: string;
  squadName: string;
  defaultMasjidId?: string | null;
  profileId?: string | null;
  friendCode?: string | null;
}): Promise<{ profile?: MemberProfile; error?: string }> {
  const supabase = getSupabaseClient();
  const cleanUser = params.userName.trim();
  const cleanSquad = params.squadName.trim();

  if (!cleanUser) return { error: "Please enter your name." };
  if (!cleanSquad) return { error: "Please enter a squad name." };

  if (!supabase) {
    return {
      error: "Creating a new squad requires an active Supabase connection.",
    };
  }

  const masjidId =
    params.defaultMasjidId && isUuid(params.defaultMasjidId)
      ? params.defaultMasjidId
      : null;

  let createdGroup: { id: string; name: string; invite_code: string } | null =
    null;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const code = generateInviteCode();
    const { data, error } = await supabase
      .from("groups")
      .insert({
        name: cleanSquad,
        invite_code: code,
        masjid_id: masjidId,
      })
      .select("id, name, invite_code")
      .single();

    if (!error && data) {
      createdGroup = data;
      break;
    }
  }

  if (!createdGroup) {
    return { error: "Could not create squad right now. Please try again." };
  }

  const { data: memberRow, error: memberErr } = await supabase
    .from("group_members")
    .insert({
      group_id: createdGroup.id,
      user_name: cleanUser,
      avatar_initials: makeInitials(cleanUser),
      role: "admin",
    })
    .select("id, user_name")
    .single();

  if (memberErr || !memberRow) {
    return { error: "Squad created, but failed to add your member profile." };
  }

  const profileRecord = await ensureUserProfile({
    userName: memberRow.user_name,
    profileId: params.profileId,
    friendCode: params.friendCode,
  });

  return {
    profile: {
      profileId: profileRecord?.id,
      friendCode: profileRecord?.friendCode ?? params.friendCode ?? undefined,
      memberId: memberRow.id,
      userName: memberRow.user_name,
      groupId: createdGroup.id,
      inviteCode: createdGroup.invite_code,
      groupName: createdGroup.name,
    },
  };
}

export async function fetchFriendships(
  profileId: string
): Promise<FriendshipItem[]> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(profileId)) return [];

  const { data: rows, error } = await supabase
    .from("friendships")
    .select("id, requester_id, addressee_id, status, created_at")
    .or(`requester_id.eq.${profileId},addressee_id.eq.${profileId}`)
    .order("created_at", { ascending: false });

  if (error || !rows || rows.length === 0) return [];

  const otherIds = Array.from(
    new Set(
      rows.map((r) =>
        r.requester_id === profileId ? r.addressee_id : r.requester_id
      )
    )
  );

  const { data: profiles } = await supabase
    .from("user_profiles")
    .select("id, user_name, friend_code, avatar_initials")
    .in("id", otherIds);

  const profileMap = new Map(
    (profiles ?? []).map((p) => [
      p.id,
      {
        id: p.id,
        userName: p.user_name,
        friendCode: p.friend_code,
        avatarInitials: p.avatar_initials ?? makeInitials(p.user_name),
      } satisfies UserProfileRecord,
    ])
  );

  const items: FriendshipItem[] = [];
  for (const row of rows) {
    const isIncoming = row.addressee_id === profileId;
    const otherId = isIncoming ? row.requester_id : row.addressee_id;
    const friend = profileMap.get(otherId);
    if (!friend) continue;
    items.push({
      id: row.id,
      direction: isIncoming ? "incoming" : "outgoing",
      status: row.status as "pending" | "accepted" | "declined",
      friend,
      createdAt: row.created_at,
    });
  }
  return items;
}

export async function sendFriendRequest(params: {
  requesterId: string;
  query: string;
}): Promise<{ friendship?: FriendshipItem; error?: string }> {
  const supabase = getSupabaseClient();
  const trimmed = params.query.trim();
  if (!trimmed) return { error: "Enter a friend code or name." };
  if (!supabase || !isUuid(params.requesterId)) {
    return { error: "Connect to Supabase to send friend requests." };
  }

  const upperCode = trimmed.toUpperCase();
  let { data: target } = await supabase
    .from("user_profiles")
    .select("id, user_name, friend_code, avatar_initials")
    .eq("friend_code", upperCode)
    .neq("id", params.requesterId)
    .maybeSingle();

  if (!target) {
    const { data: byName } = await supabase
      .from("user_profiles")
      .select("id, user_name, friend_code, avatar_initials")
      .ilike("user_name", trimmed)
      .neq("id", params.requesterId)
      .limit(1)
      .maybeSingle();
    target = byName ?? null;
  }

  if (!target) {
    return {
      error: `No user found matching "${trimmed}". Try a code like TARIQ-4096 or BILAL-2048.`,
    };
  }

  const { data: existingRows } = await supabase
    .from("friendships")
    .select("id, requester_id, addressee_id, status")
    .or(
      `and(requester_id.eq.${params.requesterId},addressee_id.eq.${target.id}),and(requester_id.eq.${target.id},addressee_id.eq.${params.requesterId})`
    );

  const existing = existingRows?.[0];
  if (existing) {
    if (existing.status === "accepted") {
      return { error: `You are already friends with ${target.user_name}.` };
    }
    if (existing.status === "pending") {
      return {
        error:
          existing.addressee_id === params.requesterId
            ? `${target.user_name} already sent you a request — accept it below!`
            : `Friend request already sent to ${target.user_name}.`,
      };
    }
    await supabase
      .from("friendships")
      .update({
        requester_id: params.requesterId,
        addressee_id: target.id,
        status: "pending",
      })
      .eq("id", existing.id);

    return {
      friendship: {
        id: existing.id,
        direction: "outgoing",
        status: "pending",
        friend: {
          id: target.id,
          userName: target.user_name,
          friendCode: target.friend_code,
          avatarInitials:
            target.avatar_initials ?? makeInitials(target.user_name),
        },
        createdAt: new Date().toISOString(),
      },
    };
  }

  const { data: inserted, error: insertErr } = await supabase
    .from("friendships")
    .insert({
      requester_id: params.requesterId,
      addressee_id: target.id,
      status: "pending",
    })
    .select("id, created_at")
    .single();

  if (insertErr || !inserted) {
    return { error: "Could not send friend request. Please try again." };
  }

  return {
    friendship: {
      id: inserted.id,
      direction: "outgoing",
      status: "pending",
      friend: {
        id: target.id,
        userName: target.user_name,
        friendCode: target.friend_code,
        avatarInitials:
          target.avatar_initials ?? makeInitials(target.user_name),
      },
      createdAt: inserted.created_at,
    },
  };
}

export async function respondToFriendRequest(
  friendshipId: string,
  status: "accepted" | "declined"
): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(friendshipId)) return false;

  const { error } = await supabase
    .from("friendships")
    .update({ status })
    .eq("id", friendshipId);

  return !error;
}

export async function addFriendToSquad(params: {
  groupId: string;
  friend: UserProfileRecord;
}): Promise<{
  member?: SquadMember;
  alreadyInSquad?: boolean;
  error?: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(params.groupId)) {
    return { error: "Squad is not synced to Supabase yet." };
  }

  const { data: existing } = await supabase
    .from("group_members")
    .select("id, user_name, avatar_initials")
    .eq("group_id", params.groupId)
    .ilike("user_name", params.friend.userName)
    .limit(1)
    .maybeSingle();

  if (existing) {
    return { alreadyInSquad: true };
  }

  const { data: inserted, error } = await supabase
    .from("group_members")
    .insert({
      group_id: params.groupId,
      user_name: params.friend.userName,
      avatar_initials: params.friend.avatarInitials,
      role: "member",
    })
    .select("id, user_name, avatar_initials")
    .single();

  if (error || !inserted) {
    return { error: "Could not add friend to squad." };
  }

  return {
    member: {
      id: inserted.id,
      name: inserted.user_name,
      initials:
        inserted.avatar_initials ?? makeInitials(inserted.user_name),
      choice: null,
      tone: "secondary",
    },
  };
}

export function subscribeToFriendships(
  profileId: string,
  onRefresh: () => void
): () => void {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(profileId)) return () => {};

  let timer: ReturnType<typeof setTimeout> | null = null;
  const trigger = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      onRefresh();
    }, 200);
  };

  const channel = supabase
    .channel(`friends:${profileId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "friendships" },
      (payload) => {
        const row = (payload.new || payload.old) as {
          requester_id?: string;
          addressee_id?: string;
        } | null;
        if (
          !row ||
          row.requester_id === profileId ||
          row.addressee_id === profileId
        ) {
          trigger();
        }
      }
    )
    .subscribe();

  return () => {
    if (timer) clearTimeout(timer);
    supabase.removeChannel(channel);
  };
}

export async function upsertSalahPoll(params: {
  groupId: string;
  prayerName: PrayerName;
  memberId: string;
  status: PollChoice;
}): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(params.groupId) || !isUuid(params.memberId)) return;

  await supabase.from("salah_polls").upsert(
    {
      group_id: params.groupId,
      prayer_name: params.prayerName,
      prayer_date: getTodayDateKey(),
      member_id: params.memberId,
      status: params.status,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "group_id,prayer_name,prayer_date,member_id" }
  );
}

export async function insertGroupMessage(params: {
  id: string;
  groupId: string;
  senderName: string;
  senderInitials: string;
  message: string;
}): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(params.groupId)) return;

  await supabase.from("group_messages").insert({
    id: isUuid(params.id) ? params.id : undefined,
    group_id: params.groupId,
    sender_name: params.senderName,
    sender_initials: params.senderInitials,
    message: params.message,
  });
}

export async function upsertMasjidToSupabase(
  masjid: MasjidRecord
): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(masjid.id)) return false;

  const { error: masjidErr } = await supabase.from("masjids").upsert(
    {
      id: masjid.id,
      name: masjid.name,
      area: masjid.area,
      city: masjid.city ?? "India",
      distance_label: masjid.distanceLabel ?? "",
      walk_label: masjid.walkLabel ?? "",
      is_verified: masjid.verified,
      confirmations_count: masjid.confirmCount,
      flags_count: masjid.flagCount,
      pending_proposal: masjid.pendingProposal ?? null,
      rollback_notice: masjid.rollbackNotice ?? null,
    },
    { onConflict: "id" }
  );
  if (masjidErr) return false;

  const { error: timingErr } = await supabase.from("masjid_timings").upsert(
    {
      masjid_id: masjid.id,
      fajr: masjid.timetable.fajr,
      dhuhr: masjid.timetable.dhuhr,
      asr: masjid.timetable.asr,
      maghrib: masjid.timetable.maghrib ?? null,
      maghrib_offset: masjid.timetable.maghribOffset,
      isha: masjid.timetable.isha,
      jumuah: masjid.timetable.jumuah,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "masjid_id" }
  );

  return !timingErr;
}

export async function updateGroupLinkedMasjid(
  groupId: string,
  masjid: MasjidRecord
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(groupId) || !isUuid(masjid.id)) return;

  await upsertMasjidToSupabase(masjid);
  await supabase
    .from("groups")
    .update({ masjid_id: masjid.id })
    .eq("id", groupId);
}

export async function syncCreateMasjid(
  masjid: MasjidRecord,
  userCode?: string | null
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(masjid.id)) return;

  const ok = await upsertMasjidToSupabase(masjid);
  if (!ok) return;

  const ops: Array<PromiseLike<unknown>> = [
    supabase.from("timing_confirmations").insert({
      masjid_id: masjid.id,
      action: "confirm",
    }),
  ];

  if (userCode?.trim()) {
    ops.push(addUserMasjid(userCode, masjid.id));
  }

  await Promise.all(ops);
}

export async function syncConfirmMasjid(
  prev: MasjidRecord,
  next: MasjidRecord
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(next.id)) return;

  await upsertMasjidToSupabase(next);

  const ops: Array<PromiseLike<unknown>> = [
    supabase.from("timing_confirmations").insert({
      masjid_id: next.id,
      action: "confirm",
    }),
  ];

  // If a pending proposal reached 2-person quorum and promoted to live timings
  if (prev.pendingProposal && !next.pendingProposal) {
    ops.push(
      supabase.from("masjid_timing_history").insert({
        masjid_id: next.id,
        snapshot: prev.timetable,
      })
    );
  }

  await Promise.all(ops);
}

export async function syncFlagMasjid(
  next: MasjidRecord,
  _rolledBack: boolean
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(next.id)) return;

  await upsertMasjidToSupabase(next);
  await supabase.from("timing_confirmations").insert({
    masjid_id: next.id,
    action: "flag",
  });
}

export async function syncUpdateMasjidTimetable(
  prev: MasjidRecord,
  next: MasjidRecord,
  mode: "applied" | "pending_quorum",
  options?: { groupId?: string | null; linkToGroup?: boolean }
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(next.id)) return;

  await upsertMasjidToSupabase(next);

  const ops: Array<PromiseLike<unknown>> = [];

  if (options?.linkToGroup && options.groupId && isUuid(options.groupId)) {
    ops.push(
      supabase
        .from("groups")
        .update({ masjid_id: next.id })
        .eq("id", options.groupId)
    );
  }

  const timetableChanged =
    prev.timetable.fajr !== next.timetable.fajr ||
    prev.timetable.dhuhr !== next.timetable.dhuhr ||
    prev.timetable.asr !== next.timetable.asr ||
    (prev.timetable.maghrib ?? "") !== (next.timetable.maghrib ?? "") ||
    prev.timetable.maghribOffset !== next.timetable.maghribOffset ||
    prev.timetable.isha !== next.timetable.isha ||
    prev.timetable.jumuah !== next.timetable.jumuah;

  if (mode === "applied" && timetableChanged) {
    ops.push(
      supabase.from("masjid_timing_history").insert({
        masjid_id: next.id,
        snapshot: prev.timetable,
      })
    );
  }

  if (ops.length > 0) {
    await Promise.all(ops);
  }
}

export function subscribeToSquadAndMasjids(params: {
  groupId: string;
  currentUserName?: string;
  onPollChange: (payload: {
    prayerName: string;
    prayerDate: string;
    memberId: string;
    status: PollChoice;
  }) => void;
  onNewMessage: (msg: ChatMessage) => void;
  onNudgeReceived?: (nudge: NudgeBroadcastPayload) => void;
  onMasjidUpdated?: (masjid: MasjidRecord) => void;
  onGroupMasjidChange?: (masjidId: string | null) => void;
  onMasjidsRefresh: () => void;
}): () => void {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(params.groupId)) return () => {};

  let refreshTimer: ReturnType<typeof setTimeout> | null = null;
  const scheduleMasjidsRefresh = () => {
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      refreshTimer = null;
      params.onMasjidsRefresh();
    }, 300);
  };

  const channel = supabase
    .channel(`group:${params.groupId}`, {
      config: { broadcast: { self: false } },
    })
    .on("broadcast", { event: "nudge" }, ({ payload }) => {
      const nudge = payload as NudgeBroadcastPayload | undefined;
      if (nudge?.senderName && nudge?.prayerName) {
        params.onNudgeReceived?.(nudge);
      }
    })
    .on("broadcast", { event: "masjid_updated" }, ({ payload }) => {
      const updated = (payload as { masjid?: MasjidRecord } | undefined)?.masjid;
      if (updated?.id && updated?.name) {
        params.onMasjidUpdated?.(updated);
      }
    })
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "salah_polls",
        filter: `group_id=eq.${params.groupId}`,
      },
      (payload) => {
        const row = payload.new as {
          prayer_name?: string;
          prayer_date?: string;
          member_id?: string;
          status?: PollChoice;
        };
        if (row?.prayer_name && row?.member_id && row?.status) {
          params.onPollChange({
            prayerName: row.prayer_name,
            prayerDate: row.prayer_date ?? getTodayDateKey(),
            memberId: row.member_id,
            status: row.status,
          });
        }
      }
    )
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "group_messages",
        filter: `group_id=eq.${params.groupId}`,
      },
      (payload) => {
        const row = payload.new as {
          id?: string;
          sender_name?: string;
          sender_initials?: string | null;
          message?: string;
          created_at?: string;
        };
        if (row?.id && row?.sender_name && row?.message) {
          const isSelf =
            row.sender_name === "You" ||
            (params.currentUserName
              ? row.sender_name.toLowerCase() ===
                params.currentUserName.toLowerCase()
              : false);
          params.onNewMessage({
            id: row.id,
            sender: row.sender_name,
            initials:
              row.sender_initials ??
              row.sender_name.slice(0, 2).toUpperCase(),
            text: row.message,
            timestamp: formatChatTime(row.created_at),
            isSelf,
            tone: isSelf ? "self" : "neutral",
          });
        }
      }
    )
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "groups",
        filter: `id=eq.${params.groupId}`,
      },
      (payload) => {
        const row = payload.new as { masjid_id?: string | null } | null;
        if (row && "masjid_id" in row) {
          params.onGroupMasjidChange?.(row.masjid_id ?? null);
        }
      }
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "user_masjids" },
      () => {
        scheduleMasjidsRefresh();
      }
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "masjids" },
      () => {
        scheduleMasjidsRefresh();
      }
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "masjid_timings" },
      () => {
        scheduleMasjidsRefresh();
      }
    )
    .subscribe();

  activeGroupChannels.set(params.groupId, channel);

  return () => {
    if (refreshTimer) clearTimeout(refreshTimer);
    activeGroupChannels.delete(params.groupId);
    supabase.removeChannel(channel);
  };
}

async function sendGroupBroadcast(
  groupId: string,
  event: string,
  payload: Record<string, unknown>
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !isUuid(groupId)) return;

  const existing = activeGroupChannels.get(groupId);
  if (existing) {
    await existing.send({ type: "broadcast", event, payload });
    return;
  }

  const tempChannel = supabase.channel(`group:${groupId}`);
  tempChannel.subscribe(async (status) => {
    if (status === "SUBSCRIBED") {
      await tempChannel.send({ type: "broadcast", event, payload });
      supabase.removeChannel(tempChannel);
    }
  });
}

export async function broadcastSquadNudge(
  groupId: string,
  payload: NudgeBroadcastPayload
): Promise<void> {
  await sendGroupBroadcast(groupId, "nudge", payload as unknown as Record<string, unknown>);
}

export async function broadcastMasjidUpdate(
  groupId: string,
  masjid: MasjidRecord
): Promise<void> {
  await sendGroupBroadcast(groupId, "masjid_updated", { masjid });
}

/**
 * Subscribes to a Supabase Realtime presence channel for live squad member count.
 * Falls back gracefully to local squad count when Supabase env vars are not configured.
 */
export function subscribeSquadPresence(
  inviteCode: string,
  fallbackCount: number,
  onMemberCountChange: (count: number, isLive: boolean) => void
): () => void {
  const supabase = getSupabaseClient();
  if (!supabase) {
    onMemberCountChange(fallbackCount, false);
    return () => {};
  }

  const channel = supabase.channel(`squad:${inviteCode}`, {
    config: {
      presence: { key: `member-${Math.random().toString(36).slice(2, 8)}` },
    },
  });

  channel
    .on("presence", { event: "sync" }, () => {
      const state = channel.presenceState();
      const activeCount = Object.keys(state).length;
      onMemberCountChange(Math.max(fallbackCount, activeCount), true);
    })
    .subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await channel.track({ joinedAt: new Date().toISOString() });
      }
    });

  return () => {
    supabase.removeChannel(channel);
  };
}
