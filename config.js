export const config = {
  bot_name: "▸ 𝚃𝙲 // 𝙰𝚃𝙻𝙰𝚂",
  bot_image: "https://files.sylphyy.xyz/d/image?key=37ba6fdc8bb12b01",
  api: "https://sylphyy.xyz/dashboard",
  group: "https://chat.whatsapp.com/HEzprLJ2v5NI0imkAsg1kc",
  api_key: "Atlass",
  creator: ["5212431268546", "50498273976"],
  max_subbots: 30,
  messages: {
    creator: "Este comando solo puede ser utilizado por el creador.",
    welcome: "Hola @user bienvenido a @group: @desc",
    bye: "Adiós @user, salió de @group"
  }
}
global.cf = config
globalThis.botName = config.bot_name
globalThis.botImage = config.bot_image
globalThis.apiKey = config.api_key
