import { useState } from 'react'
import { useStore } from '../context/StoreContext'

export default function PageDataSaver({ pageId, pageLabel, id }) {
  const { savedData, addPageRecord, deletePageRecord } = useStore()
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('')
  const [content, setContent] = useState('')

  const records = savedData[pageId] || []

  const handleSave = (e) => {
    e.preventDefault()
    if (!title.trim() || !content.trim()) return
    addPageRecord(pageId, { title, category, content })
    setTitle('')
    setCategory('')
    setContent('')
  }

  return (
    <section id={id} className="section section-grey">
      <div className="container">
        <div className="saver-panel gsap-reveal">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <span className="section-kicker">{pageLabel} Data Workspace</span>
              <h3 style={{ fontSize: 22, marginBottom: 4 }}>Save Custom {pageLabel} Data</h3>
              <p style={{ color: '#9aa0ae', fontSize: 13.5 }}>
                Store custom plans, DNS records, notes, or configs directly on the <b>{pageLabel}</b> page (auto-saved in browser storage &amp; visible in Account Portal).
              </p>
            </div>
            <span className="hud-pill orange">{records.length} Saved Records</span>
          </div>

          <form
            onSubmit={handleSave}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: 10,
              marginTop: 18,
            }}
          >
            <input
              className="input-dark"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`Title (e.g. ${pageLabel} Plan / Note)`}
              required
            />
            <input
              className="input-dark"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Tag / Category (optional)"
            />
            <input
              className="input-dark"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Details, price, DNS, or notes..."
              required
            />
            <button type="submit" className="btn">
              + Save to {pageLabel}
            </button>
          </form>

          <div className="saver-grid">
            {records.map((rec) => (
              <div key={rec.id} className="saved-entry">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="nav-badge">{rec.category}</span>
                  <button
                    type="button"
                    onClick={() => deletePageRecord(pageId, rec.id)}
                    style={{ background: 'none', border: 0, color: '#9aa0ae', fontSize: 12 }}
                  >
                    Delete
                  </button>
                </div>
                <strong style={{ fontSize: 15, color: '#fff' }}>{rec.title}</strong>
                <p style={{ fontSize: 13, color: '#9aa0ae' }}>{rec.content}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
