import { config } from 'dotenv'
import { serve } from '@hono/node-server'
import { createApp } from '../src/server/app.js'

config({ path: ['.env.local', '.env'], quiet: true })

const port = Number(process.env.API_PORT ?? 3000)
serve({ fetch: createApp().fetch, port }, (info) => {
  console.log(`API dev: http://localhost:${info.port}/api`)
})
