/** Server entry point. */
import 'dotenv/config'
import { createApp } from './app.js'
import { initDb } from './db.js'
import { startRenewalJob, scanRenewals } from './services/renewals.js'

initDb()

const app = createApp()
const port = Number(process.env.PORT) || 4000

app.listen(port, () => {
  console.log(`Next Innovations API listening on http://localhost:${port}`)
  console.log(`Health: http://localhost:${port}/health`)
  console.log(`CORS origin: ${process.env.FRONTEND_URL || 'http://localhost:5173'}`)

  // Start daily renewal reminders and run an initial scan at boot.
  startRenewalJob()
  try {
    scanRenewals()
  } catch (error) {
    console.warn('[renewals] initial scan failed:', error?.message)
  }
})
