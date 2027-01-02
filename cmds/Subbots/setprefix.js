if (!globalThis.hasSub) await import("../../lib/subbot.js")

export default {
  command: ["setprefix"],
  help: ["Setprefix"],
  desc: ["Cambia el prefijo de este sub-bot."],
  usage: ["<prefijo | reset>"],
  run: async ({ m, sock, args, usedPrefix = "." }) => {
    if (sock.main || !sock.subId) {
      if (!m.isGroup) return m.reply("🍂 Este comando solo funciona en un *Sub-Bot*.")
      return
    }

    if (!isSubOwner(m, sock) && !(await isCreator(m, sock))) return

    const me = botJid(sock)
    const p = usedPrefix || "."
    const info = await Bot(me)
    const current = Array.isArray(info.prefix) ? info.prefix : []
    const defaults = [cf.prefix ?? [".", "#", "/"]].flat().filter(Boolean)
    const next = (args[0] || "").trim()

    if (!next) {
      return m.reply(`🍂 Indica el nuevo prefijo para este sub-bot.\n\n*Actual:* \`${current.join(" ") || defaults.join(" ")}\`\n*Uso:* \`${p}setprefix <prefijo | reset>\`\n> Ej: \`${p}setprefix !\``)
    }

    if (["reset", "default", "off"].includes(next.toLowerCase())) {
      await Bot(me, "prefix", defaults)
      m.react("✅").catch(() => {})
      return m.reply(`🌿 Prefijo restablecido a \`${defaults.join(" ")}\`.`)
    }

    if (next.length > 5 || /\s/.test(next)) {
      return m.reply("🍂 El prefijo debe tener entre 1 y 5 caracteres sin espacios.")
    }

    await Bot(me, "prefix", [next])
    m.react("✅").catch(() => {})
    await m.reply(`🌿 Prefijo actualizado a \`${next}\`.`)
  }
}
