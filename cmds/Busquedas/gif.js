function pickUnique(lists, limit) {
  const seen = new Set()
  const pool = []
  for (const list of lists) {
    for (const item of list) {
      const url = item?.download?.url
      const key = item?.id || url
      if (!url || seen.has(key) || seen.has(url)) continue
      seen.add(key)
      seen.add(url)
      pool.push({ url, title: item.title || "" })
    }
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, limit)
}

export default {
  command: ["gif"],
  help: ["Gif"],
  desc: ["Busca GIFs variados en Giphy y Tenor."],
  usage: ["<búsqueda> [1-12]"],
  run: async ({ m, sock, text, usedPrefix = "." }) => {
    const p = usedPrefix || "."
    const usage = `🍂 Ingresa lo que deseas buscar en GIF.\n\n*Uso:* \`${p}gif <búsqueda> [1-12]\`\n> Ej: \`${p}gif cat\``
    let raw = text.trim()
    if (!raw) return m.reply(usage)

    const countMatch = raw.match(/\s+(\d+)$/)
    const count = countMatch ? Math.min(Math.max(Number(countMatch[1]), 1), 12) : 12
    const query = countMatch ? raw.slice(0, -countMatch[0].length).trim() : raw
    if (!query) return m.reply(usage)

    m.react("⏳").catch(() => {})
    try {
      const results = await Promise.allSettled([api.search.giphy(query), api.search.tenor(query)])
      const lists = results
        .filter((r) => r.status === "fulfilled" && Array.isArray(r.value?.gifs))
        .map((r) => r.value.gifs)
      const list = pickUnique(lists, count)
      if (!list.length) return m.reply("🍂 No se encontraron GIFs.")

      const title = `🌿 *GIF:* ${query}`
      if (list.length === 1) {
        await sock.sendMessage(m.chat, { video: { url: list[0].url }, gifPlayback: true, caption: title }, { quoted: m.raw })
      } else {
        const album = await sock.sendMessage(m.chat, {
          album: { expectedImageCount: 0, expectedVideoCount: list.length }
        }, { quoted: m.raw })

        for (let i = 0; i < list.length; i++) {
          const caption = i === 0 ? title : undefined
          await sock.sendMessage(m.chat, { video: { url: list[i].url }, gifPlayback: true, caption, albumParentKey: album.key })
        }
      }
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await m.reply(`🍂 Error al buscar GIFs: ${e?.message || e}`)
    }
  }
}
