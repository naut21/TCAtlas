import sharp from "sharp"

const errorText = (e) => String(e?.message || "Fallo desconocido").split("\n")[0].replace(/\s+/g, " ").trim().slice(0, 160) || "Fallo desconocido"
const safeName = (name) => String(name || "video").replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, " ").trim().slice(0, 80) || "video"
const isXvideosUrl = (text) => /xvideos\.com\/video/i.test(text)
const cleanResolution = (value) => String(value || "").match(/\d+p/i)?.[0] || value || "Desconocido"

const pickDlUrl = (data) => data?.videos?.high || data?.videos?.low || data?.dl_url || data?.url || data?.download || ""

export default {
  command: ["xvideos", "xv", "xvid"],
  help: ["Xvideos"],
  desc: ["Busca y descarga un vídeo de XVideos."],
  run: async ({ m, msg, sock, text }) => {
    const { name: botName } = await Bot(sock.user.id.split(":")[0])
    const input = text?.trim()
    if (!input) {
      m.react("🍂").catch(() => {})
      return sock.sendMessage(msg.chat, {
        text: "🪴 Ingresa la URL o título de un vídeo para descargar."
      }, { quoted: msg.raw })
    }

    m.react("⏳").catch(() => {})

    try {
      let videoUrl = input
      let found = null

      if (isXvideosUrl(input)) {
        const match = input.match(/https?:\/\/[^\s]+/i)
        videoUrl = match ? match[0] : input
      } else {
        const results = await api.search.xvideos(input)
        if (!Array.isArray(results) || !results.length) throw new Error("No se encontraron resultados.")
        found = results[0]
        videoUrl = found.url
        if (!videoUrl) throw new Error("No se encontró la URL del vídeo.")
      }

      const data = await api.dl.xvideos(videoUrl)
      const dlUrl = pickDlUrl(data)
      if (!dlUrl) throw new Error("Sin URL de descarga.")

      const title = found?.title || data?.title || "video"
      const duration = found?.duration || data?.duration || "Desconocido"
      const artist = found?.artist || data?.artist || data?.uploader || "Desconocido"
      const resolution = cleanResolution(found?.resolution || data?.resolution)
      const thumbSource = found?.cover || data?.thumb || data?.thumbnail

      const info = `\`乂 XVideos Video\` 🌿

- *Title ::* ${title}
- *Duration ::* ${duration}
- *Artist ::* ${artist}
- *Quality ::* ${resolution}
- *URL ::* ${videoUrl}

> ${botName}`

      const videoRes = await fetch(dlUrl, {
        headers: { "User-Agent": "Mozilla/5.0" },
        redirect: "follow",
        signal: AbortSignal.timeout(300000)
      })
      if (!videoRes.ok) throw new Error(`Error al descargar vídeo (HTTP ${videoRes.status}).`)

      const video = Buffer.from(await videoRes.arrayBuffer())
      if (!video.length) throw new Error("Archivo vacío.")

      let jpg
      if (thumbSource) {
        try {
          const tRes = await fetch(thumbSource, {
            headers: { "User-Agent": "Mozilla/5.0" },
            signal: AbortSignal.timeout(30000)
          })
          if (tRes.ok) {
            const img = Buffer.from(await tRes.arrayBuffer())
            jpg = await sharp(img).resize(150, 150).jpeg({ quality: 70 }).toBuffer()
          }
        } catch {}
      }

      const payload = {
        document: video,
        fileName: `${safeName(title)}.mp4`,
        mimetype: "video/mp4",
        caption: info,
        fileLength: video.length,
        jpegThumbnail: jpg,
        contextInfo: {
          mentionedJid: [],
          isForwarded: true,
          forwardingScore: 999
        }
      }

      await sock.sendMessage(msg.chat, payload, { quoted: msg.raw })
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await sock.sendMessage(msg.chat, {
        text: `🍃 *Ocurrió un error al intentar descargar :* ${errorText(e)}`
      }, { quoted: msg.raw })
    }
  }
}
