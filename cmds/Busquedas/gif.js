import { randomBytes } from "crypto"
import { generateWAMessageFromContent, prepareWAMessageMedia } from "baileys"

export default {
  command: ["gif"],
  help: ["Gif"],
  desc: ["Busca GIFs variados en Giphy y Tenor."],
  usage: ["<búsqueda>"],
  run: async ({ m, sock, text, usedPrefix = "." }) => {
    const { name: botName } = await Bot(sock.user.id.split(":")[0])
    const p = usedPrefix || "."
    const raw = text.trim()
    if (!raw) {
      return m.reply(`🍂 Ingresa lo que deseas buscar en GIF.\n\n*Uso:* \`${p}gif <búsqueda>\`\n> Ej: \`${p}gif cat\``)
    }

    const nextMatch = raw.match(/^--next\s+([a-f0-9]+)$/i)
    let token, session

    m.react("⏳").catch(() => {})
    try {
      if (nextMatch) {
        token = nextMatch[1]
        session = nextSession(token)
        if (!session) {
          m.react("🍂").catch(() => {})
          return m.reply(`🍂 Esta búsqueda expiró. Usa \`${p}gif <búsqueda>\` de nuevo.`)
        }
      } else {
        const results = await Promise.allSettled([api.search.giphy(raw), api.search.tenor(raw)])
        const lists = results
          .filter((r) => r.status === "fulfilled" && Array.isArray(r.value?.gifs))
          .map((r) => r.value.gifs)
        const list = pickUnique(lists)
        if (!list.length) {
          m.react("🍂").catch(() => {})
          return m.reply("🍂 No se encontraron GIFs.")
        }
        token = saveSession(raw, list)
        session = sessions.get(token)
      }

      const item = session.list[session.idx]
      const { videoMessage } = await prepareWAMessageMedia(
        { video: { url: item.url }, gifPlayback: true },
        { upload: sock.waUploadToServer }
      )

      const buttons = session.list.length > 1
        ? [{
            name: "quick_reply",
            buttonParamsJson: JSON.stringify({
              display_text: "Siguiente",
              id: `${p}gif --next ${token}`,
              icon: "REVIEW"
            })
          }]
        : []

      const waMsg = generateWAMessageFromContent(m.chat, {
        interactiveMessage: {
          header: { title: "", hasMediaAttachment: true, videoMessage },
          body: { text: `🌿 *GIF:* ${session.query} (${session.idx + 1}/${session.list.length})` },
          footer: { text: botName },
          nativeFlowMessage: { buttons }
        }
      }, { userJid: sock.user.id, quoted: m.raw })

      await sock.relayMessage(m.chat, waMsg.message, {
        messageId: waMsg.key.id,
        additionalNodes: [{
          tag: "biz",
          attrs: {},
          content: [{
            tag: "interactive",
            attrs: { type: "native_flow", v: "1" },
            content: [{ tag: "native_flow", attrs: { v: "9", name: "mixed" } }]
          }]
        }]
      })
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await m.reply(`🍂 Error al buscar GIFs: ${e?.message || e}`)
    }
  }
}

const TTL = 15 * 60 * 1000
const sessions = new Map()

function pickUnique(lists) {
  const seen = new Set()
  const pool = []
  for (const list of lists) {
    for (const item of list) {
      const url = item?.download?.url
      const key = item?.id || url
      if (!url || seen.has(key) || seen.has(url)) continue
      seen.add(key)
      seen.add(url)
      pool.push({ url, title: item.title || "" })
    }
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool
}

function saveSession(query, list) {
  const token = randomBytes(4).toString("hex")
  sessions.set(token, { query, list, idx: 0, exp: Date.now() + TTL })
  if (sessions.size > 100) sessions.delete(sessions.keys().next().value)
  return token
}

function nextSession(token) {
  const s = sessions.get(token)
  if (!s || s.exp < Date.now()) {
    sessions.delete(token)
    return null
  }
  s.idx = (s.idx + 1) % s.list.length
  s.exp = Date.now() + TTL
  return s
}
