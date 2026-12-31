import { spawn } from "child_process"
import { downloadMediaMessage } from "baileys"

export default {
  command: ["toimg"],
  help: ["Toimg"],
  desc: ["Convierte un sticker a imagen PNG."],
  usage: ["(responde a un sticker)"],
  run: async ({ m, sock, usedPrefix = "." }) => {
    const p = usedPrefix || "."
    const target = m.quoted?.type === "stickerMessage" ? m.quoted : null
    if (!target) {
      return m.reply(`🍂 Responde a un sticker para convertirlo en imagen.\n\n*Uso:* \`${p}toimg\``)
    }

    m.react("⏳").catch(() => {})
    try {
      const buffer = await downloadMediaMessage(
        { key: target.key, message: target.message },
        "buffer",
        {},
        { reuploadRequest: sock.updateMediaMessage }
      )
      const image = await webpToPng(buffer)
      await sock.sendMessage(m.chat, { image }, { quoted: m.raw })
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await m.reply(`🍂 Error al convertir el sticker: ${e?.message || e}`)
    }
  }
}

function webpToPng(buffer) {
  return new Promise((resolve, reject) => {
    const ff = spawn("ffmpeg", [
      "-hide_banner", "-loglevel", "error",
      "-i", "pipe:0", "-frames:v", "1",
      "-f", "image2pipe", "-vcodec", "png", "pipe:1"
    ])
    const out = []
    let err = ""
    ff.stdout.on("data", (c) => out.push(c))
    ff.stderr.on("data", (c) => { err += c })
    ff.on("error", reject)
    ff.on("close", (code) => (code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(err.trim() || `ffmpeg ${code}`))))
    ff.stdin.end(buffer)
  })
}
