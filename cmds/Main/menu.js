import { prepareWAMessageMedia } from "baileys"
import { config } from "../../config.js"

const categoryIcons = {
  main: "🍂",
  creator: "🍃",
  descargas: "🌾",
  grupos: "🌳",
  subbots: "🪵",
  stickers: "🌳",
  general: "🌱"
}

const iconFor = (cat) => categoryIcons[cat.toLowerCase()] || "🌿"

const btn = (name, params) => ({
  name,
  buttonParamsJson: JSON.stringify(params)
})

export default {
  command: ["menu", "help", "allmenu"],
  help: ["Menu"],
  desc: ["Muestra todos los comandos disponibles."],
  run: async ({ m, msg, sock, usedPrefix = "." }) => {
    m.react("🪴").catch(() => {})

    const sender = String(msg.sender || "")
    const userTag = sender.split("@")[0].split(":")[0]
    const creators = [config.creator]
      .flat()
      .map((c) => String(c).split("@")[0].split(":")[0].replace(/\D/g, ""))
      .filter(Boolean)
    const creatorJids = creators.map((n) => `${n}@s.whatsapp.net`)
    const creatorList = creators.map((n) => `> @${n}`).join("\n")

    const categories = Object.keys(cmdsByCategory).sort((a, b) => {
      if (a.toLowerCase() === "main") return -1
      if (b.toLowerCase() === "main") return 1
      return a.localeCompare(b)
    })

    const total = categories.reduce((sum, cat) => sum + cmdsByCategory[cat].reduce((n, c) => n + (c.help?.length || 0), 0), 0)

    const renderSection = (cat) => {
      const icon = cat.toLowerCase() === "main" ? "🍁" : iconFor(cat)
      const items = cmdsByCategory[cat]
        .filter((c) => c.help?.length)
        .flatMap((c) => c.help.map((name, i) => {
          const usageText = c.usage?.[i] || c.usage?.[0] || ""
          const usage = usageText ? ` ${usageText}` : ""
          const descText = c.desc?.[i] ?? c.desc?.[0] ?? ""
          const desc = descText ? `\n> ${descText}` : ""
          return `-  *${name}*${usage}${desc}\n`
        }))
        .join("\n")
      return `      乂 ${icon} \`${cat} cmds\` ${icon}\n\n${items}`
    }

    const body = categories.map(renderSection).join("\n\n")

    const menu = `🪴 Hola @${userTag} soy ${config.bot_name}, ${getGreeting()} !
    
- *Uptime* :: ${clockString(process.uptime() * 1000)}
- *Comands* :: ${total}
- *Creators* ::
${creatorList}

*乂 ᴄᴏᴍᴀɴᴅᴏs ᴅɪsᴘᴏɴɪʙʟᴇs 乂*

${body}`

    const { imageMessage } = await prepareWAMessageMedia(
      { image: { url: config.bot_image } },
      { upload: sock.waUploadToServer }
    )

    await sock.relayMessage(
      msg.chat,
      {
        interactiveMessage: {
          header: {
            title: "",
            imageMessage,
            hasMediaAttachment: true
          },
          body: { text: menu },
          footer: { text: config.bot_name },
          nativeFlowMessage: {
            buttons: [
              btn("quick_reply", {
                display_text: "Estado del Bot",
                id: `${usedPrefix}status`,
                icon: "REVIEW"
              }),
              btn("cta_url", {
                display_text: "Grupo Oficial",
                url: config.group,
                merchant_url: config.group,
                icon: "PROMOTION"
              }),
              btn("cta_url", {
                display_text: "Sylphy API",
                url: config.api,
                merchant_url: config.api,
                webview_interaction: true,
                icon: "DOCUMENT"
              })
            ],
            messageParamsJson: JSON.stringify({
              bottom_sheet: {
                in_thread_buttons_limit: 0,
                divider_indices: [1, 2],
                list_title: config.bot_name,
                button_title: "Click Here"
              }
            }),
            messageVersion: 1
          },
          contextInfo: {
            mentionedJid: [sender, ...creatorJids],
            stanzaId: msg.raw.key.id,
            participant: sender,
            quotedMessage: msg.raw.message
          }
        }
      },
      {
        additionalNodes: [{
          tag: "biz",
          attrs: {},
          content: [{
            tag: "interactive",
            attrs: { type: "native_flow", v: "1" },
            content: [{
              tag: "native_flow",
              attrs: { v: "9", name: "mixed" }
            }]
          }]
        }]
      }
    )
  }
}

function getGreeting() {
  const h = new Date().getHours()
  if (h >= 5 && h < 12) return "Buenos días"
  if (h >= 12 && h < 19) return "Buenas tardes"
  return "Buenas noches"
}

function clockString(ms) {
  const h = Math.floor(ms / 3600000)
  const m = Math.floor(ms / 60000) % 60
  const s = Math.floor(ms / 1000) % 60
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":")
}
