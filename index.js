import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import path from 'path'
import { fileURLToPath } from 'url'
import { GoogleGenAI } from '@google/genai'

/* ==========================================
   Setup __dirname (ESM)
========================================== */
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

/* ==========================================
   App Init
========================================== */
const app = express()

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
})

const GEMINI_MODEL = "gemini-2.5-flash"

/* ==========================================
   Middleware
========================================== */
app.use(cors())
app.use(express.json())
app.use(express.static(path.join(__dirname, 'public')))

/* ==========================================
   Simple In-Memory Session Store
   (Production → gunakan Redis / DB)
========================================== */
const sessionMemory = new Map()

/* ==========================================
   Helper: Build System Prompt
========================================== */
function buildSystemPrompt(style, domain) {
  let styleInstruction = ""
  let domainInstruction = ""

  // 🎨 Gaya Bahasa
  if (style === "formal") {
    styleInstruction = "Gunakan bahasa formal, profesional, dan akademik."
  } else if (style === "santai") {
    styleInstruction = "Gunakan bahasa santai, ringan, dan mudah dipahami."
  } else {
    styleInstruction = "Gunakan bahasa yang jelas dan mudah dimengerti."
  }

  // 📚 Domain Knowledge
  if (domain) {
    domainInstruction = `Fokus pada domain pengetahuan: ${domain}. Berikan penjelasan edukatif dan terstruktur.`
  } else {
    domainInstruction = "Berikan jawaban edukatif dan informatif."
  }

  return `
Kamu adalah Education Bot berbasis AI.
Tugasmu adalah membantu pengguna memahami materi dengan jelas dan akurat.
${styleInstruction}
${domainInstruction}
Jawab hanya menggunakan bahasa Indonesia.
`
}

/* ==========================================
   API Route
========================================== */
app.post("/api/chat", async (req, res) => {
  try {
    const {
      conversation,
      style = "formal",
      domain = "umum",
      sessionId
    } = req.body

    if (!Array.isArray(conversation)) {
      return res.status(400).json({
        message: "conversation must be an array"
      })
    }

    // ===============================
    // Memory per Session
    // ===============================
    let sessionHistory = []

    if (sessionId) {
      sessionHistory = sessionMemory.get(sessionId) || []
    }

    const fullConversation = [...sessionHistory, ...conversation]

    const contents = fullConversation.map(({ role, text }) => ({
      role,
      parts: [{ text }]
    }))

    const systemInstruction = buildSystemPrompt(style, domain)

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents,
      config: {
        temperature: 0.7,
        systemInstruction
      }
    })

    const result =
      response?.candidates?.[0]?.content?.parts?.[0]?.text || ""

    // ===============================
    // Update Memory
    // ===============================
    if (sessionId) {
      const updatedHistory = [
        ...fullConversation,
        { role: "model", text: result }
      ]

      // Batasi memory max 20 message
      sessionMemory.set(sessionId, updatedHistory.slice(-20))
    }

    res.json({ result })

  } catch (error) {
    console.error("Education Bot Error:", error)

    res.status(500).json({
      message: error.message || "Internal Server Error"
    })
  }
})

/* ==========================================
   Example External API Route (Optional)
   (Contoh integrasi API tambahan)
========================================== */
app.get("/api/recommendation/:topic", (req, res) => {
  const { topic } = req.params

  const recommendations = {
    kesehatan: [
      "Minum air putih minimal 2 liter per hari.",
      "Olahraga ringan 30 menit setiap hari."
    ],
    edukasi: [
      "Gunakan teknik pomodoro saat belajar.",
      "Buat rangkuman setelah membaca materi."
    ]
  }

  res.json({
    topic,
    recommendations: recommendations[topic] || ["Tidak ada rekomendasi."]
  })
})

const PORT = process.env.PORT || 3000

app.listen(PORT, () => {
  console.log(`🎓 Education Bot running at http://localhost:${PORT}`)
})
