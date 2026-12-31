import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"
import { DatabaseSync } from "node:sqlite"

export const dataDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../data")
fs.mkdirSync(dataDir, { recursive: true })

export const db = new DatabaseSync(path.join(dataDir, "bot.sqlite"))
db.exec(`
  PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS primary_bot (chat TEXT PRIMARY KEY, bot TEXT NOT NULL) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS muted_bot (bot TEXT NOT NULL, chat TEXT NOT NULL, PRIMARY KEY (bot, chat)) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS bot_prefix (bot TEXT PRIMARY KEY, prefix TEXT NOT NULL) WITHOUT ROWID;
`)

const primaries = new Map(db.prepare("SELECT chat, bot FROM primary_bot").all().map((r) => [r.chat, r.bot]))
const upsertPrimary = db.prepare("INSERT INTO primary_bot (chat, bot) VALUES (?, ?) ON CONFLICT(chat) DO UPDATE SET bot = excluded.bot")
const removePrimary = db.prepare("DELETE FROM primary_bot WHERE chat = ?")

export const primary = {
  get: (chat) => primaries.get(chat),
  set: (chat, bot) => { upsertPrimary.run(chat, bot); primaries.set(chat, bot) },
  del: (chat) => { removePrimary.run(chat); return primaries.delete(chat) }
}

const muteKey = (bot, chat) => `${bot}\0${chat}`
const mutedSet = new Set(db.prepare("SELECT bot, chat FROM muted_bot").all().map((r) => muteKey(r.bot, r.chat)))
const insertMute = db.prepare("INSERT OR IGNORE INTO muted_bot (bot, chat) VALUES (?, ?)")
const deleteMute = db.prepare("DELETE FROM muted_bot WHERE bot = ? AND chat = ?")

export const muted = {
  has: (bot, chat) => mutedSet.has(muteKey(bot, chat)),
  set: (bot, chat, off) => {
    const key = muteKey(bot, chat)
    if (off) { insertMute.run(bot, chat); mutedSet.add(key) }
    else { deleteMute.run(bot, chat); mutedSet.delete(key) }
    return Boolean(off)
  }
}

const customPrefixes = new Map(db.prepare("SELECT bot, prefix FROM bot_prefix").all().map((r) => [r.bot, r.prefix]))
const upsertPrefix = db.prepare("INSERT INTO bot_prefix (bot, prefix) VALUES (?, ?) ON CONFLICT(bot) DO UPDATE SET prefix = excluded.prefix")
const removePrefix = db.prepare("DELETE FROM bot_prefix WHERE bot = ?")

export const botPrefix = {
  get: (bot) => customPrefixes.get(bot),
  set: (bot, prefix) => { upsertPrefix.run(bot, prefix); customPrefixes.set(bot, prefix) },
  del: (bot) => { removePrefix.run(bot); return customPrefixes.delete(bot) }
}

export const closeDb = () => { try { db.close() } catch {} }

Object.assign(globalThis, { dataDir, db, primary, muted, botPrefix, closeDb })
