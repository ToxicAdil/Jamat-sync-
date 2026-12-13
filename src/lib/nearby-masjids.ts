import { FALLBACK_ADHAN_TIMES } from "@/data/initial-data";
import {
  addMinutesToTime,
  cleanAlAdhanTimeTo12h,
} from "@/lib/aladhan";
import type {
  DailyAdhanTimes,
  MasjidRecord,
  PrayerTimetable,
} from "@/lib/types";

export interface ResolvedLocation {
  lat: number;
  lng: number;
  area: string;
  city: string;
  source: "gps" | "ip" | "fallback" | "override" | "manual";
  permissionDenied?: boolean;
}

export interface ManualLocation {
  lat: number;
  lng: number;
  label: string;
}

export interface LocationSearchResult {
  lat: number;
  lng: number;
  label: string;
  city: string;
  area: string;
}

const MANUAL_LOCATION_STORAGE_KEY = "jamaah_manual_location";

export function getSavedManualLocation(): ManualLocation | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(MANUAL_LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ManualLocation>;
    if (
      typeof parsed.lat === "number" &&
      Number.isFinite(parsed.lat) &&
      typeof parsed.lng === "number" &&
      Number.isFinite(parsed.lng) &&
      typeof parsed.label === "string" &&
      parsed.label.trim()
    ) {
      return { lat: parsed.lat, lng: parsed.lng, label: parsed.label.trim() };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveManualLocation(loc: ManualLocation | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!loc) {
      window.localStorage.removeItem(MANUAL_LOCATION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(
        MANUAL_LOCATION_STORAGE_KEY,
        JSON.stringify(loc)
      );
    }
  } catch {
    // ignore storage errors
  }
}

export interface NearbyDiscoveryResult {
  location: ResolvedLocation;
  adhan: DailyAdhanTimes | null;
  defaultTimetable: PrayerTimetable;
  nearbyMasjids: MasjidRecord[];
}

const BHOPAL_FALLBACK: ResolvedLocation = {
  lat: 23.2599,
  lng: 77.4126,
  area: "Ashoka Garden",
  city: "Bhopal",
  source: "fallback",
};

const KNOWN_MASJID_COORDS: Record<string, { lat: number; lng: number }> = {
  noormasjid: { lat: 23.2575, lng: 77.4368 },
  masjidebilal: { lat: 23.2314, lng: 77.4342 },
  masjidalfalah: { lat: 23.255, lng: 77.4395 },
};

const DEFAULT_FALLBACK_TIMETABLE: PrayerTimetable = {
  fajr: "5:45 AM",
  dhuhr: "1:30 PM",
  asr: "4:45 PM",
  maghribOffset: 5,
  isha: "8:30 PM",
  jumuah: "1:30 PM",
};

/**
 * Computes exact great-circle distance in kilometers using the Haversine formula.
 */
export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistanceKm(distKm: number): string {
  if (distKm < 1) {
    return `${Math.round(distKm * 1000)} m away`;
  }
  const rounded = distKm < 10 ? distKm.toFixed(1) : String(Math.round(distKm));
  return `${rounded} km away`;
}

export function formatWalkMinutes(distKm: number): string {
  const mins = Math.max(1, Math.round((distKm * 1000) / 80));
  return `${mins} min walk`;
}

/**
 * Strips leftover ?lat=&lng= test query parameters cleanly without reloading.
 */
export function clearLatLngQueryParams(): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (url.searchParams.has("lat") || url.searchParams.has("lng")) {
    url.searchParams.delete("lat");
    url.searchParams.delete("lng");
    const nextUrl = url.pathname + (url.search ? url.search : "");
    window.history.replaceState({}, "", nextUrl);
  }
}

/**
 * Produces a deterministic RFC-4122-shaped UUID from an OSM element type & numeric ID
 * so discovered masjids share a consistent primary key across clients in Supabase.
 */
export function osmElementToUuid(type: string, id: number): string {
  const prefixDigit = type === "way" ? "2" : type === "relation" ? "3" : "1";
  const hex = Math.abs(Math.floor(id)).toString(16).padStart(11, "0").slice(-11);
  return `00000000-0000-4000-8000-${prefixDigit}${hex}`;
}

function normalizeMasjidName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 5000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function reverseGeocodeNominatim(
  lat: number,
  lng: number
): Promise<{ area: string; city: string } | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&zoom=14&addressdetails=1`;
    const res = await fetchWithTimeout(
      url,
      { headers: { Accept: "application/json" } },
      4500
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      address?: {
        neighbourhood?: string;
        suburb?: string;
        quarter?: string;
        city_district?: string;
        town?: string;
        village?: string;
        city?: string;
        state_district?: string;
        state?: string;
      };
    };
    const addr = data.address;
    if (!addr) return null;
    const city =
      addr.city ||
      addr.town ||
      addr.state_district ||
      addr.village ||
      addr.state ||
      "Local City";
    const area =
      addr.neighbourhood ||
      addr.suburb ||
      addr.quarter ||
      addr.city_district ||
      addr.town ||
      addr.village ||
      city;
    return { area, city };
  } catch {
    return null;
  }
}

function requestGeolocationOnce(
  options: PositionOptions,
  guardMs: number
): Promise<{
  coords: { lat: number; lng: number } | null;
  permissionDenied: boolean;
}> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.resolve({ coords: null, permissionDenied: false });
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (
      coords: { lat: number; lng: number } | null,
      permissionDenied = false
    ) => {
      if (settled) return;
      settled = true;
      clearTimeout(guard);
      resolve({ coords, permissionDenied });
    };
    const guard = setTimeout(() => finish(null, false), guardMs);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        finish(
          {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          },
          false
        );
      },
      (err) => {
        finish(null, err.code === 1);
      },
      options
    );
  });
}

async function getBrowserCoords(): Promise<{
  coords: { lat: number; lng: number } | null;
  permissionDenied: boolean;
}> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return { coords: null, permissionDenied: false };
  }

  // Try fresh high-accuracy GPS first (never serve stale cached coordinates)
  const highAcc = await requestGeolocationOnce(
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    10500
  );
  if (highAcc.coords || highAcc.permissionDenied) {
    return highAcc;
  }

  // Desktop / indoor fallback to standard accuracy
  return requestGeolocationOnce(
    { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 },
    5500
  );
}

async function getIpLookupCoords(): Promise<{
  lat: number;
  lng: number;
  city?: string;
  area?: string;
} | null> {
  // Provider 1: ipapi.co
  try {
    const res = await fetchWithTimeout("https://ipapi.co/json/", {}, 3000);
    if (res.ok) {
      const json = (await res.json()) as {
        latitude?: number;
        longitude?: number;
        city?: string;
        region?: string;
      };
      if (
        typeof json.latitude === "number" &&
        typeof json.longitude === "number"
      ) {
        return {
          lat: json.latitude,
          lng: json.longitude,
          city: json.city || json.region,
          area: json.city || json.region,
        };
      }
    }
  } catch {
    // Fall through to Provider 2
  }

  // Provider 2: free.freeipapi.com
  try {
    const res = await fetchWithTimeout(
      "https://free.freeipapi.com/api/v1/json",
      {},
      3500
    );
    if (res.ok) {
      const json = (await res.json()) as {
        latitude?: number;
        longitude?: number;
        cityName?: string;
        regionName?: string;
      };
      if (
        typeof json.latitude === "number" &&
        typeof json.longitude === "number"
      ) {
        return {
          lat: json.latitude,
          lng: json.longitude,
          city: json.cityName || json.regionName,
          area: json.cityName || json.regionName,
        };
      }
    }
  } catch {
    // Fall through to Bhopal fallback
  }

  return null;
}

/**
 * Searches Indian cities or neighborhoods using OpenStreetMap Nominatim (free, zero API key),
 * falling back to Komoot Photon if Nominatim rate-limits.
 */
export async function searchLocationsIndia(
  query: string
): Promise<LocationSearchResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&limit=5&addressdetails=1&q=${encodeURIComponent(
      trimmed
    )}`;
    const res = await fetchWithTimeout(
      url,
      { headers: { Accept: "application/json" } },
      5000
    );
    if (res.ok) {
      const rows = (await res.json()) as Array<{
        lat?: string;
        lon?: string;
        display_name?: string;
        name?: string;
        address?: {
          neighbourhood?: string;
          suburb?: string;
          city_district?: string;
          town?: string;
          village?: string;
          city?: string;
          state_district?: string;
          state?: string;
        };
      }>;

      const parsed: LocationSearchResult[] = [];
      for (const item of rows) {
        const lat = parseFloat(item.lat ?? "");
        const lng = parseFloat(item.lon ?? "");
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        const addr = item.address ?? {};
        const city =
          addr.city ||
          addr.town ||
          addr.state_district ||
          addr.village ||
          addr.state ||
          item.name ||
          trimmed;
        const area =
          addr.neighbourhood ||
          addr.suburb ||
          addr.city_district ||
          item.name ||
          city;
        const shortParts = (item.display_name ?? "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 3);
        const label =
          shortParts.length > 0
            ? shortParts.join(", ")
            : area !== city
            ? `${area}, ${city}`
            : city;
        parsed.push({ lat, lng, label, city, area });
      }
      if (parsed.length > 0) return parsed;
    }
  } catch {
    // Fall back to Photon
  }

  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
      trimmed
    )}&limit=5`;
    const res = await fetchWithTimeout(url, {}, 4500);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      features?: Array<{
        properties?: {
          name?: string;
          city?: string;
          state?: string;
          countrycode?: string;
        };
        geometry?: { coordinates?: [number, number] };
      }>;
    };
    const results: LocationSearchResult[] = [];
    for (const f of json.features ?? []) {
      const coords = f.geometry?.coordinates;
      if (!coords || coords.length < 2) continue;
      const [lng, lat] = coords;
      const p = f.properties ?? {};
      const city = p.city || p.name || trimmed;
      const area = p.name || city;
      const label = [p.name, p.city, p.state]
        .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
        .slice(0, 3)
        .join(", ");
      results.push({
        lat,
        lng,
        label: label || trimmed,
        city,
        area,
      });
    }
    return results;
  } catch {
    return [];
  }
}

/**
 * Resolves user coordinates via override/manual -> high-accuracy GPS -> standard GPS
 * -> multi-provider IP lookup -> Bhopal fallback, then reverse-geocodes via Nominatim.
 */
export async function resolveUserLocation(override?: {
  lat: number;
  lng: number;
  label?: string;
}): Promise<ResolvedLocation> {
  let lat: number;
  let lng: number;
  let source: ResolvedLocation["source"];
  let fallbackCity = BHOPAL_FALLBACK.city;
  let fallbackArea = BHOPAL_FALLBACK.area;
  let permissionDenied = false;

  if (
    override &&
    Number.isFinite(override.lat) &&
    Number.isFinite(override.lng)
  ) {
    lat = override.lat;
    lng = override.lng;
    source = override.label ? "manual" : "override";
    if (override.label) {
      const parts = override.label.split(",").map((s) => s.trim());
      fallbackArea = parts[0] || override.label;
      fallbackCity = parts[1] || parts[0] || override.label;
      return {
        lat,
        lng,
        area: fallbackArea,
        city: fallbackCity,
        source,
        permissionDenied,
      };
    }
  } else {
    const gps = await getBrowserCoords();
    permissionDenied = gps.permissionDenied;
    if (gps.coords) {
      lat = gps.coords.lat;
      lng = gps.coords.lng;
      source = "gps";
    } else {
      const ip = await getIpLookupCoords();
      if (ip) {
        lat = ip.lat;
        lng = ip.lng;
        source = "ip";
        if (ip.city) fallbackCity = ip.city;
        if (ip.area) fallbackArea = ip.area;
      } else {
        return { ...BHOPAL_FALLBACK, permissionDenied };
      }
    }
  }

  const geo = await reverseGeocodeNominatim(lat, lng);
  return {
    lat,
    lng,
    area: geo?.area ?? fallbackArea,
    city: geo?.city ?? fallbackCity,
    source,
    permissionDenied,
  };
}

/**
 * Fetches today's local astronomical prayer times from AlAdhan (Karachi method=1, Hanafi school=1)
 * and derives realistic default Jama'ah offsets.
 */
export async function fetchLocalAlAdhanTimings(
  lat: number,
  lng: number
): Promise<{
  adhan: DailyAdhanTimes;
  defaultTimetable: PrayerTimetable;
} | null> {
  try {
    const url = `https://api.aladhan.com/v1/timings?latitude=${encodeURIComponent(
      lat
    )}&longitude=${encodeURIComponent(lng)}&method=1&school=1`;
    const res = await fetchWithTimeout(url, {}, 5500);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: {
        timings?: {
          Fajr?: string;
          Sunrise?: string;
          Dhuhr?: string;
          Asr?: string;
          Maghrib?: string;
          Isha?: string;
        };
        date?: {
          gregorian?: {
            day?: string;
            month?: { en?: string };
            weekday?: { en?: string };
          };
          hijri?: {
            day?: string;
            month?: { en?: string };
            year?: string;
          };
        };
      };
    };

    const t = json.data?.timings;
    if (!t?.Fajr || !t?.Dhuhr || !t?.Asr || !t?.Maghrib || !t?.Isha) {
      return null;
    }

    const g = json.data?.date?.gregorian;
    const h = json.data?.date?.hijri;
    const dateReadable =
      g?.weekday?.en && g?.month?.en && g?.day
        ? `${g.weekday.en}, ${g.month.en.slice(0, 3)} ${parseInt(g.day, 10)}`
        : FALLBACK_ADHAN_TIMES.dateReadable;
    const hijriDate =
      h?.day && h?.month?.en && h?.year
        ? `${parseInt(h.day, 10)} ${h.month.en} ${h.year}`
        : FALLBACK_ADHAN_TIMES.hijriDate;

    const adhan: DailyAdhanTimes = {
      dateReadable,
      hijriDate,
      fajr: cleanAlAdhanTimeTo12h(t.Fajr),
      sunrise: cleanAlAdhanTimeTo12h(t.Sunrise ?? "06:30"),
      dhuhr: cleanAlAdhanTimeTo12h(t.Dhuhr),
      asr: cleanAlAdhanTimeTo12h(t.Asr),
      maghrib: cleanAlAdhanTimeTo12h(t.Maghrib),
      isha: cleanAlAdhanTimeTo12h(t.Isha),
    };

    const defaultTimetable: PrayerTimetable = {
      fajr: addMinutesToTime(adhan.fajr, 20),
      dhuhr: addMinutesToTime(adhan.dhuhr, 15),
      asr: addMinutesToTime(adhan.asr, 15),
      maghribOffset: 5,
      isha: addMinutesToTime(adhan.isha, 15),
      jumuah: "1:30 PM",
    };

    return { adhan, defaultTimetable };
  } catch {
    return null;
  }
}

interface CandidateMasjid {
  masjid: MasjidRecord;
  distanceKm: number;
  normName: string;
}

function buildMasjidCandidate(params: {
  id: string;
  name: string;
  elLat: number;
  elLng: number;
  userLat: number;
  userLng: number;
  area: string;
  city: string;
  defaultTimetable: PrayerTimetable;
}): CandidateMasjid {
  const distKm = haversineDistanceKm(
    params.userLat,
    params.userLng,
    params.elLat,
    params.elLng
  );
  return {
    distanceKm: distKm,
    normName: normalizeMasjidName(params.name),
    masjid: {
      id: params.id,
      name: params.name,
      area: params.area,
      city: params.city,
      lat: params.elLat,
      lng: params.elLng,
      distanceLabel: formatDistanceKm(distKm),
      walkLabel: formatWalkMinutes(distKm),
      distanceKm: distKm,
      isLiveNearby: true,
      isLinked: false,
      verified: false,
      updatedLabel: "Live OSM + AlAdhan",
      confirmCount: 0,
      flagCount: 0,
      timetable: { ...params.defaultTimetable },
      pendingProposal: null,
    },
  };
}

async function queryOverpassEndpoint(
  endpoint: string,
  lat: number,
  lng: number,
  defaultTimetable: PrayerTimetable,
  fallbackArea: string,
  fallbackCity: string
): Promise<CandidateMasjid[]> {
  try {
    const query = `[out:json][timeout:8];(node["amenity"="place_of_worship"]["religion"="muslim"](around:5000,${lat},${lng});way["amenity"="place_of_worship"]["religion"="muslim"](around:5000,${lat},${lng}););out center tags;`;
    const res = await fetchWithTimeout(
      endpoint,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        },
        body: `data=${encodeURIComponent(query)}`,
      },
      6500
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      error?: string;
      elements?: Array<{
        type: string;
        id: number;
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }>;
    };
    if (data.error || !Array.isArray(data.elements)) return [];

    const out: CandidateMasjid[] = [];
    for (const el of data.elements) {
      const tags = el.tags ?? {};
      const name = (tags["name:en"] || tags.name || "").trim();
      if (!name) continue;
      const elLat = el.lat ?? el.center?.lat;
      const elLng = el.lon ?? el.center?.lon;
      if (typeof elLat !== "number" || typeof elLng !== "number") continue;

      out.push(
        buildMasjidCandidate({
          id: osmElementToUuid(el.type, el.id),
          name,
          elLat,
          elLng,
          userLat: lat,
          userLng: lng,
          area:
            tags["addr:suburb"] ||
            tags["addr:neighbourhood"] ||
            tags["addr:street"] ||
            fallbackArea,
          city: tags["addr:city"] || fallbackCity,
          defaultTimetable,
        })
      );
    }
    return out;
  } catch {
    return [];
  }
}

async function queryPhotonOsmMasjids(
  lat: number,
  lng: number,
  deltaDeg: number,
  defaultTimetable: PrayerTimetable,
  fallbackArea: string,
  fallbackCity: string
): Promise<CandidateMasjid[]> {
  const bbox = `${(lng - deltaDeg).toFixed(4)},${(lat - deltaDeg).toFixed(4)},${(
    lng + deltaDeg
  ).toFixed(4)},${(lat + deltaDeg).toFixed(4)}`;

  const terms = ["masjid", "mosque"];
  const results = await Promise.allSettled(
    terms.map(async (term) => {
      const url = `https://photon.komoot.io/api/?q=${term}&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(
        lng
      )}&osm_tag=amenity:place_of_worship&bbox=${bbox}&limit=10`;
      const res = await fetchWithTimeout(url, {}, 4500);
      if (!res.ok) return [] as CandidateMasjid[];
      const json = (await res.json()) as {
        features?: Array<{
          properties?: {
            osm_type?: string;
            osm_id?: number;
            name?: string;
            street?: string;
            district?: string;
            locality?: string;
            city?: string;
            county?: string;
          };
          geometry?: { coordinates?: [number, number] };
        }>;
      };

      const out: CandidateMasjid[] = [];
      for (const f of json.features ?? []) {
        const props = f.properties;
        const coords = f.geometry?.coordinates;
        const name = props?.name?.trim();
        if (!name || !coords || coords.length < 2) continue;
        const [elLng, elLat] = coords;
        const osmType =
          props?.osm_type === "W"
            ? "way"
            : props?.osm_type === "R"
            ? "relation"
            : "node";
        const osmId = props?.osm_id ?? Math.abs(name.length * 9973);

        out.push(
          buildMasjidCandidate({
            id: osmElementToUuid(osmType, osmId),
            name,
            elLat,
            elLng,
            userLat: lat,
            userLng: lng,
            area:
              props?.locality ||
              props?.district ||
              props?.street ||
              fallbackArea,
            city: props?.city || props?.county || fallbackCity,
            defaultTimetable,
          })
        );
      }
      return out;
    })
  );

  return results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
}

/**
 * Fetches the 4 closest named masjids within ~5km (expanding to ~10km if sparse)
 * using OpenStreetMap Overpass API + Photon OSM POI fallback.
 */
export async function fetchNearbyMasjidsFromOverpass(
  lat: number,
  lng: number,
  defaultTimetable: PrayerTimetable,
  fallbackArea: string,
  fallbackCity: string
): Promise<MasjidRecord[]> {
  try {
    const settled = await Promise.allSettled([
      queryOverpassEndpoint(
        "https://overpass-api.de/api/interpreter",
        lat,
        lng,
        defaultTimetable,
        fallbackArea,
        fallbackCity
      ),
      queryOverpassEndpoint(
        "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
        lat,
        lng,
        defaultTimetable,
        fallbackArea,
        fallbackCity
      ),
      queryPhotonOsmMasjids(
        lat,
        lng,
        0.05,
        defaultTimetable,
        fallbackArea,
        fallbackCity
      ),
    ]);

    let candidates = settled.flatMap((r) =>
      r.status === "fulfilled" ? r.value : []
    );

    if (candidates.length < 4) {
      const wider = await queryPhotonOsmMasjids(
        lat,
        lng,
        0.09,
        defaultTimetable,
        fallbackArea,
        fallbackCity
      );
      candidates = [...candidates, ...wider];
    }

    candidates.sort((a, b) => a.distanceKm - b.distanceKm);

    const seenNames = new Set<string>();
    const top4: MasjidRecord[] = [];
    for (const item of candidates) {
      if (!item.normName || seenNames.has(item.normName)) continue;
      seenNames.add(item.normName);
      top4.push(item.masjid);
      if (top4.length >= 4) break;
    }

    return top4;
  } catch {
    return [];
  }
}

/**
 * Merges community-verified Supabase masjids with GPS-discovered OSM nearby masjids,
 * computes exact Haversine distance from active coordinates for every entry,
 * and sorts the entire list strictly closest-first (entries without coordinates last).
 */
export function mergeCommunityAndNearbyMasjids(
  community: MasjidRecord[],
  nearby: MasjidRecord[],
  userLat?: number,
  userLng?: number
): MasjidRecord[] {
  const result = community.map((m) => ({ ...m }));
  const byId = new Map<string, number>();
  const byName = new Map<string, number>();

  result.forEach((m, idx) => {
    byId.set(m.id, idx);
    byName.set(normalizeMasjidName(m.name), idx);
  });

  for (const n of nearby) {
    const idx =
      byId.get(n.id) ?? byName.get(normalizeMasjidName(n.name));
    if (idx !== undefined) {
      result[idx] = {
        ...result[idx],
        lat: n.lat ?? result[idx].lat,
        lng: n.lng ?? result[idx].lng,
        distanceLabel: n.distanceLabel,
        walkLabel: n.walkLabel,
        distanceKm: n.distanceKm,
        isLiveNearby: true,
        city: n.city ?? result[idx].city,
      };
    } else {
      result.push(n);
    }
  }

  const withDistances = result.map((m) => {
    const norm = normalizeMasjidName(m.name);
    const known = KNOWN_MASJID_COORDS[norm];
    const lat = m.lat ?? known?.lat;
    const lng = m.lng ?? known?.lng;

    if (
      typeof userLat === "number" &&
      typeof userLng === "number" &&
      typeof lat === "number" &&
      typeof lng === "number"
    ) {
      const distKm = haversineDistanceKm(userLat, userLng, lat, lng);
      return {
        ...m,
        lat,
        lng,
        distanceKm: distKm,
        distanceLabel: formatDistanceKm(distKm),
        walkLabel: formatWalkMinutes(distKm),
      };
    }
    return { ...m, lat, lng };
  });

  return withDistances.sort((a, b) => {
    const da =
      typeof a.distanceKm === "number" ? a.distanceKm : Number.POSITIVE_INFINITY;
    const db =
      typeof b.distanceKm === "number" ? b.distanceKm : Number.POSITIVE_INFINITY;
    return da - db;
  });
}

/**
 * End-to-end discovery: resolves GPS/IP/fallback coords, fetches AlAdhan local
 * timings, and queries OpenStreetMap Overpass + Photon for the 4 closest masjids.
 */
export async function discoverNearbyMasjidsAndTimings(override?: {
  lat: number;
  lng: number;
  label?: string;
}): Promise<NearbyDiscoveryResult> {
  const location = await resolveUserLocation(override);

  // Fetch AlAdhan timings and Overpass/Photon nearby masjids in parallel,
  // then apply AlAdhan-derived local Jama'ah defaults to the discovered masjids.
  const [aladhanRes, rawNearby] = await Promise.all([
    fetchLocalAlAdhanTimings(location.lat, location.lng),
    fetchNearbyMasjidsFromOverpass(
      location.lat,
      location.lng,
      DEFAULT_FALLBACK_TIMETABLE,
      location.area,
      location.city
    ),
  ]);

  const defaultTimetable =
    aladhanRes?.defaultTimetable ?? DEFAULT_FALLBACK_TIMETABLE;

  const nearbyMasjids = rawNearby.map((m) => ({
    ...m,
    timetable: { ...defaultTimetable },
  }));

  return {
    location,
    adhan: aladhanRes?.adhan ?? null,
    defaultTimetable,
    nearbyMasjids,
  };
}
