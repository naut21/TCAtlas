if (!globalThis.hasSub) await import("../../lib/subbot.js")

export default {
  command: ["bot", "boton", "botoff"],
  help: ["Bot"],
  desc: ["Apaga o enciende este sub-bot en el grupo o chat actual."],
  usage: "on | off",
  allowMuted: true,
  run: async ({ m, sock, command, args, usedPrefix = "." }) => {
    const { name: botName } = await Bot(sock.user.id.split(":")[0])
    if (sock.main || !sock.subId) {
      if (!m.isGroup) return m.reply("🍂 Este comando solo funciona en un *Sub-Bot*.")
      return
    }

    if (!isSubOwner(m, sock) && !(await isCreator(m, sock))) return

    const me = botJid(sock)
    const isOff = muted.has(me, m.chat)
    const mode = command === "boton" ? "on" : command === "botoff" ? "off" : (args[0] || "").toLowerCase()
    const p = usedPrefix || "."
    if (mode !== "on" && mode !== "off") {
      return m.reply(
        `\`乂 Estado del Sub-Bot\` 🪴\n\n` +
        `- *Chat ::* ${isOff ? "Apagado" : "Encendido"}\n` +
        `- *Encender ::* \`${p}bot on\`\n` +
        `- *Apagar ::* \`${p}bot off\`\n\n` +
        `> ${botName}`
      )
    }

    const off = muted.set(me, m.chat, mode === "off")
    m.react("✅").catch(() => {})
    await m.reply(`🌿 Sub-bot *${off ? "apagado" : "activado"}* en este ${m.isGroup ? "grupo" : "chat"}.`)
  }
}
