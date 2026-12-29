if (!globalThis.hasSub) await import("../../lib/subbot.js")

export default {
  command: ["logout", "stopbot"],
  help: ["Logout"],
  desc: ["Desvincula y cierra la sesión del sub-bot actual."],
  run: async ({ m, sock }) => {
    if (sock.main || !sock.subId) {
      if (!m.isGroup) return m.reply("🍂 Este comando solo funciona en un *Sub-Bot*.")
      return
    }

    if (!isSubOwner(m, sock) && !(await isCreator(m, sock))) {
      if (!m.isGroup) return m.reply("🍂 Solo el dueño de este sub-bot o el creador puede desconectarlo.")
      return
    }

    await m.reply("🌿 Cerrando sesión del sub-bot...")
    await stopSub(sock.subId, { logout: true })
  }
}
