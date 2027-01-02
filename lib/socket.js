import makeWASocket, {
  Browsers,
  areJidsSameUser,
  defaultReconnectPolicy,
  isJidBroadcast,
  isJidGroup,
  isPnUser,
  jidNormalizedUser,
  makeCacheableSignalKeyStore,
  normalizeMessageContent,
  proto,
  toNumber
} from "baileys"
import { handle, isCreator, matchCommand } from "./handler.js"
import { extractText, serialize } from "./serialize.js"
import { get, save, watch } from "./cache.js"
import { Bot, Chat, muted, registerUserResolver } from "./db.js"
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
    values: () => {
      const now = Date.now()
      const out = []
      for (const [k, entry] of map) {
        if (ttlMs && entry.exp < now) map.delete(k)
        else out.push(entry.val)
      }
      return out
    },
    flushAll: () => map.clear()
  }
}

export const silent = { level: "silent", info() {}, warn() {}, error() {}, debug() {}, trace() {}, fatal() {}, child() { return silent } }

const groups = makeCache(500, 30 * MIN)
const pendingGroups = new Map()
const absent = makeCache(1000, MIN)
const pendingPrimary = new Map()
const userDevicesCache = makeCache(2000, 30 * MIN)
const mediaCache = makeCache(150, 60 * MIN)
const claimed = new Set()

export const conns = new Map()

export function claim(id) {
  if (!id || claimed.has(id)) return false
  claimed.add(id)
  if (claimed.size > 300) claimed.delete(claimed.values().next().value)
  return true
}

export const botJid = (sock) => (sock?.user?.id ? jidNormalizedUser(sock.user.id) : "")

const sameBot = (bot, jid) => [bot?.user?.id, bot?.user?.lid, bot?.subId && `${bot.subId}@s.whatsapp.net`]
  .some((id) => id && jid && areJidsSameUser(id, jid))

export function isSubOwner(m, sock) {
  return Boolean(m?.fromMe || [m?.sender, m?.senderAlt, m?.senderPn].some((c) => sameBot(sock, c)))
}

export function findBot(jid) {
  for (const [key, bot] of conns) if (sameBot(bot, jid)) return key
}

export function inGroup(meta, bot) {
  return Boolean(meta?.participants?.some((p) => [p.id, p.lid, p.phoneNumber].some((id) => sameBot(bot, id))))
}

export function getGroup(sock, jid) {
  const cached = groups.get(jid)
  if (cached) return cached
  if (pendingGroups.has(jid)) return pendingGroups.get(jid)
  const req = sock.groupMetadata(jid)
    .then((data) => {
      if (data?.id && data.participants?.length) groups.set(data.id, data)
      return data
    })
    .catch(() => undefined)
    .finally(() => pendingGroups.delete(jid))
  pendingGroups.set(jid, req)
  return req
}

const digits = (v) => String(v || "").split("@")[0].split(":")[0].replace(/\D/g, "")
const validPhone = (d) => /^[1-9]\d{7,14}$/.test(d)

function pnFromJid(jid) {
  if (!jid) return ""
  const norm = jidNormalizedUser(String(jid))
  if (!isPnUser(norm)) return ""
  const d = digits(norm)
  return validPhone(d) ? d : ""
}

export async function resolvePhone(m, sock) {
  for (const c of [m?.senderPn, m?.sender, m?.senderAlt, m?.key?.participantAlt, m?.key?.remoteJidAlt]) {
    const pn = pnFromJid(c)
    if (pn) return pn
  }
  if (m?.fromMe) {
    const pn = pnFromJid(sock?.user?.id)
    if (pn) return pn
  }

  const ids = [...new Set([m?.sender, m?.senderAlt, m?.key?.participant, !m?.isGroup && m?.key?.remoteJid]
    .map((v) => (v ? jidNormalizedUser(String(v)) : ""))
    .filter(Boolean))]

  const sockets = [sock, ...conns.values()].filter(Boolean)
  for (const id of ids) {
    for (const s of sockets) {
      const mapped = await s.signalRepository?.lidMapping?.getPNForLID?.(id).catch(() => null)
      const pn = pnFromJid(mapped)
      if (pn) return pn
    }
  }

  const fromMeta = (meta) => {
    const hit = meta?.participants?.find((p) =>
      [p.id, p.lid, p.phoneNumber].some((pid) => pid && ids.some((id) => areJidsSameUser(pid, id)))
    )
    return hit ? pnFromJid(hit.phoneNumber) || pnFromJid(hit.id) : ""
  }

  if (m?.isGroup && sock) {
    let pn = fromMeta(await getGroup(sock, m.chat))
    if (pn) return pn
    const fresh = await sock.groupMetadata(m.chat).catch(() => null)
    if (fresh?.participants?.length) groups.set(m.chat, fresh)
    pn = fromMeta(fresh)
    if (pn) return pn
    for (const id of ids) {
      const mapped = await sock.signalRepository?.lidMapping?.getPNForLID?.(id).catch(() => null)
      pn = pnFromJid(mapped)
      if (pn) return pn
    }
  }

  for (const meta of groups.values()) {
    const pn = fromMeta(meta)
    if (pn) return pn
  }
  return ""
}

export async function primaryOf(chat) {
  const info = await Chat(chat)
  const jid = info?.system?.primaryBot
  const bot = jid && conns.get(jid)
  if (!bot || (!bot.main && muted.has(jid, chat))) return undefined
  if (bot.groups?.has(chat)) return jid

  const cached = groups.get(chat)
  if (cached && inGroup(cached, bot)) {
    bot.groups?.add(chat)
    return jid
  }

  const key = `${jid}\0${chat}`
  if (absent.get(key)) return undefined
  let req = pendingPrimary.get(key)
  if (!req) {
    req = bot.groupMetadata(chat)
      .then((meta) => {
        const ok = Boolean(meta?.id && (!meta.participants?.length || inGroup(meta, bot)))
        if (!ok) { absent.set(key, true); return false }
        if (meta.participants?.length) groups.set(chat, meta)
        bot.groups?.add(chat)
        return true
      })
      .catch(() => { absent.set(key, true); return false })
      .finally(() => pendingPrimary.delete(key))
    pendingPrimary.set(key, req)
  }
  return (await req) ? jid : undefined
}

async function onParticipants(sock, { id, action, participants } = {}) {
  if (!id || !["add", "remove", "leave"].includes(action)) return
  groups.del(id)
  if (action === "add") {
    for (const [key] of conns) absent.del(`${key}\0${id}`)
  } else {
    for (const [, b] of conns) b.groups?.delete(id)
  }

  const me = botJid(sock)
  if (!sock.main && muted.has(me, id)) return
  const lead = await primaryOf(id)
  if (lead ? lead !== me : !sock.main) return
  const info = await Chat(id)
  const template = action === "add" ? (info.system?.welcome || config.messages.welcome) : (info.system?.bye || config.messages.bye)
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

  const chat = raw.key.remoteJid
  const me = botJid(sock)
  if (me && !conns.has(me)) conns.set(me, sock)
  if (isJidGroup(chat)) {
    sock.groups?.add(chat)
    if (me) absent.del(`${me}\0${chat}`)
  }

  const normalized = normalizeMessageContent(raw.message)
  const custom = me ? (await Bot(me))?.prefix : undefined
  const matched = matchCommand(extractText(normalized), custom)
  if (!matched) return
  const allowMuted = Boolean(matched.plugin.allowMuted)
  if (!sock.main && muted.has(me, chat) && !allowMuted) return
  if (isJidGroup(chat) && !allowMuted) {
    const lead = await primaryOf(chat)
    if (lead && lead !== me) return
  }
  await handle(serialize(raw, sock, 0, normalized), sock, matched)
}

const validResolvedJid = (value) => typeof value === "string" && value !== "id-not-found" && value.includes("@")

async function resolveUserPair(id) {
  for (const sock of conns.values()) {
    if (typeof sock?.User !== "function") continue
    try {
      const result = await sock.User(id)
      if (result && (validResolvedJid(result.jid) || validResolvedJid(result.lid))) return result
    } catch {}
  }
  return null
}

registerUserResolver(resolveUserPair)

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
  sock.groups = new Set()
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
      if (u?.participants?.length) {
        groups.set(u.id, u)
        sock.groups.add(u.id)
      } else if (u?.id && !Array.isArray(u.participants)) {
        groups.del(u.id)
      }
    }
  }
  sock.ev.on("groups.upsert", syncGroups)
  sock.ev.on("groups.update", syncGroups)
  sock.ev.on("group-participants.update", (update) => onParticipants(sock, update))

  return sock
}

globalThis.isCreator ??= isCreator
Object.assign(globalThis, {
  silent,
  conns,
  claim,
  botJid,
  isSubOwner,
  findBot,
  inGroup,
  getGroup,
  resolvePhone,
  primaryOf,
  createSocket
})
