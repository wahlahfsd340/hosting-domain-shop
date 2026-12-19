/** Manual seed entry point (db.js also self-seeds on import). */
import 'dotenv/config'
import { initDb } from './src/db.js'

initDb()
console.log('Database initialised and seeded.')
