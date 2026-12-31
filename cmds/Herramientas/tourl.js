import { createHash } from "crypto"
import { downloadMediaMessage } from "baileys"

export default {
  command: ["tourl"],
  help: ["Tourl"],
  desc: ["Sube cualquier media y devuelve un enlace."],
  usage: ["[pone | sylphy | up1 | uguu]"],
  run: async ({ m, sock, args, usedPrefix = "." }) => {
    const p = usedPrefix || "."
    const target = m.isMedia ? m : (m.quoted?.isMedia ? m.quoted : null)
    if (!target) {
      return m.reply(`🍂 Responde o envía una imagen, video, audio, sticker o documento.\n\n*Uso:* \`${p}tourl [pone | sylphy | up1 | uguu]\`\n> Ej: \`${p}tourl\``)
    }

    const choice = (args[0] || "").toLowerCase()
    const order = choice && hosts[choice] ? [choice] : ["pone", "sylphy", "up1", "uguu"]

    m.react("⏳").catch(() => {})
    try {
      const buffer = await downloadMediaMessage(
        { key: target.key, message: target.message },
        "buffer",
        {},
        { reuploadRequest: sock.updateMediaMessage }
      )
      const mime = (target.mimetype || "application/octet-stream").split(";")[0].trim()
      const rawName = target.message?.[target.type]?.fileName || `file.${extFromMime(mime)}`
      const name = String(rawName).replace(/[^a-zA-Z0-9.\-_]/g, "_") || "file.bin"

      let uploaded
      let lastErr
      for (const host of order) {
        try {
          uploaded = await hosts[host](buffer, name, mime)
          break
        } catch (e) {
          lastErr = e
        }
      }
      if (!uploaded) throw lastErr || new Error("No se pudo subir el archivo.")

      const text =
        "`乂 Tourl` 🌿\n\n" +
        `- *Servidor ::* ${uploaded.host}\n` +
        `- *Duración ::* ${uploaded.duration}\n` +
        `- *Tamaño ::* ${formatSize(buffer.length)}\n` +
        `- *URL ::* ${uploaded.url}\n\n` +
        `> ${cf.bot_name}`

      await m.reply(text)
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await m.reply(`🍂 Error al subir el archivo: ${e?.message || e}`)
    }
  }
}

const CHUNK_SIZE = 10 * 1024 * 1024

const mimeExts = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/ogg": "ogg",
  "application/pdf": "pdf",
  "text/plain": "txt"
}

const extFromMime = (mime) => mimeExts[mime] || mime.split("/")[1] || "bin"

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

async function uploadSylphy(buffer, name, mime) {
  const form = new FormData()
  form.append("file", new Blob([buffer], { type: mime }), name)
  const res = await fetch("https://files.sylphyy.xyz/upload", {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(60000)
  })
  const data = await res.json().catch(() => null)
  const url = data?.data?.url
  if (!res.ok || !url) throw new Error(data?.message || `Sylphy HTTP ${res.status}`)
  return { host: "files.sylphyy.xyz", url, duration: "Permanente" }
}

async function uploadUguu(buffer, name, mime) {
  const form = new FormData()
  form.append("files[]", new Blob([buffer], { type: mime }), name)
  const res = await fetch("https://uguu.me/upload", {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(60000)
  })
  const data = await res.json().catch(() => null)
  const url = data?.files?.[0]?.url
  if (!res.ok || !url) throw new Error(data?.description || `Uguu HTTP ${res.status}`)
  return { host: "uguu.me", url, duration: "3 horas" }
}

async function uploadUp1(buffer, name, mime) {
  const base = "https://up1.sr00.workers.dev"
  const post = async (path, body) => {
    const res = await fetch(`${base}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60000)
    })
    const data = await res.json().catch(() => null)
    if (!res.ok || !data || data.error) throw new Error(data?.error ? JSON.stringify(data.error) : `up1 HTTP ${res.status}`)
    return data
  }

  const start = await post("/api/start", { filename: name, mimetype: mime, size: buffer.length })
  const parts = []
  const total = Math.ceil(buffer.length / CHUNK_SIZE)

  for (let i = 0; i < total; i++) {
    const chunk = buffer.subarray(i * CHUNK_SIZE, Math.min((i + 1) * CHUNK_SIZE, buffer.length))
    const md5 = createHash("md5").update(chunk).digest("base64")
    const slot = await post("/api/upload", {
      md5,
      part: i + 1,
      region: start.region,
      size: chunk.length,
      upload_id: start.upload_id,
      uri: start.uri,
      location_url: start.location_url
    })
    const put = await fetch(slot.url, {
      method: "PUT",
      headers: slot.headers,
      body: chunk,
      signal: AbortSignal.timeout(120000)
    })
    if (!put.ok) throw new Error(`up1 PUT HTTP ${put.status}`)
    parts.push({ part_number: i + 1, etag: put.headers.get("etag") })
  }

  const done = await post("/api/complete", {
    filename: name,
    mimetype: mime,
    size: buffer.length,
    region: start.region,
    upload_id: start.upload_id,
    uri: start.uri,
    location_url: start.location_url,
    parts
  })
  if (!done?.url) throw new Error("up1 sin URL")
  return { host: "up1.sr00.workers.dev", url: done.url, duration: "Permanente" }
}

async function uploadPone(buffer, name, mime) {
  const form = new FormData()
  form.append("files[]", new Blob([buffer], { type: mime }), name)
  const res = await fetch("https://pone.rs/upload", {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(60000)
  })
  const data = await res.json().catch(() => null)
  const url = data?.files?.[0]?.url
  if (!res.ok || !url) throw new Error(data?.description || `pone.rs HTTP ${res.status}`)
  return { host: "pone.rs", url, duration: "Permanente" }
}

const hosts = {
  pone: uploadPone,
  sylphy: uploadSylphy,
  up1: uploadUp1,
  uguu: uploadUguu
}
