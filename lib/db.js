import Database from "better-sqlite3"
import { AsyncLocalStorage } from "async_hooks"
import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"
import { isHostedLidUser, isHostedPnUser, isLidUser, isPnUser, jidNormalizedUser } from "baileys"
import { config } from "../config.js"
import { logger } from "./logger.js"

export const dataDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../data")
fs.mkdirSync(dataDir, { recursive: true })

const models = {
  user: { table: "users", columns: ["id", "lid", "name", "banned", "ban_reason", "xp", "coin", "level"], json: [] },
  chat: { table: "chats", columns: ["id", "banned", "antiLink", "nsfw", "onlyAdmin", "welcome", "detect", "system"], json: ["system"] },
  bot: { table: "bots", columns: ["id", "name", "prefix", "noPrefix", "image", "public"], json: ["prefix"] }
}

const aliases = {
  user: models.user,
  users: models.user,
  chat: models.chat,
  chats: models.chat,
  bot: models.bot,
  bots: models.bot
}

let db = null
let ready = false
let currentFile = path.join(dataDir, "atlas.db")
const statements = new Map()
const columns = new Map()
const mutedSet = new Set()
const messageContext = new AsyncLocalStorage()
const resolvingUsers = new Map()
const attemptedUsers = new Set()
let userResolver = null

const plain = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value)
const jsonValue = (value) => Boolean(value) && typeof value === "object"
const muteKey = (bot, chat) => `${bot}\0${chat}`
const quote = (value) => `'${String(value).replace(/'/g, "''")}'`
const isPnJid = (value) => Boolean(value) && (isPnUser(value) || isHostedPnUser(value))
const isLidJid = (value) => Boolean(value) && (isLidUser(value) || isHostedLidUser(value))

function defaultPrefix() {
  const list = [config.prefix ?? [".", "#", "/"]].flat().filter(Boolean)
  return list.length ? list : [".", "#", "/"]
}

function defaultSystem() {
  return {
    welcome: config.messages?.welcome ?? "Hola @user bienvenido a @group",
    bye: config.messages?.bye ?? "Adiós @user, salió de @group",
    primaryBot: ""
  }
}

function createDefaults(model, id) {
  if (model === "bot") return {
    id,
    name: config.bot_name ?? "",
    prefix: JSON.stringify(defaultPrefix()),
    noPrefix: 0,
    image: config.bot_image ?? "",
    public: 1
  }
  if (model === "chat") return {
    id,
    banned: 0,
    antiLink: 0,
    nsfw: 0,
    onlyAdmin: 0,
    welcome: 0,
    detect: 0,
    system: JSON.stringify(defaultSystem())
  }
  return {
    id,
    lid: "",
    name: "",
    banned: 0,
    ban_reason: "",
    xp: "0",
    coin: "0",
    level: "0"
  }
}

function tableOf(model) {
  const entry = aliases[String(model ?? "").toLowerCase()]
  if (!entry) throw new Error(`Modelo inválido: ${model}`)
  return entry
}

function modelName(table) {
  for (const [name, entry] of Object.entries(models)) {
    if (entry.table === table) return name
  }
  return "user"
}

function prep(key, sql) {
  let statement = statements.get(key)
  if (!statement) {
    statement = db.prepare(sql)
    statements.set(key, statement)
  }
  return statement
}

function encode(kind, value) {
  if (typeof value === "boolean") return value ? 1 : 0
  if (value === null || value === undefined) return null
  if (kind === "json" || typeof value === "object") return JSON.stringify(value)
  return value
}

function decode(kind, value) {
  if (value === null || value === undefined) return value
  if (kind !== "json" || typeof value !== "string") return value
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

function literal(value) {
  if (typeof value === "number") return String(value)
  return quote(value)
}

function mergePlain(base, patch) {
  const out = plain(base) ? { ...base } : {}
  for (const [key, value] of Object.entries(patch)) {
    if (plain(value) && plain(out[key])) out[key] = mergePlain(out[key], value)
    else out[key] = value
  }
  return out
}

function setPath(target, parts, value) {
  let current = target
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i]
    if (!plain(current[part])) current[part] = {}
    current = current[part]
  }
  current[parts[parts.length - 1]] = value
}

function loadColumns(table) {
  const map = new Map()
  for (const column of db.prepare(`PRAGMA table_info(${table})`).all()) map.set(column.name, "scalar")
  for (const row of db.prepare("SELECT column_name, kind FROM _db_columns WHERE table_name = ?").all(table)) {
    if (map.has(row.column_name)) map.set(row.column_name, row.kind)
  }
  columns.set(table, map)
}

function seedColumns() {
  const insert = db.prepare("INSERT OR IGNORE INTO _db_columns (table_name, column_name, kind) VALUES (?, ?, ?)")
  for (const entry of Object.values(models)) {
    for (const column of entry.json) insert.run(entry.table, column, "json")
  }
}

function createSchema() {
  const systemDefault = quote(JSON.stringify(defaultSystem()))
  const prefixDefault = quote(JSON.stringify(defaultPrefix()))
  db.exec(`
    CREATE TABLE IF NOT EXISTS _db_columns (
      table_name TEXT NOT NULL,
      column_name TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'scalar',
      PRIMARY KEY (table_name, column_name)
    ) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS _db_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    ) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      lid TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL DEFAULT '',
      banned INTEGER NOT NULL DEFAULT 0,
      ban_reason TEXT NOT NULL DEFAULT '',
      xp TEXT NOT NULL DEFAULT '0',
      coin TEXT NOT NULL DEFAULT '0',
      level TEXT NOT NULL DEFAULT '0'
    ) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS chats (
      id TEXT PRIMARY KEY,
      banned INTEGER NOT NULL DEFAULT 0,
      antiLink INTEGER NOT NULL DEFAULT 0,
      nsfw INTEGER NOT NULL DEFAULT 0,
      onlyAdmin INTEGER NOT NULL DEFAULT 0,
      welcome INTEGER NOT NULL DEFAULT 0,
      detect INTEGER NOT NULL DEFAULT 0,
      system TEXT NOT NULL DEFAULT ${systemDefault}
    ) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS bots (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL DEFAULT '',
      prefix TEXT NOT NULL DEFAULT ${prefixDefault},
      noPrefix INTEGER NOT NULL DEFAULT 0,
      image TEXT NOT NULL DEFAULT '',
      public INTEGER NOT NULL DEFAULT 1
    ) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS muted_bots (
      bot TEXT NOT NULL,
      chat TEXT NOT NULL,
      PRIMARY KEY (bot, chat)
    ) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS users_lid_idx ON users(lid);
  `)
}

function rowObject(table, row) {
  if (!row) return undefined
  const map = columns.get(table)
  const out = {}
  for (const [key, value] of Object.entries(row)) out[key] = decode(map?.get(key) ?? "scalar", value)
  return out
}

function readRow(model, id) {
  const entry = tableOf(model)
  const row = prep(`select:${entry.table}`, `SELECT * FROM ${entry.table} WHERE id = ?`).get(String(id))
  return rowObject(entry.table, row)
}

function listRows(model) {
  const entry = tableOf(model)
  return prep(`list:${entry.table}`, `SELECT * FROM ${entry.table}`).all().map((row) => rowObject(entry.table, row))
}

function createRow(model, id) {
  const entry = tableOf(model)
  const defaults = createDefaults(modelName(entry.table), String(id))
  const keys = Object.keys(defaults)
  const sql = `INSERT OR IGNORE INTO ${entry.table} (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`
  prep(`insert:${entry.table}`, sql).run(...keys.map((key) => defaults[key]))
}

function ensureRow(model, id) {
  const row = readRow(model, id)
  if (row) return row
  createRow(model, id)
  return readRow(model, id)
}

function writeColumn(entry, id, column, value, kind) {
  const encoded = encode(kind, value)
  prep(`update:${entry.table}:${column}`, `UPDATE ${entry.table} SET "${column}" = ? WHERE id = ?`).run(encoded, String(id))
}

function setOne(entry, id, key, value) {
  const model = modelName(entry.table)
  ensureRow(model, id)
  const map = columns.get(entry.table)
  const parts = key.split(".")
  const root = parts[0]
  if (!map.has(root)) throw new Error(`La columna "${root}" no existe en ${entry.table}`)
  if (root === "id") throw new Error("El id no se puede modificar")

  if (parts.length > 1) {
    const row = readRow(model, id)
    const base = plain(row[root]) ? { ...row[root] } : {}
    setPath(base, parts.slice(1), value)
    writeColumn(entry, id, root, base, "json")
    return
  }

  let kind = map.get(root)
  let next = value

  if (model === "bot" && root === "prefix") {
    if (typeof next === "string") next = [next]
    else if (!Array.isArray(next)) next = next == null ? defaultPrefix() : [next]
  }

  if (jsonValue(next)) {
    if (kind !== "json") {
      kind = "json"
      map.set(root, "json")
      db.prepare("INSERT OR REPLACE INTO _db_columns (table_name, column_name, kind) VALUES (?, ?, ?)").run(entry.table, root, "json")
    }
    if (plain(next)) {
      const current = readRow(model, id)?.[root]
      if (plain(current)) next = mergePlain(current, next)
    }
    writeColumn(entry, id, root, next, "json")
    return
  }

  writeColumn(entry, id, root, next, kind === "json" ? "json" : "scalar")
}

function getSync(model, id) {
  ensureDb()
  if (id === undefined || id === null || id === "") return listRows(model)
  return ensureRow(model, String(id))
}

function setSync(model, id, key, value) {
  ensureDb()
  if (id === undefined || id === null || id === "") throw new Error("Falta el id")
  const entry = tableOf(model)
  const stringId = String(id)
  ensureRow(model, stringId)

  if (key && typeof key === "object" && !Array.isArray(key)) {
    const run = db.transaction(() => {
      for (const [field, val] of Object.entries(key)) setOne(entry, stringId, field, val)
    })
    run()
    return readRow(model, stringId)
  }

  if (typeof key !== "string" || !key) throw new Error("Campo inválido")
  setOne(entry, stringId, key, value)
  return readRow(model, stringId)
}

function addColumnSync(model, column, value) {
  ensureDb()
  const entry = tableOf(model)
  if (typeof column !== "string" || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(column)) throw new Error("Nombre de columna inválido")
  const map = columns.get(entry.table)

  if (map.has(column)) {
    let kind = map.get(column)
    if (jsonValue(value) && kind !== "json") {
      kind = "json"
      map.set(column, "json")
      db.prepare("INSERT OR REPLACE INTO _db_columns (table_name, column_name, kind) VALUES (?, ?, ?)").run(entry.table, column, "json")
    }
    if (value !== undefined && value !== null) {
      const encoded = encode(kind, value)
      db.prepare(`UPDATE ${entry.table} SET "${column}" = ? WHERE "${column}" IS NULL`).run(encoded)
    }
    return true
  }

  const kind = jsonValue(value) ? "json" : "scalar"
  let type = "TEXT"
  if (kind === "scalar") {
    if (typeof value === "boolean") type = "INTEGER"
    else if (typeof value === "number") type = Number.isInteger(value) ? "INTEGER" : "REAL"
  }

  const encoded = encode(kind, value)
  const defaultSql = value === undefined || value === null ? "DEFAULT NULL" : `DEFAULT ${literal(encoded)}`
  db.exec(`ALTER TABLE ${entry.table} ADD COLUMN "${column}" ${type} ${defaultSql}`)
  map.set(column, kind)
  db.prepare("INSERT OR REPLACE INTO _db_columns (table_name, column_name, kind) VALUES (?, ?, ?)").run(entry.table, column, kind)
  statements.clear()
  return true
}

function migrateLegacy(file) {
  const legacyFile = path.join(path.dirname(file), "bot.sqlite")
  if (!fs.existsSync(legacyFile)) return
  const migrated = db.prepare("SELECT value FROM _db_meta WHERE key = ?").get("legacy_bot")
  if (migrated) return

  try {
    const old = new Database(legacyFile, { readonly: true })
    const tables = new Set(old.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((row) => row.name))

    if (tables.has("primary_bot")) {
      for (const row of old.prepare("SELECT chat, bot FROM primary_bot").all()) {
        const chat = String(row.chat)
        const bot = String(row.bot)
        setOne(models.chat, chat, "system.primaryBot", bot)
      }
    }

    if (tables.has("muted_bot")) {
      const insert = db.prepare("INSERT OR IGNORE INTO muted_bots (bot, chat) VALUES (?, ?)")
      for (const row of old.prepare("SELECT bot, chat FROM muted_bot").all()) {
        const bot = String(row.bot)
        const chat = String(row.chat)
        insert.run(bot, chat)
        mutedSet.add(muteKey(bot, chat))
      }
    }

    if (tables.has("bot_prefix")) {
      for (const row of old.prepare("SELECT bot, prefix FROM bot_prefix").all()) {
        const bot = String(row.bot)
        const prefix = String(row.prefix)
        setOne(models.bot, bot, "prefix", [prefix])
      }
    }

    old.close()
    db.prepare("INSERT OR REPLACE INTO _db_meta (key, value) VALUES (?, ?)").run("legacy_bot", String(Date.now()))
  } catch (error) {
    logger.warn(`No se pudo migrar bot.sqlite: ${error?.message || error}`)
  }
}

function openDb(file) {
  if (db) {
    try { db.close() } catch {}
    db = null
  }
  currentFile = file
  fs.mkdirSync(path.dirname(file), { recursive: true })
  db = new Database(file)
  db.pragma("journal_mode = WAL")
  db.pragma("synchronous = NORMAL")
  db.pragma("busy_timeout = 5000")
  db.pragma("foreign_keys = ON")
  statements.clear()
  columns.clear()
  mutedSet.clear()
  attemptedUsers.clear()
  resolvingUsers.clear()
  createSchema()
  seedColumns()
  for (const entry of Object.values(models)) loadColumns(entry.table)
  for (const row of db.prepare("SELECT bot, chat FROM muted_bots").all()) mutedSet.add(muteKey(row.bot, row.chat))
  ready = true
  migrateLegacy(file)
}

function ensureDb() {
  if (ready && db) return
  openDb(currentFile)
}

function normalizeUserJid(value) {
  const raw = typeof value === "number" ? String(value) : value
  if (typeof raw !== "string") return ""
  const trimmed = raw.trim()
  if (!trimmed || trimmed === "id-not-found") return ""
  if (!trimmed.includes("@")) {
    const digits = trimmed.replace(/\D/g, "")
    return digits ? `${digits}@s.whatsapp.net` : ""
  }
  const normalized = jidNormalizedUser(trimmed)
  if (!normalized || normalized === "id-not-found" || !normalized.includes("@")) return ""
  return normalized
}

function parseUserInput(input) {
  if (plain(input)) {
    let jid = normalizeUserJid(input.jid) || normalizeUserJid(input.id)
    let lid = normalizeUserJid(input.lid)
    if (isLidJid(jid)) {
      if (!lid) lid = jid
      jid = ""
    }
    if (isPnJid(lid)) {
      if (!jid) jid = lid
      lid = ""
    }
    const id = jid || lid || normalizeUserJid(input.id ?? input.jid ?? input.lid)
    return { id, jid, lid }
  }

  const id = normalizeUserJid(input)
  return {
    id,
    jid: isPnJid(id) ? id : "",
    lid: isLidJid(id) ? id : ""
  }
}

function contextForUser(keys) {
  const context = messageContext.getStore()
  if (!context) return {}
  const ids = [context.sender, context.senderAlt, context.senderPn, ...(Array.isArray(context.ids) ? context.ids : [])]
    .map(normalizeUserJid)
    .filter(Boolean)
  const wanted = keys.filter(Boolean)
  if (!wanted.some((key) => ids.includes(key))) return {}
  return {
    jid: ids.find(isPnJid) || "",
    lid: ids.find(isLidJid) || "",
    pushName: typeof context.pushName === "string" ? context.pushName.trim() : "",
    sock: context.sock
  }
}

function findUserRow(id) {
  if (!id) return undefined
  const entry = models.user
  return rowObject(entry.table, prep("select:users:any", "SELECT * FROM users WHERE id = ? OR lid = ? LIMIT 1").get(String(id), String(id)))
}

function mergeUserRows(primary, secondary) {
  const entry = models.user
  const map = columns.get(entry.table)
  const run = db.transaction(() => {
    for (const [column, kind] of map) {
      if (column === "id") continue
      const current = primary[column]
      const other = secondary[column]
      const empty = current === null || current === undefined || current === "" || current === 0 || current === "0"
      const useful = other !== null && other !== undefined && other !== "" && other !== 0 && other !== "0"
      if (empty && useful) writeColumn(entry, primary.id, column, other, kind)
    }
    prep("delete:users", "DELETE FROM users WHERE id = ?").run(secondary.id)
  })
  run()
}

function saveUserIdentity(row, jid, lid) {
  const storedJid = isPnJid(row.id) ? row.id : isPnJid(row.lid) ? row.lid : ""
  const storedLid = isLidJid(row.lid) ? row.lid : ""
  const pn = jid || storedJid
  const targetId = pn || row.id
  const renaming = targetId !== row.id
  const targetLid = storedLid || (isLidJid(lid) ? lid : "") || (renaming && isLidJid(row.id) ? row.id : "")

  if (renaming) {
    const existing = readRow("user", targetId)
    if (existing && existing.id !== row.id) {
      mergeUserRows(existing, row)
      const merged = readRow("user", targetId)
      if (targetLid && !merged.lid && targetLid !== targetId) {
        writeColumn(models.user, targetId, "lid", targetLid, "scalar")
        return readRow("user", targetId)
      }
      return merged
    }
    if (targetLid && targetLid !== row.lid) {
      prep("rename:users", "UPDATE users SET id = ?, lid = ? WHERE id = ?").run(targetId, targetLid, row.id)
    } else {
      prep("rename:users:id", "UPDATE users SET id = ? WHERE id = ?").run(targetId, row.id)
    }
    return readRow("user", targetId)
  }

  const nextLid = storedLid || (isLidJid(lid) ? lid : "")
  if (isPnJid(row.id) && nextLid && nextLid !== row.lid && nextLid !== row.id) {
    writeColumn(models.user, row.id, "lid", nextLid, "scalar")
    return readRow("user", row.id)
  }
  return row
}

function markAttempted(id) {
  attemptedUsers.add(id)
  if (attemptedUsers.size > 5000) attemptedUsers.delete(attemptedUsers.values().next().value)
}

function resolveWithTimeout(promise, ms = 8000) {
  return new Promise((done) => {
    const timer = setTimeout(() => done(null), ms)
    timer.unref?.()
    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer)
        done(value)
      },
      () => {
        clearTimeout(timer)
        done(null)
      }
    )
  })
}

async function lookupUserPair(id, sock) {
  if (!id) return {}
  if (resolvingUsers.has(id)) return resolvingUsers.get(id)
  if (attemptedUsers.has(id)) return {}
  markAttempted(id)
  const external = userResolver
  const task = (async () => {
    const runners = []
    if (sock && typeof sock.User === "function") runners.push((value) => sock.User(value))
    else if (typeof external === "function") runners.push(external)
    for (const run of runners) {
      try {
        const result = await resolveWithTimeout(run(id))
        const values = [result?.jid, result?.lid].map(normalizeUserJid).filter(Boolean)
        const jid = values.find(isPnJid) || ""
        const lid = values.find(isLidJid) || ""
        if (jid || lid) return { jid, lid }
      } catch {}
    }
    return {}
  })().finally(() => resolvingUsers.delete(id))
  resolvingUsers.set(id, task)
  return task
}

async function ensureUser(rawInput) {
  ensureDb()
  const input = parseUserInput(rawInput)
  if (!input.id) throw new Error("Falta el id")

  const context = contextForUser([input.id, input.jid, input.lid].filter(Boolean))
  let jid = input.jid || context.jid || ""
  let lid = input.lid || context.lid || ""

  let row = findUserRow(input.id)
  if (!row && jid) row = findUserRow(jid)
  if (!row && lid) row = findUserRow(lid)

  if (row) {
    if (!jid && isPnJid(row.id)) jid = row.id
    if (!jid && isPnJid(row.lid)) jid = row.lid
    if (!lid && isLidJid(row.lid)) lid = row.lid
    if (!lid && isLidJid(row.id)) lid = row.id
  }

  if (!jid || !lid) {
    const seed = input.id || jid || lid
    const pair = await lookupUserPair(seed, context.sock)
    if (pair.jid && !jid) jid = pair.jid
    if (pair.lid && !lid) lid = pair.lid
    if (!row && pair.jid) row = findUserRow(pair.jid)
    if (!row && pair.lid) row = findUserRow(pair.lid)
    if (row) {
      if (!jid && isPnJid(row.id)) jid = row.id
      if (!jid && isPnJid(row.lid)) jid = row.lid
      if (!lid && isLidJid(row.lid)) lid = row.lid
      if (!lid && isLidJid(row.id)) lid = row.id
    }
  }

  if (!row) {
    const targetId = jid || input.id
    createRow("user", targetId)
    row = readRow("user", targetId)
  }

  row = saveUserIdentity(row, jid, lid)

  if (context.pushName && !row.name) {
    writeColumn(models.user, row.id, "name", context.pushName, "scalar")
    row = readRow("user", row.id)
  }

  return row
}

export function withUserContext(context, callback) {
  return messageContext.run(context, callback)
}

export function registerUserResolver(resolver) {
  userResolver = typeof resolver === "function" ? resolver : null
}

export async function initDb(file = currentFile) {
  openDb(file)
  const shown = path.relative(process.cwd(), file) || file
  logger.info(`La db se cargó correctamente en ${shown}`)
  return true
}

export async function Bot(id, key, value) {
  if (key !== undefined) return setSync("bot", id, key, value)
  return getSync("bot", id)
}

export async function Chat(id, key, value) {
  if (key !== undefined) return setSync("chat", id, key, value)
  return getSync("chat", id)
}

export async function User(id, key, value) {
  ensureDb()
  if (key !== undefined) {
    const row = await ensureUser(id)
    return setSync("user", row.id, key, value)
  }
  if (id === undefined || id === null || id === "") return listRows("user")
  return ensureUser(id)
}

export async function addDb(model, column, value) {
  return addColumnSync(model, column, value)
}

export const muted = {
  has: (bot, chat) => mutedSet.has(muteKey(bot, chat)),
  set: (bot, chat, off) => {
    ensureDb()
    const key = muteKey(bot, chat)
    if (off) {
      prep("mute:add", "INSERT OR IGNORE INTO muted_bots (bot, chat) VALUES (?, ?)").run(bot, chat)
      mutedSet.add(key)
    } else {
      prep("mute:del", "DELETE FROM muted_bots WHERE bot = ? AND chat = ?").run(bot, chat)
      mutedSet.delete(key)
    }
    return Boolean(off)
  }
}

export function closeDb() {
  if (!db) return
  try { db.close() } catch {}
  db = null
  ready = false
  statements.clear()
}
