export default {
  command: ["npm", "npmsearch"],
  help: ["Npm"],
  desc: ["Busca paquetes en NPM."],
  usage: ["<paquete>"],
  run: async ({ m, sock, text, usedPrefix = "." }) => {
    const { name: botName } = await Bot(sock.user.id.split(":")[0])
    const p = usedPrefix || "."
    const query = text.trim()
    if (!query) {
      return m.reply(`🍂 Ingresa el paquete que deseas buscar en NPM.\n\n*Uso:* \`${p}npm <paquete>\` | Alias: \`${p}npmsearch\`\n> Ej: \`${p}npm baileys-voip\``)
    }

    m.react("⏳").catch(() => {})
    try {
      const res = await api.search.npm(query)
      const list = (Array.isArray(res?.results) ? res.results : []).filter((r) => r?.name).slice(0, 10)
      if (!list.length) return m.reply("🍂 No se encontraron paquetes en NPM.")

      const body = list.map((r, i) => {
        const desc = r.description ? `\n  _${r.description.slice(0, 120)}_` : ""
        return `${i + 1}. *${r.name}* ${r.latest ? `\`v${r.latest}\`` : ""}${desc}\n> https://www.npmjs.com/package/${r.name}`
      }).join("\n\n")

      await m.reply(`\`乂 NPM Search\` 🌿\n\n${body}\n\n> ${botName}`)
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await m.reply(`🍂 Error al buscar en NPM: ${e?.message || e}`)
    }
  }
}
