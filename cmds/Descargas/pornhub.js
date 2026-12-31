import sharp from "sharp"

const errorText = (e) => String(e?.message || "Fallo desconocido").split("\n")[0].replace(/\s+/g, " ").trim().slice(0, 160) || "Fallo desconocido"
const safeName = (name) => String(name || "video").replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, " ").trim().slice(0, 80) || "video"
const isPornhubUrl = (text) => /pornhub\.com\/view_video\.php\?viewkey=/i.test(text)

export default {
  command: ["phub", "pornhub", "ph"],
  help: ["pornhub"],
  desc: ["Busca y descarga un vídeo de Pornhub."],
  run: async ({ m, msg, sock, text }) => {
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

      if (isPornhubUrl(input)) {
        const match = input.match(/https?:\/\/[^\s]+/i)
        videoUrl = match ? match[0] : input
      } else {
        const res = await api.search.pornhub(input)
        const results = res?.results || []
        if (!results.length) throw new Error("No se encontraron resultados.")
        found = results[0]
        videoUrl = found.url
        if (!videoUrl) throw new Error("No se encontró la URL del vídeo.")
      }

      const data = await api.dl.pornhub(videoUrl)
      const format480 = data?.formats?.find((f) => f.quality === "480p" || f.height === 480 || f.format_id === "mp4-480")
      const dlUrl = format480?.url
      if (!dlUrl) throw new Error("No se encontró la calidad 480p.")

      const title = data?.title || found?.title || "video"
      const duration = data?.duration || found?.duration || "Desconocido"
      const views = found?.views ?? "Desconocido"
      const author = data?.uploader || found?.author || "Desconocido"
      const pageUrl = data?.source || videoUrl
      const thumbSource = data?.thumbnail || found?.thumbnail

      const info = `\`乂 Pornhub Video\` 🌿

- *Title ::* ${title}
- *Duration ::* ${duration}
- *Views ::* ${views}
- *Author ::* ${author}
- *Quality ::* 480p
- *URL ::* ${pageUrl}

> ${cf.bot_name}`

      const videoRes = await fetch(dlUrl, {
        headers: { "User-Agent": "Mozilla/5.0" },
        redirect: "follow",
        signal: AbortSignal.timeout(300000)
      })
      if (!videoRes.ok) throw new Error(`Error al descargar vídeo (HTTP ${videoRes.status}).`)

      const video = Buffer.from(await videoRes.arrayBuffer())
      if (!video.length) throw new Error("Archivo vacío.")

      let jpegThumbnail
      if (thumbSource) {
        try {
          const tRes = await fetch(thumbSource, {
            headers: { "User-Agent": "Mozilla/5.0" },
            signal: AbortSignal.timeout(30000)
          })
          if (tRes.ok) {
            const img = Buffer.from(await tRes.arrayBuffer())
            jpegThumbnail = await sharp(img).resize(150, 150).jpeg({ quality: 70 }).toBuffer()
          }
        } catch {}
      }

      const payload = {
        document: video,
        fileName: `${safeName(title)}.mp4`,
        mimetype: "video/mp4",
        caption: info,
        fileLength: video.length,
        contextInfo: {
          mentionedJid: [],
          isForwarded: true,
          forwardingScore: 999
        }
      }

      if (jpegThumbnail) payload.jpegThumbnail = jpegThumbnail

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
