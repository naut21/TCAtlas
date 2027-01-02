export default {
  command: ["fdroid", "fdroidsearch", "fds"],
  help: ["Fdroid"],
  desc: ["Busca aplicaciones en F-Droid."],
  usage: "<app>",
  run: async ({ m, sock, text, usedPrefix = "." }) => {
    const { name: botName } = await Bot(sock.user.id.split(":")[0])
    const p = usedPrefix || "."
    const query = text.trim()
    if (!query) {
      return m.reply(`🍂 Ingresa el nombre de una aplicación para buscar en F-Droid.\n\n*Uso:* \`${p}fdroid <app>\` | Alias: \`${p}fds\`\n> Ej: \`${p}fdroid termux\``)
    }

    m.react("⏳").catch(() => {})
    try {
      const results = await api.search.fdroid(query)
      const list = (Array.isArray(results) ? results : []).filter((r) => r?.url).slice(0, 15)
      if (!list.length) return m.reply("🍂 No se encontraron aplicaciones en F-Droid.")

      const body = list.map((r, i) => {
        const pkg = r.url.split("/packages/")[1] || r.url
        return `${i + 1}. *${pkg}*\n> ${r.url}`
      }).join("\n\n")

      await m.reply(`\`乂 F-Droid Search\` 🌿\n\n${body}\n\n> ${botName}`)
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await m.reply(`🍂 Error al buscar en F-Droid: ${e?.message || e}`)
    }
  }
}
