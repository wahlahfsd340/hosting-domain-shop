/** Invoice PDF download (auth + ownership/admin check). */
import { Router } from 'express'
import PDFDocument from 'pdfkit'
import { db } from '../db.js'
import { asyncWrapper, requireAuth } from '../middleware/auth.js'
import { fail, parseJson } from '../utils.js'

const router = Router()
router.use(requireAuth)

router.get('/:id/pdf', asyncWrapper(async (req, res) => {
  const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id)
  if (!invoice) return fail(res, 404, 'Invoice not found', 'NOT_FOUND')
  const isAdmin = req.user.role === 'admin'
  if (!isAdmin && invoice.customerId !== req.user.id) {
    return fail(res, 403, 'You do not have access to this invoice.', 'FORBIDDEN')
  }

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(invoice.orderId)
  const customer = db.prepare('SELECT fullName, email, phone, company FROM customers WHERE id = ?').get(invoice.customerId)
  const items = db.prepare('SELECT name, price, qty, cycle FROM order_items WHERE orderId = ? ORDER BY rowid').all(invoice.orderId)
  const payment = db.prepare("SELECT method, status, reference FROM payments WHERE orderId = ? ORDER BY createdAt DESC LIMIT 1").get(invoice.orderId)

  const filename = `${invoice.number || invoice.id}.pdf`
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`)

  const doc = new PDFDocument({ size: 'A4', margin: 48 })
  doc.pipe(res)

  // Header
  doc.rect(0, 0, doc.page.width, 96).fill('#050507')
  doc.fillColor('#ff6a1a').fontSize(24).font('Helvetica-Bold').text('NEXT INNOVATIONS', 48, 30)
  doc.fillColor('#ffffff').fontSize(10).font('Helvetica').text('Domain & Hosting Services', 48, 58)
  doc.fillColor('#ff6a1a').fontSize(20).font('Helvetica-Bold').text('INVOICE', 360, 34, { align: 'right', width: 187 })
  doc.fillColor('#ffffff').fontSize(10).font('Helvetica').text(invoice.number, 360, 58, { align: 'right', width: 187 })

  // Meta boxes
  const top = 120
  doc.roundedRect(48, top, 240, 96, 8).lineWidth(1).strokeColor('#e7e7ea').stroke()
  doc.fillColor('#6b7280').fontSize(9).font('Helvetica-Bold').text('BILLED TO', 60, top + 10)
  doc.fillColor('#111827').fontSize(11).font('Helvetica-Bold').text(customer?.fullName || 'Customer', 60, top + 26)
  doc.font('Helvetica').fontSize(9).fillColor('#4b5563').text(customer?.email || '', 60, top + 42)
  if (customer?.phone) doc.text(customer.phone, 60, top + 56)
  if (customer?.company) doc.text(customer.company, 60, top + 70)

  doc.roundedRect(308, top, 240, 96, 8).lineWidth(1).strokeColor('#e7e7ea').stroke()
  doc.fillColor('#6b7280').fontSize(9).font('Helvetica-Bold').text('INVOICE DETAILS', 320, top + 10)
  const meta = [
    ['Invoice #', invoice.number],
    ['Date', new Date(invoice.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })],
    ['Status', String(invoice.status || '').toUpperCase()],
    ['Payment', payment ? `${payment.method} (${payment.status})` : '—'],
  ]
  meta.forEach(([label, value], index) => {
    const y = top + 26 + index * 15
    doc.fillColor('#6b7280').font('Helvetica').fontSize(9).text(label, 320, y)
    doc.fillColor('#111827').font('Helvetica-Bold').fontSize(9).text(String(value || '—'), 400, y, { width: 136, align: 'right' })
  })

  // Table header
  const tableTop = 244
  doc.rect(48, tableTop, 499, 24).fill('#ff6a1a')
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(9)
  doc.text('ITEM', 58, tableTop + 8, { width: 240 })
  doc.text('QTY', 310, tableTop + 8, { width: 40, align: 'right' })
  doc.text('PRICE', 360, tableTop + 8, { width: 80, align: 'right' })
  doc.text('TOTAL', 450, tableTop + 8, { width: 85, align: 'right' })

  // Rows
  let y = tableTop + 34
  doc.font('Helvetica').fillColor('#111827').fontSize(9.5)
  for (const item of items) {
    if (y > 700) { doc.addPage(); y = 60 }
    const lineTotal = (Number(item.price) || 0) * (Number(item.qty) || 1)
    const name = item.cycle ? `${item.name} (${item.cycle})` : item.name
    doc.text(name, 58, y, { width: 240 })
    doc.text(String(item.qty || 1), 310, y, { width: 40, align: 'right' })
    doc.text(formatMoney(item.price, invoice.currency), 360, y, { width: 80, align: 'right' })
    doc.text(formatMoney(lineTotal, invoice.currency), 450, y, { width: 85, align: 'right' })
    y += 18
    doc.moveTo(48, y).lineTo(547, y).strokeColor('#f0f0f2').lineWidth(1).stroke()
    y += 8
  }

  // Totals
  y += 8
  const totalsX = 350
  const line = (label, value, bold = false, color = '#111827') => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 11 : 9.5).fillColor(color)
    doc.text(label, totalsX, y, { width: 90, align: 'right' })
    doc.text(value, 450, y, { width: 85, align: 'right' })
    y += bold ? 20 : 16
  }
  line('Subtotal', formatMoney(invoice.subtotal, invoice.currency))
  if (Number(invoice.discount) > 0) line('Discount', `-${formatMoney(invoice.discount, invoice.currency)}`, false, '#16a34a')
  doc.moveTo(totalsX, y).lineTo(547, y).strokeColor('#ff6a1a').lineWidth(1).stroke()
  y += 8
  line('Total', formatMoney(invoice.total, invoice.currency), true, '#ff6a1a')

  // Footer
  doc.moveTo(48, 760).lineTo(547, 760).strokeColor('#e7e7ea').lineWidth(1).stroke()
  doc.fillColor('#6b7280').font('Helvetica').fontSize(8.5)
    .text('Thank you for choosing Next Innovations. This invoice was generated from the verified server record.', 48, 772, { width: 340 })
  doc.text(`Order: ${invoice.orderId || '—'}`, 400, 772, { width: 147, align: 'right' })

  doc.end()
}))

function formatMoney(amount, currency = 'USD') {
  const code = String(currency || 'USD').toUpperCase()
  const symbol = { USD: '$', PKR: '₨', EUR: '€', GBP: '£' }[code] || `${code} `
  const n = Number(amount || 0)
  return `${symbol}${code === 'PKR' ? Math.round(n).toLocaleString() : n.toFixed(2)}`
}

export default router
