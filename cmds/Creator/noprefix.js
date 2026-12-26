import { isNoPrefix, setNoPrefix } from "../../lib/handler.js"

export default {
  command: ["noprefix"],
  help: ["Noprefix"],
  desc: ["Activa o desactiva los comandos sin prefijo."],
  usage: "on | off",
  creator: true,
  run: async ({ m, msg, sock, args, usedPrefix = "." }) => {
    const mode = (args[0] || "").toLowerCase()
    const p = usedPrefix || "."

    if (mode !== "on" && mode !== "off") {
      m.react("🍂").catch(() => {})
      return sock.sendMessage(
        msg.chat,
        {
          text: `\`乂 No Prefix\` 🪴

- *Estado actual ::* ${isNoPrefix() ? "Activado" : "Desactivado"}
- *Activar ::* \`${p}noprefix on\`
- *Desactivar ::* \`${p}noprefix off\`

> ${cf.bot_name}`
        },
        { quoted: msg.raw }
      )
    }

    const enabled = setNoPrefix(mode === "on")
    m.react("✅").catch(() => {})
    await sock.sendMessage(
      msg.chat,
      {
        text: `\`乂 No Prefix\` 🌿

- *Estado ::* ${enabled ? "Activado" : "Desactivado"}
- *Por ::* @${msg.sender.split("@")[0]}

> ${cf.bot_name}`,
        mentions: [msg.sender]
      },
      { quoted: msg.raw }
    )
  }
}
