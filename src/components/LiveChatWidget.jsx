import { useState } from 'react'

const QUICK_REPLIES = [
  ['Which plan for WordPress?', 'We recommend Business Hosting ($5.99/mo) or Managed WordPress ($4.49/mo) with LiteSpeed Cache & 1-click staging.'],
  ['Do you migrate sites free?', 'Yes! Our migration engineers transfer files, MySQL databases & email accounts with zero downtime.'],
  ['Is SSL & WHOIS privacy free?', 'Both AutoSSL certificates and lifetime WHOIS privacy protection are included free on supported plans.'],
]

export default function LiveChatWidget({ onNavigate }) {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([
    { from: 'bot', text: 'Hi! Welcome to Next Innovations 24/7 Hosting Desk. How can we help?' },
  ])
  const [input, setInput] = useState('')

  const sendText = (text) => {
    const clean = text.trim()
    if (!clean) return
    const match = QUICK_REPLIES.find(([q]) => q.toLowerCase() === clean.toLowerCase())
    const reply = match
      ? match[1]
      : 'Thanks! A senior cloud engineer can assist with that. You can also open a persistent ticket in our Help Center.'
    setMessages((prev) => [...prev, { from: 'user', text: clean }, { from: 'bot', text: reply }])
    setInput('')
  }

  return (
    <>
      {open && (
        <div className="chat-widget" role="dialog" aria-label="24/7 Live Support">
          <div
            style={{
              background: '#171822',
              padding: '12px 16px',
              borderBottom: '1px solid #2b2e3c',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <strong style={{ fontSize: 14 }}>Next Innovations Live Desk</strong>
              <div style={{ fontSize: 11.5, color: '#4ade80' }}>● Online • Avg response &lt; 2 min</div>
            </div>
            <button
              onClick={() => setOpen(false)}
              style={{ background: 'none', border: 0, color: '#9aa0ae', fontSize: 16 }}
            >
              ✕
            </button>
          </div>

          <div style={{ padding: 14, maxHeight: 240, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {messages.map((m, idx) => (
              <div
                key={idx}
                style={{
                  alignSelf: m.from === 'user' ? 'flex-end' : 'flex-start',
                  background: m.from === 'user' ? '#ff6a1a' : '#1b1d28',
                  color: '#fff',
                  padding: '8px 12px',
                  borderRadius: 10,
                  fontSize: 12.5,
                  maxWidth: '85%',
                }}
              >
                {m.text}
              </div>
            ))}
          </div>

          <div style={{ padding: '0 14px 10px', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {QUICK_REPLIES.map(([q]) => (
              <button
                key={q}
                onClick={() => sendText(q)}
                style={{
                  background: '#14151e',
                  border: '1px solid #2b2e3c',
                  borderRadius: 99,
                  padding: '4px 10px',
                  fontSize: 11,
                  color: '#e2e5ec',
                }}
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              sendText(input)
            }}
            style={{ display: 'flex', gap: 6, padding: 12, borderTop: '1px solid #2b2e3c' }}
          >
            <input
              className="input-dark"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about domains, VPS..."
              style={{ padding: '8px 10px', fontSize: 12.5, minWidth: 0 }}
            />
            <button type="submit" className="btn btn-sm">
              Send
            </button>
          </form>
          <div style={{ padding: '0 12px 10px', textAlign: 'right' }}>
            <button
              onClick={() => {
                setOpen(false)
                onNavigate('help', 'help-ticket')
              }}
              style={{ background: 'none', border: 0, color: '#ff6a1a', fontSize: 11.5 }}
            >
              Open Full Support Ticket →
            </button>
          </div>
        </div>
      )}

      <button className="chat-fab" onClick={() => setOpen((v) => !v)}>
        <span>💬</span>
        <span>{open ? 'Close Chat' : '24/7 Live Help'}</span>
      </button>
    </>
  )
}
