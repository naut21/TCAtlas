export default {
  command: ["spsearch", "spotifysearch", "sps"],
  help: ["Spsearch"],
  desc: ["Busca canciones en Spotify."],
  usage: "<búsqueda>",
  run: async ({ m, sock, text, usedPrefix = "." }) => {
    const p = usedPrefix || "."
    const query = text.trim()
    if (!query) {
      return m.reply(
        `\`乂 Spotify Search\` 🍂\n\n` +
        `- *Uso ::* \`${p}spsearch <canción o artista>\`\n` +
        `- *Alias ::* \`${p}sps\`, \`${p}spotifysearch\`\n` +
        `- *Ejemplo ::* \`${p}spsearch bad bunny\`\n\n` +
        `> ${cf.bot_name}`
      )
    }

    m.react("⏳").catch(() => {})
    try {
      const results = await api.search.spotify(query)
      const list = (Array.isArray(results) ? results : []).filter((r) => r?.url).slice(0, 10)
      if (!list.length) return m.reply("🍂 No se encontraron resultados en Spotify.")

      const body = list.map((r, i) => `${i + 1}. *${r.title || "Sin título"}* — ${r.Artist || r.artist || "Desconocido"}\n> ${r.url}`).join("\n\n")
      const caption = `\`乂 Spotify Search\` 🌿\n\n${body}\n\n> ${cf.bot_name}`
      const image = list[0]?.Image || list[0]?.image

      if (image) await sock.sendMessage(m.chat, { image: { url: image }, caption }, { quoted: m.raw })
      else await m.reply(caption)
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await m.reply(`🍂 Error al buscar en Spotify: ${e?.message || e}`)
    }
  }
}
