/* ============================================================================
 * Fit-Battle — Supabase Realtime Multiplayer Sync Module (Broadcast + Presence)
 * ============================================================================
 * Public client-side configuration for room-code based 2-4 player online play.
 * Uses ESM CDN dynamic import (@supabase/supabase-js v2) so local mode
 * always boots instantaneously even offline.
 */

export const SUPABASE_URL = "https://hpveeoiichpjrnvvgnbe.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_nAatbwYldW9bBhygL8f-Dg_WmPwLcC4";
export const SUPABASE_JUDGE_URL = `${SUPABASE_URL}/functions/v1/judge`;

const STORAGE_KEYS = {
  roomCode: "fitbattle_net_roomCode",
  role: "fitbattle_net_role",
  playerId: "fitbattle_net_playerId",
  profile: "fitbattle_player_profile",
  maxPlayers: "fitbattle_net_maxPlayers",
};

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Excludes 0/O/1/I
const MAX_SEEN_EVENT_IDS = 360;
const SUPABASE_CDN_URLS = [
  "https://esm.sh/@supabase/supabase-js@2",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm",
];

function clampMaxPlayers(val) {
  const n = Number(val);
  return [2, 3, 4].includes(n) ? n : 2;
}

function generateRoomCode(length = 6) {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let code = "";
  for (let i = 0; i < length; i++) {
    code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return code;
}

function generatePlayerId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `p_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function normalizeRoomCode(raw) {
  return String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
}

function readStorage(key) {
  try {
    const sess = window.sessionStorage.getItem(key);
    if (sess !== null && sess !== "") return sess;
  } catch {
    // ignore storage errors
  }
  try {
    const loc = window.localStorage.getItem(key);
    if (loc !== null && loc !== "") return loc;
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeStorage(key, value) {
  try {
    if (value === null || value === undefined || value === "") {
      window.sessionStorage.removeItem(key);
    } else {
      window.sessionStorage.setItem(key, String(value));
    }
  } catch {
    // ignore storage errors
  }
  try {
    if (value === null || value === undefined || value === "") {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, String(value));
    }
  } catch {
    // ignore storage errors
  }
}

function ensurePlayerId() {
  // Prefer sessionStorage first so multiple tabs in the same browser stay distinct players
  try {
    const existingTabId = window.sessionStorage.getItem(STORAGE_KEYS.playerId);
    if (existingTabId) return existingTabId;
  } catch {
    // ignore storage errors
  }
  const freshId = generatePlayerId();
  try {
    window.sessionStorage.setItem(STORAGE_KEYS.playerId, freshId);
  } catch {
    // ignore storage errors
  }
  try {
    window.localStorage.setItem(STORAGE_KEYS.playerId, freshId);
  } catch {
    // ignore storage errors
  }
  return freshId;
}

async function loadSupabaseCreateClient() {
  let lastError = null;
  for (const url of SUPABASE_CDN_URLS) {
    try {
      const mod = await import(/* @vite-ignore */ url);
      if (typeof mod?.createClient === "function") {
        return mod.createClient;
      }
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(
    `Supabase Realtime-Client konnte nicht geladen werden (${lastError?.message || "CDN nicht erreichbar"}).`
  );
}

export function createNetSync() {
  let supabase = null;
  let channel = null;
  let clientPromise = null;
  let connectGeneration = 0;
  let joinedAtStamp = Date.now();

  const eventListeners = new Set();
  const statusListeners = new Set();
  const seenEventIds = new Set();
  const seenEventOrder = [];

  function sanitizeAvatarUrl(raw) {
    const val = String(raw || "").trim();
    if (!val) return "";
    if (/^preset:(cyan_bolt|crimson_flame|royal_crown|sakura_blade|emerald_dragon|void_moon)$/.test(val)) {
      return val;
    }
    if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(val)) {
      return val.length <= 24000 ? val : "";
    }
    if (val.length > 320) return "";
    try {
      const parsed = new URL(val);
      if (parsed.protocol === "https:") return parsed.toString();
    } catch {
      return "";
    }
    return "";
  }

  function sanitizeTagline(raw) {
    return String(raw || "").replace(/\s+/g, " ").trim().slice(0, 36);
  }

  function isValidUuid(raw) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(raw || "").trim());
  }

  function sanitizeIconEmoji(raw) {
    const val = String(raw || "").replace(/\s+/g, "").trim();
    if (!val || /data:|https?:|</i.test(val)) return "🔥";
    return val.slice(0, 8);
  }

  function readStoredIdentity() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.profile);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return {
            accountId: isValidUuid(parsed.accountId) ? String(parsed.accountId).toLowerCase() : null,
            profileId: String(parsed.playerId || "").slice(0, 24) || null,
            displayName: String(parsed.name || "").trim().slice(0, 20) || "Spieler",
            emoji: sanitizeIconEmoji(parsed.emoji || "⚡"),
            avatar: sanitizeAvatarUrl(parsed.avatar),
            tagline: sanitizeTagline(parsed.tagline),
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return { accountId: null, profileId: null, displayName: "Spieler", emoji: "⚡", avatar: "", tagline: "" };
  }

  const initialIdentity = readStoredIdentity();
  const savedMaxPlayers = clampMaxPlayers(readStorage(STORAGE_KEYS.maxPlayers) || 2);

  const session = {
    roomCode: null,
    role: null, // 'host' | 'guest'
    maxPlayers: savedMaxPlayers,
    playerId: ensurePlayerId(),
    accountId: initialIdentity.accountId,
    profileId: initialIdentity.profileId,
    displayName: initialIdentity.displayName,
    emoji: initialIdentity.emoji,
    avatar: initialIdentity.avatar,
    tagline: initialIdentity.tagline,
    status: "idle", // 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error' | 'disconnected'
    statusMessage: "Offline",
    peerCount: 0,
    peerConnected: false,
    hostPresent: false,
    guestPresent: false,
    members: [],
    lastError: null,
  };

  function emitStatus(patch = {}) {
    Object.assign(session, patch);
    const snapshot = getSession();
    statusListeners.forEach((cb) => {
      try {
        cb(snapshot);
      } catch (err) {
        console.warn("[netSync] status listener error:", err);
      }
    });
  }

  function rememberEventId(id) {
    if (!id) return true;
    if (seenEventIds.has(id)) return false;
    seenEventIds.add(id);
    seenEventOrder.push(id);
    if (seenEventOrder.length > MAX_SEEN_EVENT_IDS) {
      const oldest = seenEventOrder.shift();
      seenEventIds.delete(oldest);
    }
    return true;
  }

  function persistSession(roomCode, role, playerId, maxPlayers = session.maxPlayers) {
    session.roomCode = roomCode;
    session.role = role;
    session.playerId = playerId;
    session.maxPlayers = clampMaxPlayers(maxPlayers);
    writeStorage(STORAGE_KEYS.roomCode, roomCode);
    writeStorage(STORAGE_KEYS.role, role);
    writeStorage(STORAGE_KEYS.playerId, playerId);
    writeStorage(STORAGE_KEYS.maxPlayers, session.maxPlayers);
  }

  function clearPersistedSession() {
    session.roomCode = null;
    session.role = null;
    writeStorage(STORAGE_KEYS.roomCode, null);
    writeStorage(STORAGE_KEYS.role, null);
  }

  async function ensureClient() {
    if (supabase) return supabase;
    if (!clientPromise) {
      clientPromise = (async () => {
        const createClient = await loadSupabaseCreateClient();
        supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
          realtime: {
            params: {
              eventsPerSecond: 25,
            },
          },
          auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
          },
        });
        return supabase;
      })().catch((err) => {
        clientPromise = null;
        throw err;
      });
    }
    return clientPromise;
  }

  function computePresenceState(ch) {
    const raw = ch.presenceState() || {};
    const members = [];
    for (const key of Object.keys(raw)) {
      const entries = Array.isArray(raw[key]) ? raw[key] : [];
      for (const entry of entries) {
        if (entry && entry.playerId) {
          members.push(entry);
        }
      }
    }
    const uniqueById = new Map();
    for (const m of members) {
      const prev = uniqueById.get(m.playerId);
      if (!prev || (Number(m.updatedAt) || 0) >= (Number(prev.updatedAt) || 0)) {
        uniqueById.set(m.playerId, m);
      }
    }
    const uniqueList = Array.from(uniqueById.values()).sort((a, b) => {
      if (a.role === "host" && b.role !== "host") return -1;
      if (b.role === "host" && a.role !== "host") return 1;
      const ja = Number(a.joinedAt) || 0;
      const jb = Number(b.joinedAt) || 0;
      if (ja !== jb) return ja - jb;
      return String(a.playerId).localeCompare(String(b.playerId));
    });
    const hostPresent = uniqueList.some((m) => m.role === "host");
    const guestPresent = uniqueList.some((m) => m.role === "guest");
    const peerConnected =
      session.role === "host"
        ? uniqueList.some((m) => m.playerId !== session.playerId && m.role === "guest")
        : uniqueList.some((m) => m.playerId !== session.playerId && m.role === "host");

    return {
      members: uniqueList,
      peerCount: uniqueList.length,
      peerConnected,
      hostPresent,
      guestPresent,
    };
  }

  function formatPresenceStatusMessage(p, role) {
    const cap = clampMaxPlayers(session.maxPlayers);
    const activeCount = Math.min(cap, Math.max(p.peerCount, role === "host" ? 1 : 0));
    if (p.peerConnected) {
      return `Verbunden · ${p.peerCount}/${cap} Spieler`;
    }
    return role === "host"
      ? `Host · Warte (${activeCount}/${cap})`
      : "Gast · Suche Host …";
  }

  async function teardownChannel() {
    if (!channel) return;
    const oldChannel = channel;
    channel = null;
    try {
      await oldChannel.untrack();
    } catch {
      // ignore untrack error during teardown
    }
    try {
      if (supabase) {
        await supabase.removeChannel(oldChannel);
      } else {
        await oldChannel.unsubscribe();
      }
    } catch {
      // ignore unsubscribe error during teardown
    }
  }

  async function attachChannel({ roomCode, role, isReconnect = false }) {
    const myGen = ++connectGeneration;
    joinedAtStamp = Date.now();
    await teardownChannel();

    emitStatus({
      roomCode,
      role,
      status: isReconnect ? "reconnecting" : "connecting",
      statusMessage: isReconnect ? "Verbinde erneut …" : "Verbinde mit Raum …",
      lastError: null,
      peerCount: 0,
      peerConnected: false,
      hostPresent: role === "host",
      guestPresent: role === "guest",
    });

    const client = await ensureClient();
    if (myGen !== connectGeneration) {
      throw new Error("Verbindungsvorgang wurde durch eine neuere Aktion ersetzt.");
    }

    const topic = `fitbattle:room:${roomCode}`;
    const ch = client.channel(topic, {
      config: {
        broadcast: { self: false, ack: false },
        presence: { key: session.playerId },
      },
    });

    const refreshPresence = (reason) => {
      if (myGen !== connectGeneration || channel !== ch) return;
      const p = computePresenceState(ch);
      const statusMessage = formatPresenceStatusMessage(p, role);

      emitStatus({
        peerCount: p.peerCount,
        peerConnected: p.peerConnected,
        hostPresent: p.hostPresent,
        guestPresent: p.guestPresent,
        members: p.members,
        statusMessage,
      });

      eventListeners.forEach((cb) => {
        try {
          cb("presence:update", { ...p, reason }, { isPresence: true });
        } catch (err) {
          console.warn("[netSync] presence listener error:", err);
        }
      });
    };

    ch.on("broadcast", { event: "game_event" }, (envelope) => {
      if (myGen !== connectGeneration || channel !== ch) return;
      const msg = envelope?.payload;
      if (!msg || typeof msg.type !== "string") return;
      if (msg.senderId && msg.senderId === session.playerId) return;
      if (!rememberEventId(msg.eventId)) return;

      const meta = {
        senderId: msg.senderId || null,
        senderRole: msg.senderRole || null,
        eventId: msg.eventId || null,
        ts: msg.ts || Date.now(),
      };
      eventListeners.forEach((cb) => {
        try {
          cb(msg.type, msg.payload ?? {}, meta);
        } catch (err) {
          console.warn("[netSync] event listener error:", err);
        }
      });
    });

    ch.on("presence", { event: "sync" }, () => refreshPresence("sync"));
    ch.on("presence", { event: "join" }, () => refreshPresence("join"));
    ch.on("presence", { event: "leave" }, () => refreshPresence("leave"));

    channel = ch;

    return new Promise((resolve, reject) => {
      let settled = false;
      const timeoutTimer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        if (myGen === connectGeneration) {
          emitStatus({
            status: "error",
            statusMessage: "Zeitüberschreitung beim Verbinden",
            lastError: "Supabase Realtime hat innerhalb von 10s nicht geantwortet.",
          });
        }
        reject(new Error("Zeitüberschreitung beim Verbinden mit Supabase Realtime."));
      }, 10000);

      ch.subscribe(async (status, err) => {
        if (myGen !== connectGeneration || channel !== ch) {
          if (!settled) {
            settled = true;
            window.clearTimeout(timeoutTimer);
            reject(new Error("Raum-Beitritt abgebrochen."));
          }
          return;
        }

        if (status === "SUBSCRIBED") {
          try {
            await ch.track({
              playerId: session.playerId,
              accountId: session.accountId || null,
              profileId: session.profileId || session.playerId,
              displayName: session.displayName || (role === "host" ? "Spieler 1" : "Gast"),
              emoji: session.emoji || "⚡",
              avatar: session.avatar || "",
              tagline: session.tagline || "",
              role,
              roomCode,
              joinedAt: joinedAtStamp,
              updatedAt: Date.now(),
            });
          } catch (trackErr) {
            console.warn("[netSync] presence track failed:", trackErr);
          }

          if (!settled) {
            settled = true;
            window.clearTimeout(timeoutTimer);
          }

          const p = computePresenceState(ch);
          emitStatus({
            status: "connected",
            peerCount: p.peerCount,
            peerConnected: p.peerConnected,
            hostPresent: p.hostPresent,
            guestPresent: p.guestPresent,
            members: p.members,
            statusMessage: formatPresenceStatusMessage(p, role),
            lastError: null,
          });

          if (role === "guest") {
            sendEvent("sync:request", { reason: isReconnect ? "reconnect" : "join", playerId: session.playerId });
          } else if (isReconnect) {
            sendEvent("host:reconnected", { roomCode });
          }

          resolve(getSession());
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          const message = err?.message || `Realtime-Status: ${status}`;
          emitStatus({
            status: "error",
            statusMessage: "Verbindungsfehler",
            lastError: message,
          });
          if (!settled) {
            settled = true;
            window.clearTimeout(timeoutTimer);
            reject(new Error(message));
          }
        } else if (status === "CLOSED") {
          if (session.roomCode && myGen === connectGeneration) {
            emitStatus({
              status: "disconnected",
              statusMessage: "Verbindung getrennt",
            });
          }
        }
      });
    });
  }

  async function createRoom({ maxPlayers = 2 } = {}) {
    const roomCode = generateRoomCode(6);
    const playerId = ensurePlayerId();
    const cap = clampMaxPlayers(maxPlayers);
    persistSession(roomCode, "host", playerId, cap);
    seenEventIds.clear();
    seenEventOrder.length = 0;
    return attachChannel({ roomCode, role: "host", isReconnect: false });
  }

  async function joinRoom(rawCode) {
    const roomCode = normalizeRoomCode(rawCode);
    if (roomCode.length !== 6) {
      throw new Error("Bitte einen gültigen 6-stelligen Raum-Code eingeben.");
    }
    const playerId = ensurePlayerId();
    persistSession(roomCode, "guest", playerId, session.maxPlayers);
    seenEventIds.clear();
    seenEventOrder.length = 0;
    return attachChannel({ roomCode, role: "guest", isReconnect: false });
  }

  async function reconnect() {
    const savedRoom = normalizeRoomCode(session.roomCode || readStorage(STORAGE_KEYS.roomCode));
    const savedRole = session.role || readStorage(STORAGE_KEYS.role);
    const savedPlayerId = readStorage(STORAGE_KEYS.playerId) || ensurePlayerId();
    const savedCap = clampMaxPlayers(session.maxPlayers || readStorage(STORAGE_KEYS.maxPlayers) || 2);

    if (!savedRoom || savedRoom.length !== 6 || (savedRole !== "host" && savedRole !== "guest")) {
      throw new Error("Kein gespeicherter Raum für Reconnect gefunden.");
    }

    persistSession(savedRoom, savedRole, savedPlayerId, savedCap);
    return attachChannel({ roomCode: savedRoom, role: savedRole, isReconnect: true });
  }

  async function sendEvent(type, payload = {}) {
    if (!channel || !session.roomCode || session.status !== "connected") {
      return { ok: false, reason: "not_connected" };
    }
    const eventId = `${session.playerId}_${Date.now().toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 7)}`;
    rememberEventId(eventId);

    try {
      await channel.send({
        type: "broadcast",
        event: "game_event",
        payload: {
          type,
          payload,
          senderId: session.playerId,
          senderRole: session.role,
          eventId,
          ts: Date.now(),
        },
      });
      return { ok: true, eventId };
    } catch (err) {
      console.warn("[netSync] sendEvent failed:", type, err);
      return { ok: false, reason: err?.message || "send_failed" };
    }
  }

  function onEvent(cb) {
    if (typeof cb !== "function") return () => {};
    eventListeners.add(cb);
    return () => eventListeners.delete(cb);
  }

  function onStatus(cb) {
    if (typeof cb !== "function") return () => {};
    statusListeners.add(cb);
    try {
      cb(getSession());
    } catch {
      // ignore initial listener error
    }
    return () => statusListeners.delete(cb);
  }

  async function leaveRoom({ clearStorage = true } = {}) {
    connectGeneration += 1;
    await teardownChannel();
    if (clearStorage) {
      clearPersistedSession();
    }
    emitStatus({
      status: "idle",
      statusMessage: "Offline",
      peerCount: 0,
      peerConnected: false,
      hostPresent: false,
      guestPresent: false,
      members: [],
      lastError: null,
    });
  }

  function getSavedSession() {
    const roomCode = normalizeRoomCode(readStorage(STORAGE_KEYS.roomCode));
    const role = readStorage(STORAGE_KEYS.role);
    const playerId = readStorage(STORAGE_KEYS.playerId);
    if (roomCode.length === 6 && (role === "host" || role === "guest")) {
      return {
        roomCode,
        role,
        playerId: playerId || session.playerId,
        maxPlayers: clampMaxPlayers(readStorage(STORAGE_KEYS.maxPlayers) || 2),
      };
    }
    return null;
  }

  function setMaxPlayers(count) {
    const nextCap = clampMaxPlayers(count);
    if (nextCap === session.maxPlayers) return nextCap;
    session.maxPlayers = nextCap;
    writeStorage(STORAGE_KEYS.maxPlayers, nextCap);
    let nextStatusMsg = session.statusMessage;
    if (session.status === "connected" && channel) {
      const p = computePresenceState(channel);
      nextStatusMsg = formatPresenceStatusMessage(p, session.role);
    }
    emitStatus({ maxPlayers: nextCap, statusMessage: nextStatusMsg });
    return nextCap;
  }

  async function setPlayerIdentity({ accountId, profileId, name, emoji, avatar, tagline, seat, broadcast = true } = {}) {
    if (isValidUuid(accountId)) {
      session.accountId = String(accountId).toLowerCase();
    }
    if (typeof profileId === "string" && profileId.trim()) {
      session.profileId = profileId.trim().slice(0, 24);
    }
    if (typeof name === "string" && name.trim()) {
      session.displayName = name.trim().slice(0, 20);
    }
    if (typeof emoji === "string" && emoji.trim()) {
      session.emoji = sanitizeIconEmoji(emoji);
    }
    if (avatar !== undefined) {
      session.avatar = sanitizeAvatarUrl(avatar);
    }
    if (tagline !== undefined) {
      session.tagline = sanitizeTagline(tagline);
    }
    emitStatus({});
    if (broadcast && channel && session.roomCode && session.status === "connected") {
      try {
        await channel.track({
          playerId: session.playerId,
          accountId: session.accountId || null,
          profileId: session.profileId || session.playerId,
          displayName: session.displayName || (session.role === "host" ? "Spieler 1" : "Gast"),
          emoji: session.emoji || "⚡",
          avatar: session.avatar || "",
          tagline: session.tagline || "",
          role: session.role,
          roomCode: session.roomCode,
          joinedAt: joinedAtStamp, // Keep original join timestamp so seats never reorder on rename!
          updatedAt: Date.now(),
        });
      } catch (err) {
        console.warn("[netSync] presence identity refresh failed:", err);
      }
      sendEvent("profile:update", {
        playerId: session.playerId,
        accountId: session.accountId || null,
        profileId: session.profileId,
        displayName: session.displayName,
        emoji: session.emoji,
        avatar: session.avatar || "",
        tagline: session.tagline || "",
        seat: [1, 2, 3, 4].includes(Number(seat)) ? Number(seat) : 0,
        role: session.role,
      });
    }
  }

  function isMissingSchemaError(err) {
    const code = String(err?.code || "");
    const msg = String(err?.message || "");
    return (
      code === "42P01" ||
      code === "42883" ||
      code === "PGRST202" ||
      code === "PGRST205" ||
      /does not exist|could not find the (table|function)/i.test(msg)
    );
  }

  async function upsertPlayerProfile({ accountId, displayName, icon } = {}) {
    const uuid = isValidUuid(accountId) ? String(accountId).toLowerCase() : session.accountId;
    if (!isValidUuid(uuid)) return { ok: false, reason: "invalid_uuid" };
    const cleanName = String(displayName || session.displayName || "Spieler").replace(/\s+/g, " ").trim().slice(0, 20);
    if (cleanName.length < 2) return { ok: false, reason: "invalid_name" };
    const cleanIcon = sanitizeIconEmoji(icon || session.emoji || "🔥");

    try {
      const client = await ensureClient();
      const { data, error } = await client.rpc("upsert_player_profile", {
        p_player_id: uuid,
        p_display_name: cleanName,
        p_icon: cleanIcon,
      });
      if (error) {
        return {
          ok: false,
          schemaMissing: isMissingSchemaError(error),
          error: error.message || "profile_sync_failed",
        };
      }
      return { ok: true, profile: Array.isArray(data) ? data[0] || null : data || null };
    } catch (err) {
      return { ok: false, error: err?.message || "network_error" };
    }
  }

  function sanitizePieceId(raw) {
    const val = String(raw || "").trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40);
    return val || null;
  }

  async function recordSchratzRatings({
    matchId,
    mode = "local",
    filter = "all",
    entries = [],
    source = "",
    isFallback = true,
  } = {}) {
    // Strikte Regel: Nur echte Live-Vision-Bewertungen dürfen in Averages & Hall of Fame!
    if (isFallback !== false || String(source || "").trim() !== "supabase-judge-vision") {
      return { ok: false, skipped: true, reason: "fallback_or_non_vision", updated: 0 };
    }

    const cleanMatchId = String(matchId || "").trim().slice(0, 80);
    if (cleanMatchId.length < 4) return { ok: false, reason: "missing_match_id" };

    const safeEntries = (Array.isArray(entries) ? entries : [])
      .slice(0, 4)
      .map((entry, idx) => {
        const slotsRaw = entry?.slots && typeof entry.slots === "object" ? entry.slots : entry || {};
        const slots = {
          head: sanitizePieceId(slotsRaw.head),
          hair: sanitizePieceId(slotsRaw.hair),
          torso: sanitizePieceId(slotsRaw.torso),
          arms: sanitizePieceId(slotsRaw.arms),
          legs: sanitizePieceId(slotsRaw.legs),
        };
        const hasAny = Boolean(slots.head || slots.hair || slots.torso || slots.arms || slots.legs);
        const scoreNum = Number(entry?.score);
        if (!hasAny || !Number.isFinite(scoreNum)) return null;
        return {
          player: Math.max(1, Math.min(4, Number(entry?.player) || idx + 1)),
          creator_name: String(entry?.creator_name || entry?.name || `Spieler ${idx + 1}`).replace(/[\r\n\t<>`{}]+/g, " ").trim().slice(0, 28) || "Spieler",
          score: Math.max(0, Math.min(10, Math.round(scoreNum * 10) / 10)),
          verdict_reason: sanitizeStyleNote(entry?.verdict_reason || entry?.critique || "", 240),
          slots,
        };
      })
      .filter(Boolean);

    if (!safeEntries.length) return { ok: false, reason: "no_valid_entries" };

    try {
      const client = await ensureClient();
      const { data, error } = await client.rpc("record_schratz_ratings", {
        p_match_id: cleanMatchId,
        p_mode: mode === "online" ? "online" : "local",
        p_filter: ["all", "male", "female"].includes(filter) ? filter : "all",
        p_entries: safeEntries,
        p_source: "supabase-judge-vision",
        p_is_fallback: false,
      });
      if (error) {
        return {
          ok: false,
          schemaMissing: isMissingSchemaError(error),
          error: error.message || "rating_rpc_failed",
        };
      }
      if (data?.skipped) {
        return { ok: false, skipped: true, reason: data.reason || "skipped", updated: 0 };
      }
      return {
        ok: true,
        alreadyProcessed: Boolean(data?.already_processed),
        updated: Number(data?.updated) || 0,
      };
    } catch (err) {
      return { ok: false, error: err?.message || "network_error" };
    }
  }

  async function fetchRatingStats() {
    try {
      const client = await ensureClient();
      const [charRes, pieceRes] = await Promise.all([
        client
          .from("character_ratings")
          .select("character_id, rating_sum, rating_count"),
        client
          .from("piece_ratings")
          .select("character_id, slot, rating_sum, rating_count"),
      ]);
      if (charRes.error || pieceRes.error) {
        const err = charRes.error || pieceRes.error;
        return {
          ok: false,
          schemaMissing: isMissingSchemaError(err),
          characters: [],
          pieces: [],
          error: err.message || "ratings_fetch_failed",
        };
      }
      return {
        ok: true,
        characters: Array.isArray(charRes.data) ? charRes.data : [],
        pieces: Array.isArray(pieceRes.data) ? pieceRes.data : [],
      };
    } catch (err) {
      return { ok: false, characters: [], pieces: [], error: err?.message || "network_error" };
    }
  }

  async function fetchHallOfFameLists({ limit = 50 } = {}) {
    const safeLimit = Math.max(1, Math.min(50, Number(limit) || 50));
    try {
      const client = await ensureClient();
      const [recentRes, favRes] = await Promise.all([
        client
          .from("recent_builds")
          .select("build_id, creator_name, head, hair, torso, arms, legs, score, mode, filter, verdict_reason, created_at")
          .order("created_at", { ascending: false })
          .limit(safeLimit),
        client
          .from("favorite_builds")
          .select("build_id, creator_name, head, hair, torso, arms, legs, score, mode, filter, verdict_reason, created_at")
          .order("score", { ascending: false })
          .order("created_at", { ascending: true })
          .limit(safeLimit),
      ]);
      if (recentRes.error || favRes.error) {
        const err = recentRes.error || favRes.error;
        return {
          ok: false,
          schemaMissing: isMissingSchemaError(err),
          recentBuilds: [],
          favoriteBuilds: [],
          error: err.message || "hof_fetch_failed",
        };
      }
      return {
        ok: true,
        recentBuilds: Array.isArray(recentRes.data) ? recentRes.data : [],
        favoriteBuilds: Array.isArray(favRes.data) ? favRes.data : [],
      };
    } catch (err) {
      return { ok: false, recentBuilds: [], favoriteBuilds: [], error: err?.message || "network_error" };
    }
  }

  async function saveCompactMatchSummary({
    matchId,
    mode,
    filter,
    playerCount,
    players = [],
    winnerName = "",
    aiWinner = "tie",
    verdictReason = "",
    topScore = 0,
  } = {}) {
    const cleanMatchId = String(matchId || "").trim().slice(0, 64);
    if (!cleanMatchId) return { ok: false, reason: "missing_match_id" };

    // Strip any accidental image/Base64 blobs — strictly store compact text metadata
    const compactPlayers = (Array.isArray(players) ? players : []).slice(0, 4).map((pl, idx) => ({
      player: Math.max(1, Math.min(4, Number(pl?.player) || idx + 1)),
      name: String(pl?.name || `Spieler ${idx + 1}`).slice(0, 20),
      score: Math.max(0, Math.min(10, Math.round((Number(pl?.score) || 0) * 10) / 10)),
      parts: String(pl?.summary || pl?.parts || "").slice(0, 140),
    }));
    const safeReason = /data:image|base64,/i.test(String(verdictReason || ""))
      ? ""
      : String(verdictReason || "").replace(/\s+/g, " ").trim().slice(0, 260);
    const safeTopScore = Math.max(0, Math.min(10, Math.round((Number(topScore) || 0) * 10) / 10));

    try {
      const client = await ensureClient();
      const { error } = await client.rpc("save_match_summary", {
        p_match_id: cleanMatchId,
        p_mode: mode === "online" ? "online" : "local",
        p_filter: ["all", "male", "female"].includes(filter) ? filter : "all",
        p_player_count: Math.max(2, Math.min(4, Number(playerCount) || 2)),
        p_players: compactPlayers,
        p_winner_name: String(winnerName || "").slice(0, 24),
        p_ai_winner: String(aiWinner || "tie").slice(0, 8),
        p_verdict_reason: safeReason,
        p_top_score: safeTopScore,
      });
      if (error) {
        return { ok: false, schemaMissing: isMissingSchemaError(error), error: error.message || "save_summary_failed" };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err?.message || "network_error" };
    }
  }

  function sanitizeStyleNote(raw, maxLen = 140) {
    const val = String(raw || "")
      .replace(/[\r\n\t<>`{}]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, maxLen);
    if (/data:image|base64,|https?:\/\//i.test(val)) return "";
    return val;
  }

  async function recordVoteLearningSignal({
    matchId,
    filter = "all",
    agreedWithAi = null,
    outcomeType = "vote",
    winnerStyle = "",
    loserStyle = "",
    aiFavoriteScore = null,
    aiVoteWinnerScore = null,
  } = {}) {
    const cleanMatchId = String(matchId || "").trim().slice(0, 64);
    if (cleanMatchId.length < 4) return { ok: false, reason: "missing_match_id" };
    const safeFilter = ["all", "male", "female"].includes(filter) ? filter : "all";
    const safeOutcome = outcomeType === "ai_tiebreak" ? "ai_tiebreak" : "vote";
    const safeWin = sanitizeStyleNote(winnerStyle, 140);
    const safeLose = sanitizeStyleNote(loserStyle, 140);
    const safeFav = Number.isFinite(Number(aiFavoriteScore)) && aiFavoriteScore !== null
      ? Math.max(0, Math.min(10, Math.round(Number(aiFavoriteScore) * 10) / 10))
      : null;
    const safeWinScore = Number.isFinite(Number(aiVoteWinnerScore)) && aiVoteWinnerScore !== null
      ? Math.max(0, Math.min(10, Math.round(Number(aiVoteWinnerScore) * 10) / 10))
      : null;

    try {
      const client = await ensureClient();
      const { error } = await client.rpc("record_vote_learning_signal", {
        p_match_id: cleanMatchId,
        p_filter: safeFilter,
        p_agreed_with_ai: typeof agreedWithAi === "boolean" ? agreedWithAi : null,
        p_outcome_type: safeOutcome,
        p_winner_style: safeWin,
        p_loser_style: safeLose,
        p_ai_favorite_score: safeFav,
        p_ai_vote_winner_score: safeWinScore,
      });
      if (error) {
        return {
          ok: false,
          schemaMissing: isMissingSchemaError(error),
          error: error.message || "learning_signal_failed",
        };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err?.message || "network_error" };
    }
  }

  async function fetchRecentVoteSignals({ limit = 25, filter = "all" } = {}) {
    const safeLimit = Math.max(1, Math.min(40, Number(limit) || 25));
    try {
      const client = await ensureClient();
      let query = client
        .from("schratz_vote_signals")
        .select("match_id, filter, agreed_with_ai, outcome_type, winner_style, loser_style, ai_favorite_score, ai_vote_winner_score, created_at")
        .order("created_at", { ascending: false })
        .limit(safeLimit);
      if (filter === "male" || filter === "female") {
        query = query.eq("filter", filter);
      }
      const { data, error } = await query;
      if (error) {
        return { ok: false, schemaMissing: isMissingSchemaError(error), rows: [], error: error.message };
      }
      return { ok: true, rows: Array.isArray(data) ? data : [] };
    } catch (err) {
      return { ok: false, rows: [], error: err?.message || "network_error" };
    }
  }

  function getPlayerIdentity() {
    return {
      accountId: session.accountId || null,
      profileId: session.profileId || session.playerId,
      displayName: session.displayName || "Spieler",
      emoji: session.emoji || "⚡",
      avatar: session.avatar || "",
      tagline: session.tagline || "",
    };
  }

  function getSession() {
    return {
      roomCode: session.roomCode,
      role: session.role,
      maxPlayers: clampMaxPlayers(session.maxPlayers),
      playerId: session.playerId,
      accountId: session.accountId || null,
      profileId: session.profileId,
      displayName: session.displayName,
      emoji: session.emoji,
      avatar: session.avatar || "",
      tagline: session.tagline || "",
      status: session.status,
      statusMessage: session.statusMessage,
      peerCount: session.peerCount,
      peerConnected: session.peerConnected,
      hostPresent: session.hostPresent,
      guestPresent: session.guestPresent,
      members: Array.isArray(session.members) ? session.members : [],
      lastError: session.lastError,
      isOnline: Boolean(session.roomCode && session.role && session.status === "connected"),
    };
  }

  return {
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    SUPABASE_JUDGE_URL,
    createRoom,
    joinRoom,
    sendEvent,
    onEvent,
    onStatus,
    reconnect,
    leaveRoom,
    setMaxPlayers,
    setPlayerIdentity,
    upsertPlayerProfile,
    recordSchratzRatings,
    fetchRatingStats,
    fetchHallOfFameLists,
    saveCompactMatchSummary,
    recordVoteLearningSignal,
    fetchRecentVoteSignals,
    getPlayerIdentity,
    getSession,
    getSavedSession,
    isActive: () => Boolean(session.roomCode && session.role),
    isHost: () => session.role === "host",
  };
}
