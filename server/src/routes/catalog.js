/** Public catalog assembled from seeded database rows. */
import { Router } from 'express'
import { db } from '../db.js'
import { parseJson } from '../utils.js'

const router = Router()

router.get('/', (_req, res) => {
  const hostingPlans = db.prepare("SELECT * FROM hosting_plans WHERE status = 'active' ORDER BY rowid").all()
    .map((plan) => ({
      id: plan.id,
      name: plan.name,
      price: plan.price,
      cycle: plan.cycle,
      features: parseJson(plan.features, []),
      popular: Boolean(plan.popular),
      tag: plan.tag,
      description: plan.description,
    }))
  const domains = db.prepare("SELECT tld, register, renew, category, badge FROM domain_pricing WHERE status = 'active' ORDER BY rowid").all()
  const products = db.prepare("SELECT id, name, price, cycle FROM products WHERE status = 'active' ORDER BY rowid").all()
  return res.json({ hostingPlans, domains, products })
})

export default router
