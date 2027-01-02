import { randomBytes } from "crypto"
import path from "path"
import { DisconnectReason, bytesToCrockford, openSqliteAuthStore } from "baileys"
import { config } from "../config.js"
import { createSocket } from "./socket.js"
import { dataDir } from "./db.js"
import { logger } from "./logger.js"

config.max_subbots ??= 30

const store = await openSqliteAuthStore({ dbPath: path.join(dataDir, "subbots.sqlite"), driver: "better-sqlite3" })
const subs = new Map()
const DEAD = new Set([DisconnectReason.loggedOut, DisconnectReason.multideviceMismatch])

const isLinked = (creds) => Boolean(creds && (creds.registered || creds.account || creds.signalIdentities?.length))

export const subCount = () => subs.size
export const hasSub = (id) => subs.has(id)

export async function stopSub(id, { logout = false, forget = logout } = {}) {
  const sub = subs.get(id)
  subs.delete(id)
  if (sub) {
    clearTimeout(sub.timer)
    if (logout) await sub.sock.logout().catch(() => {})
    await sub.sock.destroy().catch(() => {})
    sub.auth.close()
  }
  if (forget) await store.deleteAccount(id).catch(() => {})
}

function onEnd(id, sub, { statusCode }) {
  if (subs.get(id) !== sub) return
  const forget = DEAD.has(statusCode) || !isLinked(sub.auth.state.creds)
  logger.warn(`Sub-bot ${id} desconectado (código: ${statusCode ?? "?"})${forget ? ", sesión eliminada" : ""}`)
  stopSub(id, { forget })
}

export async function startSub(id, { pairing = false, onQr, onCode, onOpen, onError } = {}) {
  await stopSub(id)
  const auth = await store.account(id)
  if (!isLinked(auth.state.creds) && !onQr && !onCode) {
    auth.close()
    return store.deleteAccount(id)
  }

  const sub = { auth }
  if (onQr || onCode) {
    sub.timer = setTimeout(() => {
      if (subs.get(id) === sub && !isLinked(auth.state.creds)) stopSub(id, { forget: true })
    }, 90_000)
  }

  const sock = (sub.sock = createSocket(auth.state, { pairing, onEnd: (info) => onEnd(id, sub, info) }))
  sock.subId = id
  subs.set(id, sub)
  sock.ev.on("creds.update", auth.saveCreds)

  const report = (e) => logger.error(`Sub-bot ${id}: ${e?.message || e}`)
  let asked = false
  sock.ev.on("connection.update", ({ connection, qr }) => {
    if (qr && !asked) {
      asked = true
      if (pairing) {
        sock.requestPairingCode(id, bytesToCrockford(randomBytes(5))).then(onCode).catch((e) => {
          report(e)
          stopSub(id, { forget: !isLinked(auth.state.creds) })
          Promise.resolve(onError?.(e)).catch(report)
        })
      } else {
        Promise.resolve(onQr?.(qr)).catch(report)
      }
    }

    if (connection === "open") {
      clearTimeout(sub.timer)
      logger.info(`Sub-bot conectado: ${id}`)
      Promise.resolve(onOpen?.(sock)).catch(report)
      onOpen = undefined
    }
  })
  sock.connect().catch(() => {})
  return sock
}

export async function restoreSubs() {
  const accounts = await store.listAccounts()
  for (const entry of accounts) {
    const id = typeof entry === "string" ? entry : entry?.id
    if (!id) continue
    await startSub(id).catch((e) => logger.error(`Sub-bot ${id}: ${e?.message || e}`))
    await new Promise((r) => setTimeout(r, 1000))
  }
}

export async function closeSubs() {
  await Promise.all([...subs.keys()].map((id) => stopSub(id)))
  store.close()
}

Object.assign(globalThis, { subCount, hasSub, stopSub, startSub, restoreSubs, closeSubs })
