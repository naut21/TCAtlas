import makeWASocket, {
  Browsers,
  areJidsSameUser,
  defaultReconnectPolicy,
  isJidBroadcast,
  isJidGroup,
  jidNormalizedUser,
  makeCacheableSignalKeyStore,
  normalizeMessageContent,
  proto,
  toNumber
} from "baileys"
import { handle, matchCommand } from "./handler.js"
import { extractText, serialize } from "./serialize.js"
import { get, save, watch } from "./cache.js"
import { muted, primary } from "./db.js"
import { logger } from "./logger.js"
import { config } from "../config.js"

const ALLOWED_SYNC = new Set([
  proto.HistorySync.HistorySyncType.INITIAL_BOOTSTRAP,
  proto.HistorySync.HistorySyncType.NON_BLOCKING_DATA,
  proto.HistorySync.HistorySyncType.PUSH_NAME
])
const MIN = 60 * 1000

function makeCache(max, ttlMs = 0) {
  const map = new Map()
  const read = (key) => {
    const entry = map.get(key)
    if (!entry) return undefined
    if (ttlMs && entry.exp < Date.now()) { map.delete(key); return undefined }
    return entry.val
  }
  const write = (key, val) => {
    map.set(key, { val, exp: ttlMs ? Date.now() + ttlMs : 0 })
    if (map.size > max) map.delete(map.keys().next().value)
  }
  return {
    get: read,
    set: write,
    del: (key) => map.delete(key),
    mget: (keys) => Object.fromEntries(keys.map((k) => [k, read(k)]).filter(([, v]) => v !== undefined)),
    mset: (entries) => { for (const { key, value } of entries) write(key, value) },
    flushAll: () => map.clear()
  }
}

export const silent = { level: "silent", info() {}, warn() {}, error() {}, debug() {}, trace() {}, fatal() {}, child() { return silent } }

const groups = makeCache(500, 30 * MIN)
const pendingGroups = new Map()
const userDevicesCache = makeCache(2000, 30 * MIN)
const mediaCache = makeCache(150, 60 * MIN)

export const conns = new Map()

export const botJid = (sock) => (sock?.user?.id ? jidNormalizedUser(sock.user.id) : "")

const sameBot = (bot, jid) => [bot?.user?.id, bot?.user?.lid].some((id) => id && jid && areJidsSameUser(id, jid))

export function isSubOwner(m, sock) {
  return Boolean(m?.fromMe || [m?.sender, m?.senderAlt, m?.senderPn].some((c) => sameBot(sock, c)))
}

export function findBot(jid) {
  for (const [key, bot] of conns) if (sameBot(bot, jid)) return key
}

export function inGroup(meta, bot) {
  return Boolean(meta?.participants?.some((p) => [p.id, p.lid, p.phoneNumber].some((id) => sameBot(bot, id))))
}

export async function primaryOf(chat, sock) {
  const jid = primary.get(chat)
  const bot = jid && conns.get(jid)
  if (!bot || (!bot.main && muted.has(jid, chat))) return undefined
  const meta = sock ? await getGroup(sock, chat) : groups.get(chat)
  return !meta || inGroup(meta, bot) ? jid : undefined
}

function getGroup(sock, jid) {
  const cached = groups.get(jid)
  if (cached) return cached
  if (pendingGroups.has(jid)) return pendingGroups.get(jid)
  const req = sock.groupMetadata(jid)
    .then((data) => { if (data?.id) groups.set(data.id, data); return data })
    .catch(() => undefined)
    .finally(() => pendingGroups.delete(jid))
  pendingGroups.set(jid, req)
  return req
}

async function onParticipants(sock, { id, action, participants } = {}) {
  if (!id || !["add", "remove", "leave"].includes(action)) return
  groups.del(id)
  const me = botJid(sock)
  if (!sock.main && muted.has(me, id)) return
  const lead = await primaryOf(id, sock)
  if (lead ? lead !== me : !sock.main) return
  const template = action === "add" ? config.messages.welcome : config.messages.bye
  try {
    const meta = await getGroup(sock, id)
    for (const entry of Array.isArray(participants) ? participants : []) {
      const rawJid = typeof entry === "string" ? entry : (entry?.phoneNumber || entry?.jid || entry?.id || entry?.lid || "")
      if (!rawJid) continue
      const mention = jidNormalizedUser(rawJid)
      const text = template
        .replace(/@user/g, `@${mention.split("@")[0]}`)
        .replace(/@group/g, meta?.subject || meta?.name || id)
        .replace(/@desc/g, meta?.description || "")
      await sock.sendMessage(id, { text, mentions: [mention] })
    }
  } catch (error) {
    logger.error(`Error en bienvenida/despedida: ${error?.message || error}`)
  }
}

async function onMessage(sock, seen, raw) {
  if (!raw.message || Date.now() - toNumber(raw.messageTimestamp) * 1000 > MIN) return
  const id = raw.key?.id
  if (!id || seen.has(id)) return
  seen.add(id)
  if (seen.size > 500) seen.delete(seen.values().next().value)

  const normalized = normalizeMessageContent(raw.message)
  const matched = matchCommand(extractText(normalized))
  if (!matched) return
  const chat = raw.key.remoteJid
  const me = botJid(sock)
  const allowMuted = Boolean(matched.plugin.allowMuted)
  if (!sock.main && muted.has(me, chat) && !allowMuted) return
  if (isJidGroup(chat) && !allowMuted) {
    const lead = await primaryOf(chat, sock)
    if (lead && lead !== me) return
  }
  await handle(serialize(raw, sock, 0, normalized), sock, matched)
}

export function createSocket(state, { main = false, pairing = false, onEnd } = {}) {
  const seen = new Set()
  const sock = makeWASocket({
    auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, silent, makeCache(4000, 30 * MIN)) },
    logger: silent,
    browser: pairing ? Browsers.macOS("Safari") : Browsers.ubuntu("Chrome"),
    autoConnect: false,
    reconnect: (info) => {
      const delay = defaultReconnectPolicy(info)
      if (delay === false) queueMicrotask(() => onEnd?.(info))
      return delay
    },
    syncFullHistory: false,
    shouldSyncHistoryMessage: ({ syncType }) => ALLOWED_SYNC.has(syncType),
    shouldIgnoreJid: (jid) => isJidBroadcast(jid),
    fireInitQueries: false,
    markOnlineOnConnect: false,
    emitOwnEvents: false,
    enableRecentMessageCache: true,
    enableAutoSessionRecreation: true,
    generateHighQualityLinkPreview: false,
    qrTimeout: 120000,
    userDevicesCache,
    msgRetryCounterCache: makeCache(1000, 60 * MIN),
    mediaCache,
    getMessage: async (key) => get(key.id)?.message,
    cachedGroupMetadata: (jid) => getGroup(sock, jid)
  })
  sock.main = main
  watch(sock)

  let jid = ""
  sock.ev.on("connection.update", ({ connection }) => {
    if (connection === "open") conns.set((jid = botJid(sock)), sock)
    else if (connection === "close" && conns.get(jid) === sock) conns.delete(jid)
  })

  sock.ev.on("messages.upsert", ({ messages, type }) => {
    if (type && type !== "notify") return
    for (const msg of messages) {
      onMessage(sock, seen, msg).catch((e) => logger.error(e?.message || String(e)))
      queueMicrotask(() => save(msg))
    }
  })

  const syncGroups = (updates) => {
    for (const u of Array.isArray(updates) ? updates : [updates]) {
      if (u?.participants) groups.set(u.id, u)
      else if (u?.id) groups.del(u.id)
    }
  }
  sock.ev.on("groups.upsert", syncGroups)
  sock.ev.on("groups.update", syncGroups)
  sock.ev.on("group-participants.update", (update) => onParticipants(sock, update))

  return sock
}

Object.assign(globalThis, { silent, conns, botJid, isSubOwner, findBot, inGroup, primaryOf, createSocket })
