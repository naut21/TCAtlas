const errorText = (e) => String(e?.message || "Fallo desconocido").split("\n")[0].replace(/\s+/g, " ").trim().slice(0, 160) || "Fallo desconocido"

export default {
  command: ["phubs", "phs", "pornhubs"],
  help: ["Pornhubs"],
  desc: ["Busca vídeos en Pornhub y muestra los resultados."],
  run: async ({ m, msg, sock, text }) => {
    const { name: botName } = await Bot(sock.user.id.split(":")[0])
    const input = text?.trim()
    if (!input) {
      m.react("🍂").catch(() => {})
      return sock.sendMessage(msg.chat, {
        text: "🍃 Ingresa un texto para realizar la búsqueda."
      }, { quoted: msg.raw })
    }

    m.react("⏳").catch(() => {})

    try {
      const res = await api.search.pornhub(input)
      const results = res?.results || []
      if (!results.length) throw new Error("No se encontraron resultados.")

      const list = results.slice(0, 10).map((item, i) => {
        const title = item.title || "Sin título"
        const url = item.url || "Sin URL"
        const duration = item.duration || "Desconocido"
        const views = item.views ?? "Desconocido"
        const author = item.author || "Desconocido"
        return `*${i + 1}.* ${title}
- *Author ::* ${author}
- *Duration ::* ${duration}
- *Views ::* ${views}
- *URL ::* ${url}`
      }).join("\n\n")

      const info = `\`乂 Pornhub Search\` 🌿

- *Query ::* ${input}
- *Results ::* ${results.slice(0, 10).length}

${list}

> ${botName}`

      await sock.sendMessage(msg.chat, { text: info }, { quoted: msg.raw })
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await sock.sendMessage(msg.chat, {
        text: `🍃 *Ocurrió un error al intentar buscar :* ${errorText(e)}`
      }, { quoted: msg.raw })
    }
  }
}
