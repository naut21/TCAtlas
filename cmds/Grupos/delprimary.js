if (!globalThis.hasSub) await import("../../lib/subbot.js")

export default {
  command: ["delprimary"],
  help: ["Delprimary"],
  desc: ["Quita el bot primario del grupo."],
  group: true,
  admin: true,
  run: async ({ m }) => {
    if (globalThis.claim && !claim(m.id)) return

    const info = await Chat(m.chat)
    if (!info.system?.primaryBot) {
      return m.reply("🍂 Este grupo no tiene un bot primario establecido.")
    }
    await Chat(m.chat, "system.primaryBot", "")
    m.react("✅").catch(() => {})
    await m.reply("🌿 Bot primario eliminado. Ahora todos los bots pueden responder en este grupo.")
  }
}
