export default {
  command: ["pinterest", "pin", "pinvid"],
  help: ["Pinterest", "Pinvid"],
  desc: ["Busca imágenes en Pinterest.", "Busca videos en Pinterest."],
  usage: ["<búsqueda> [cantidad]", "<búsqueda> [cantidad]"],
  run: async ({ m, sock, command, text }) => {
    const raw = text.trim()
    if (!raw) return m.reply("🍂 Ingresa lo que deseas buscar en Pinterest.")

    const isVideo = command === "pinvid"
    const countMatch = raw.match(/\s+(\d+)$/)
    const count = countMatch ? Math.min(Math.max(Number(countMatch[1]), 1), 5) : 1
    const query = countMatch ? raw.slice(0, -countMatch[0].length).trim() : raw
    if (!query) return m.reply("🍂 Ingresa lo que deseas buscar en Pinterest.")

    m.react("⏳").catch(() => {})
    try {
      const type = isVideo ? "video" : "image"
      const res = await api.search.pinterest(query, type)
      const files = (Array.isArray(res?.files) ? res.files : []).filter(Boolean).slice(0, count)
      if (!files.length) return m.reply("🍂 No se encontraron resultados en Pinterest.")

      for (let i = 0; i < files.length; i++) {
        const caption = i === 0 ? `🌿 *Pinterest:* ${res?.query || query}` : undefined
        await sock.sendMessage(m.chat, isVideo ? { video: { url: files[i] }, caption } : { image: { url: files[i] }, caption }, { quoted: m.raw })
      }
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await m.reply(`🍂 Error al buscar en Pinterest: ${e?.message || e}`)
    }
  }
}
