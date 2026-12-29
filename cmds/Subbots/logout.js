export default {
  command: ["logout", "stopbot"],
  help: ["Logout"],
  desc: ["Desvincula y cierra la sesión del sub-bot actual."],
  run: async ({ m, sock }) => {
    if (sock.main || !sock.subId) {
      return m.reply("🍂 Este comando solo funciona en un *Sub-Bot*.")
    }

    if (!isSubOwner(m, sock) && !(await isCreator(m, sock))) {
      return m.reply("🍂 Solo el dueño de este sub-bot o el creador puede desconectarlo.")
    }

    await m.reply("🌿 Cerrando sesión del sub-bot...")
    await stopSub(sock.subId, { logout: true })
  }
}
