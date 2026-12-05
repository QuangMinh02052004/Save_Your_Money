// Tạo cặp khoá VAPID cho Web Push: node scripts/gen-vapid.mjs
// Dán 2 dòng in ra vào biến môi trường Vercel (Production) và .env.local
import { generateKeyPairSync } from 'node:crypto'

const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
const jwk = privateKey.export({ format: 'jwk' })
const pub = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')])
console.log(`VAPID_PUBLIC_KEY=${pub.toString('base64url')}`)
console.log(`VAPID_PRIVATE_KEY=${jwk.d}`)
