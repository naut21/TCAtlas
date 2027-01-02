export default {
  command: ["playstore", "ps"],
  help: ["Playstore"],
  desc: ["Busca aplicaciones en Google Play Store."],
  usage: ["<app>"],
  run: async ({ m, sock, text, usedPrefix = "." }) => {
    const { name: botName } = await Bot(sock.user.id.split(":")[0])
    const p = usedPrefix || "."
    const query = text.trim()
    if (!query) {
      return m.reply(`🍂 Ingresa la app que deseas buscar en Play Store.\n\n*Uso:* \`${p}playstore <app>\` | Alias: \`${p}ps\`\n> Ej: \`${p}ps DeepSeek\``)
    }

    m.react("⏳").catch(() => {})
    try {
      const results = await api.search.playstore(query)
      const list = (Array.isArray(results) ? results : []).filter((r) => r?.link).slice(0, 10)
      if (!list.length) return m.reply("🍂 No se encontraron apps en Play Store.")

      const body = list.map((r, i) => {
        const meta = [r.developer, r.rating ? `⭐ ${r.rating}` : ""].filter(Boolean).join(" • ")
        return `${i + 1}. *${r.name || "Sin nombre"}*${meta ? ` (${meta})` : ""}\n> ${r.link}`
      }).join("\n\n")

      const caption = `\`乂 Play Store\` 🌿\n\n${body}\n\n> ${botName}`
      const icon = list[0]?.icon
      if (icon) await sock.sendMessage(m.chat, { image: { url: icon }, caption }, { quoted: m.raw })
      else await m.reply(caption)
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await m.reply(`🍂 Error al buscar en Play Store: ${e?.message || e}`)
    }
  }
}
