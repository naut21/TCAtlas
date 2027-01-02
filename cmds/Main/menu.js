import { prepareWAMessageMedia, generateWAMessageFromContent } from "baileys"
import os from "os"
import { config } from "../../config.js"

const categoryIcons = {
  main: "🍃",
  creator: "🪴",
  descargas: "🌱",
  busquedas: "🌾",
  grupos: "🌳",
  herramientas: "🌱",
  reacciones: "🍁",
  subbots: "🪵",
  stickers: "🍃",
  general: "🌿"
}

const iconFor = (cat) => categoryIcons[cat.toLowerCase()] || "🌿"
const readMore = String.fromCharCode(8206).repeat(4001)
const toSmallCaps = (str = "") => {
  const map = {
    a: "ᴀ", b: "ʙ", c: "ᴄ", d: "ᴅ", e: "ᴇ", f: "ꜰ", g: "ɢ", h: "ʜ", i: "ɪ",
    j: "ᴊ", k: "ᴋ", l: "ʟ", m: "ᴍ", n: "ɴ", o: "ᴏ", p: "ᴘ", q: "ǫ", r: "ʀ",
    s: "ꜱ", t: "ᴛ", u: "ᴜ", v: "ᴠ", w: "ᴡ", x: "x", y: "ʏ", z: "ᴢ"
  }
  return String(str).split("").map((ch) => map[ch.toLowerCase()] || ch).join("")
}

const wrap = (text, width) =>
  String(text).split(/\s+/).reduce((lines, word) => {
    const last = lines[lines.length - 1]
    if (last && `${last} ${word}`.length <= width) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
    return lines
  }, [])

export default {
  command: ["menu", "help", "allmenu"],
  help: ["Menu"],
  desc: ["Muestra todos los comandos disponibles."],
  run: async ({ m, msg, sock, usedPrefix = "." }) => {
    m.react("🪴").catch(() => {})
    const { name: botName, image: botImage } = await Bot(sock.user.id.split(":")[0])

    const sender = String(msg.sender || m.sender || "")
    const userTag = sender.split("@")[0].split(":")[0]
    const categories = Object.keys(cmdsByCategory).sort((a, b) => {
      if (a.toLowerCase() === "main") return -1
      if (b.toLowerCase() === "main") return 1
      return a.localeCompare(b)
    })

    const total = categories.reduce(
      (sum, cat) => sum + cmdsByCategory[cat].reduce((n, c) => n + (c.help?.length || 0), 0),
      0
    )

    const renderSection = (cat) => {
      const icon = iconFor(cat)
      const title = cat.toUpperCase().split("").join(" ")
      const entries = cmdsByCategory[cat]
        .filter((c) => c.help?.length)
        .flatMap((c) =>
          c.help.map((name, i) => ({
            label: `› ${name}`,
            usageText: c.usage?.[i] || c.usage?.[0] || "",
            descText: c.desc?.[i] ?? c.desc?.[0] ?? ""
          }))
        )

      const maxLen = entries.reduce((max, e) => Math.max(max, e.label.length), 0)

      const items = entries
        .map((e) => {
          const usage = e.usageText
            ? wrap(e.usageText, 22).map((l) => `\n│    ${l}`).join("")
            : ""
          const desc = e.descText
            ? wrap(e.descText, 30).map((l) => `\n│  ${toSmallCaps(l)}`).join("")
            : ""
          return `│  \`${e.label.padEnd(maxLen, " ")} :\`${usage}${desc}`
        })
        .join("\n")

      return `┌  ${icon}  *${title}*\n│\n${items}\n│\n└─────────────────────`
    }

    const body = categories.map(renderSection).join("\n\n")

    const uptime = clockString(process.uptime() * 1000)
    const ramUsage = (process.memoryUsage().rss / 1024 / 1024).toFixed(1) + " MB"
    const platform = `${os.platform()} (${os.arch()})`

    const statusRows = [
      ["Uptime", uptime],
      ["Commands", total],
      ["DB", "SQLite"],
      ["Prefix", `[ ${usedPrefix} ]`],
      ["RAM Process", ramUsage],
      ["Plataforma", platform],
      ["Node", process.version],
      ["Github", "https://github.com/naut21/TCAtlas"]
    ]
    const maxStatusLabel = statusRows.reduce((max, [k]) => Math.max(max, k.length), 0)
    const status = `     乂  *S T A T U S*  🍂

${statusRows.map(([k, v]) => `\`▸ ${k.padEnd(maxStatusLabel, " ")} ::\` ${v}`).join("\n")}`

    const menu = `*ᯓ 🍁 𖥻 ׁHola @${userTag}, soy ${botName} un bot de WhatsApp en desarrollo. ${getGreeting()} !*\n`

    const { imageMessage } = await prepareWAMessageMedia(
      { image: { url: botImage } },
      { upload: sock.waUploadToServer }
    )

    const content = {
      interactiveMessage: {
        header: {
          title: " ",
          hasMediaAttachment: true,
          imageMessage
        },
        body: {
          text: menu
        },
        footer: {
          text: `${status}\n──────────────────────\n${readMore}\n${body}`
        },
        contextInfo: {
          mentionedJid: [sender]
        },
        nativeFlowMessage: {
          buttons: [
            { name: "" },
            {
              name: "single_select",
              buttonParamsJson: JSON.stringify({
                title: "\u0000",
                sections: [
                  {
                    title: botName,
                    highlight_label: "🪴",
                    rows: [{ title: "Ser Subbot", id: ".code" }]
                  }
                ]
              })
            },
            {
              name: "quick_reply",
              buttonParamsJson: JSON.stringify({
                display_text: "\u0000",
                id: ".status",
                icon: "REVIEW"
              })
            },
            {
              name: "cta_url",
              buttonParamsJson: JSON.stringify({
                display_text: "\u0000",
                url: config.api,
                merchant_url: config.api,
                webview_interaction: true,
                icon: "PROMOTION"
              })
            }
          ],
          messageParamsJson: JSON.stringify({
            limited_time_offer: {
              text: botName,
              url: config.api
            }
          })
        }
      }
    }

    const waMsg = generateWAMessageFromContent(m.chat, content, {
      userJid: sock.user.id,
      quoted: m
    })

    await sock.relayMessage(m.chat, waMsg.message, {
      messageId: waMsg.key.id,
      additionalNodes: [
        {
          tag: "biz",
          attrs: {},
          content: [
            {
              tag: "interactive",
              attrs: { type: "native_flow", v: "1" },
              content: [{ tag: "native_flow", attrs: { v: "9", name: "mixed" } }]
            }
          ]
        }
      ]
    })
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
