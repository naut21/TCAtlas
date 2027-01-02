import sharp from "sharp"

const errorText = (e) => String(e?.message || "Fallo desconocido").split("\n")[0].replace(/\s+/g, " ").trim().slice(0, 160) || "Fallo desconocido"
const safeName = (name) => String(name || "app").replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, " ").trim().slice(0, 80) || "app"
const isPlayStoreUrl = (text) => /play\.google\.com\/store\/apps\/details\?id=/i.test(text)

export default {
  command: ["app"],
  help: ["app"],
  desc: ["Descarga una aplicación de Play Store."],
  run: async ({ m, msg, sock, text }) => {
    const { name: botName } = await Bot(sock.user.id.split(":")[0])
    const input = text?.trim()
    if (!input) {
      m.react("🍂").catch(() => {})
      return sock.sendMessage(msg.chat, {
        text: "🪴 Ingresa la URL de una app de Play Store para descargar."
      }, { quoted: msg.raw })
    }

    if (!isPlayStoreUrl(input)) {
      m.react("🍂").catch(() => {})
      return sock.sendMessage(msg.chat, {
        text: "🍃 Ingresa una URL válida de Play Store."
      }, { quoted: msg.raw })
    }

    m.react("⏳").catch(() => {})

    try {
      const match = input.match(/https?:\/\/[^\s]+/i)
      const url = match ? match[0] : input

      const res = await api.dl.app(url)
      const app = res?.app || res?.result || res?.data
      if (!app?.dl_url) throw new Error("Sin URL de descarga.")

      const name = app.name || "app"
      const info = `\`乂 Play Store App\` 🌿

- *Name ::* ${name}
- *Package ::* ${app.packageName || "Desconocido"}
- *Version ::* ${app.version || "Desconocido"}
- *Size ::* ${app.size || "Desconocido"}
- *Developer ::* ${app.developer || "Desconocido"}
- *Downloads ::* ${app.downloads || "Desconocido"}
- *Updated ::* ${app.updated || "Desconocido"}
- *URL ::* ${app.url || url}

> ${botName}`

      const fileRes = await fetch(app.dl_url, {
        headers: { "User-Agent": "Mozilla/5.0" },
        redirect: "follow",
        signal: AbortSignal.timeout(300000)
      })
      if (!fileRes.ok) throw new Error(`Error al descargar app (HTTP ${fileRes.status}).`)

      const file = Buffer.from(await fileRes.arrayBuffer())
      if (!file.length) throw new Error("Archivo vacío.")

      let jpg
      if (app.icon) {
        try {
          const tRes = await fetch(app.icon, {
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
        document: file,
        fileName: `${safeName(name)}.apk`,
        mimetype: "application/vnd.android.package-archive",
        caption: info,
        fileLength: file.length,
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
