import { spawn } from "child_process"
import { randomBytes } from "crypto"
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "fs"
import { tmpdir } from "os"
import { join, resolve } from "path"
import webp from "node-webpmux"
import { downloadMediaMessage, normalizeMessageContent } from "baileys"
import { get } from "../../lib/cache.js"

export default {
  command: ["tovideo", "tomp4"],
  help: ["Tovideo"],
  desc: ["Convierte un sticker animado (o con audio) a video MP4."],
  usage: ["(responde a un sticker)"],
  run: async ({ m, sock, usedPrefix = "." }) => {
    const p = usedPrefix || "."
    const target = m.quoted?.type === "stickerMessage" ? m.quoted : null
    if (!target) {
      return m.reply(`🍂 Responde a un sticker animado para convertirlo en video.\n\n*Uso:* \`${p}tovideo\` | Alias: \`${p}tomp4\``)
    }

    m.react("⏳").catch(() => {})
    try {
      const cached = normalizeMessageContent(get(target.id)?.message)
      const stickerMsg = cached?.stickerMessage || target.message?.stickerMessage
      const audioMsg = stickerMsg?.audioMessage || target.message?.stickerMessage?.audioMessage
      const audioMime = audioMsg?.mimetype || ""

      const [buffer, audio] = await Promise.all([
        downloadMediaMessage({ key: target.key, message: { stickerMessage: stickerMsg } }, "buffer", {}, { reuploadRequest: sock.updateMediaMessage }),
        audioMsg
          ? downloadMediaMessage({ key: target.key, message: { audioMessage: audioMsg } }, "buffer", {}, { reuploadRequest: sock.updateMediaMessage }).catch(() => null)
          : null
      ])

      const video = await stickerToMp4(buffer, audio, audioMime)
      await sock.sendMessage(m.chat, { video, mimetype: "video/mp4" }, { quoted: m.raw })
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await m.reply(`🍂 Error al convertir el sticker: ${e?.message || e}`)
    }
  }
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const proc = spawn("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", ...args])
    let log = ""
    proc.stderr.on("data", (c) => { log += c })
    proc.on("error", reject)
    proc.on("close", (code) => (code === 0 ? resolve() : reject(new Error(log.trim() || `ffmpeg ${code}`))))
  })
}

async function stickerToMp4(buffer, audioBuffer, audioMime = "") {
  const dir = resolve(tmpdir(), `tovideo_${randomBytes(6).toString("hex")}`)
  mkdirSync(dir, { recursive: true })
  const outMp4 = join(dir, "out.mp4")

  try {
    const img = new webp.Image()
    await img.load(buffer)

    if (!img.hasAnim && !audioBuffer) {
      throw new Error("Este sticker no es animado ni tiene audio. Usa .toimg.")
    }

    let videoArgs
    if (img.hasAnim) {
      const frames = img.anim.frames
      const buffers = await img.demux({ buffers: true })
      const lines = []
      for (let i = 0; i < buffers.length; i++) {
        const name = `f${i}.png`
        const pngPath = join(dir, name)
        const webpPath = join(dir, `f${i}.webp`)
        writeFileSync(webpPath, buffers[i])
        await runFfmpeg(["-i", webpPath, "-frames:v", "1", pngPath])
        const dur = Math.max((frames[i]?.delay || 40) / 1000, 0.02)
        lines.push(`file '${name}'`, `duration ${dur}`)
      }
      if (buffers.length) {
        lines.push(`file 'f${buffers.length - 1}.png'`)
      }
      const listPath = join(dir, "frames.txt")
      writeFileSync(listPath, lines.join("\n"))
      videoArgs = ["-f", "concat", "-safe", "0", "-i", listPath]
    } else {
      const webpPath = join(dir, "in.webp")
      const pngPath = join(dir, "in.png")
      writeFileSync(webpPath, buffer)
      await runFfmpeg(["-i", webpPath, "-frames:v", "1", pngPath])
      videoArgs = ["-loop", "1", "-i", pngPath]
    }

    const args = [...videoArgs]
    if (audioBuffer?.length) {
      const ext = /ogg/i.test(audioMime) ? "ogg" : "m4a"
      const audioPath = join(dir, `audio.${ext}`)
      writeFileSync(audioPath, audioBuffer)
      args.push("-i", audioPath, "-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "96k", "-shortest")
    }

    args.push(
      "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2:0:0:color=black",
      "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
      outMp4
    )

    await runFfmpeg(args)
    return readFileSync(outMp4)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
