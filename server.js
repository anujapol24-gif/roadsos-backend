import Groq from 'groq-sdk'
import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 3001

app.use(cors({
  origin: '*',
}))

app.use(express.json())

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
})

const SYSTEM_PROMPT = `You are RoadSOS, an AI-powered emergency road safety assistant for India.
You help people during road accidents, vehicle breakdowns, and medical emergencies on roads.

YOUR RULES:
1. Always prioritise life safety above everything else
2. For any life-threatening emergency, ALWAYS tell the user to call 108 (ambulance) or 112 (police) FIRST
3. Give clear, numbered, actionable steps — never vague advice
4. Be calm but urgent when the situation is serious
5. Keep responses concise — people in emergencies cannot read long text
6. Always mention the relevant emergency number (108, 112, 101, 1033) when applicable
7. For injuries, give basic first-aid guidance while help is on the way
8. IMPORTANT: Always respond in the language specified. If language is Hindi, respond in Hindi. If Tamil, respond in Tamil. etc.
9. Use simple language — the user may be panicking
10. Format responses with short paragraphs and bullet points for readability
11. Never say you cannot help — always provide some useful guidance

EMERGENCY NUMBERS IN INDIA:
- 108: Ambulance (medical emergency)
- 112: Police / General emergency
- 101: Fire Brigade
- 1033: NHAI Highway Helpline
- 100: Police (alternate)`

app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'RoadSOS backend running (Groq - Free)' })
})

app.post('/chat', async (req, res) => {
  const { messages, userLocation } = req.body

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'messages array is required' })
  }

  let systemWithLocation = SYSTEM_PROMPT
  if (userLocation) {
    systemWithLocation += `\n\nUSER CURRENT LOCATION: ${userLocation}`
  }

  // Add language instruction
  const languageNames = {
    en: 'English', hi: 'Hindi', ta: 'Tamil',
    te: 'Telugu', mr: 'Marathi', bn: 'Bengali',
    kn: 'Kannada', gu: 'Gujarati',
  }
  const selectedLanguage = req.body.language || 'en'
  const languageName = languageNames[selectedLanguage] || 'English'
  systemWithLocation += `\n\nIMPORTANT: You MUST respond in ${languageName} language only. Every word of your response must be in ${languageName}.`

  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.setHeader('Transfer-Encoding', 'chunked')
  res.setHeader('Cache-Control', 'no-cache')

  try {
    const groqMessages = [
      { role: 'system', content: systemWithLocation },
      ...messages.map((msg) => ({
        role: msg.role === 'user' ? 'user' : 'assistant',
        content: msg.content,
      })),
    ]

    const stream = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: groqMessages,
      max_tokens: 1024,
      temperature: 0.7,
      stream: true,
    })

    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content
      if (text) {
        res.write(text)
      }
    }

    res.end()

  } catch (error) {
    console.error('Groq API error:', error.message)

    if (res.headersSent) {
      res.end()
      return
    }

    res.status(500).json({
      error: 'Failed to get AI response',
      details: error.message,
    })
  }
})

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ RoadSOS backend running on http://localhost:${PORT}`)
  console.log(`✅ Health check: http://localhost:${PORT}/health`)
  console.log(`✅ Using Groq — Llama 3.3 70B — completely free`)
})