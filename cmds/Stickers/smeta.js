import webp from "node-webpmux"
import { downloadMediaMessage, normalizeMessageContent } from "baileys"
import { get } from "../../lib/cache.js"

export default {
  command: ["smeta", "setmeta"],
  help: ["Smeta"],
  desc: ["Cambia la metadata de un sticker (estático, animado o con audio)."],
  usage: ["<pack | autor> (responde a un sticker)"],
  run: async ({ m, msg, sock, text, usedPrefix = ".", command = "smeta" }) => {
    const target = msg.quoted?.type === "stickerMessage" ? msg.quoted : null
    const [packRaw = "", authorRaw = ""] = String(text || "").split("|").map((x) => x.trim())
    if (!target || (!packRaw && !authorRaw)) {
      m.react("🍂").catch(() => {})
      return sock.sendMessage(msg.chat, {
        text: `🌵 *¡Falta el sticker o la metadata!*\n\n- 🎭 *Uso:* Responde a un sticker con ${usedPrefix}${command} pack | autor\n\n> Ejemplo: ${usedPrefix}${command} Mi pack | Mi nombre`
      }, { quoted: msg.raw })
    }

    m.react("⏳").catch(() => {})
    try {
      const cached = normalizeMessageContent(get(target.id)?.message)
      const stickerMsg = cached?.stickerMessage || target.message?.stickerMessage
      const audioMsg = stickerMsg?.audioMessage || target.message?.stickerMessage?.audioMessage

      const [rawSticker, sound] = await Promise.all([
        downloadMediaMessage({ key: target.key, message: { stickerMessage: stickerMsg } }, "buffer", {}, { reuploadRequest: sock.updateMediaMessage }),
        audioMsg
          ? downloadMediaMessage({ key: target.key, message: { audioMessage: audioMsg } }, "buffer", {}, { reuploadRequest: sock.updateMediaMessage })
          : null
      ])

      const sticker = await addExif(rawSticker, packRaw, authorRaw)
      await sock.sendMessage(msg.chat, {
        sticker,
        ...(sound ? { sound } : {})
      }, { quoted: msg.raw })
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await sock.sendMessage(msg.chat, {
        text: `🌵 *¡Error al cambiar la metadata!*\n\n- ⚠️ ${e?.message || "Fallo desconocido"}\n\n> Intenta de nuevo.`
      }, { quoted: msg.raw })
    }
  }
}

async function addExif(buffer, pack, author) {
  const img = new webp.Image()
  await img.load(buffer)
  const json = Buffer.from(JSON.stringify({
    "sticker-pack-id": "tusum-bot",
    "sticker-pack-name": pack || "",
    "sticker-pack-publisher": author || "",
    emojis: [""]
  }))
  const head = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x16, 0x00, 0x00, 0x00
  ])
  const data = Buffer.concat([head, json])
  data.writeUIntLE(json.length, 14, 4)
  img.exif = data
  return img.save(null)
}
