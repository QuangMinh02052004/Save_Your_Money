// Codemod: bọc component shadcn (viết cho React 19) bằng withRef để chạy đúng trên React 18.
// Idempotent — chạy lại không đổi file đã xử lý. Dùng: node scripts/react18-refs.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = 'src/components/ui'
const IMPORT = 'import { withRef } from "@/lib/with-ref"'

for (const file of readdirSync(dir).filter((f) => f.endsWith('.tsx'))) {
  const path = join(dir, file)
  let src = readFileSync(path, 'utf8')
  if (src.includes(IMPORT)) continue

  const names = [...src.matchAll(/^function ([A-Z]\w*)\(/gm)].map((m) => m[1])
  if (names.length === 0) continue

  src = src.replace(/^function ([A-Z]\w*)\(/gm, 'function $1Impl(')
  const wrappers = names.map((n) => `const ${n} = withRef(${n}Impl)`).join('\n')
  const exportIdx = src.search(/^export \{/m)
  src =
    exportIdx === -1
      ? `${src.trimEnd()}\n\n${wrappers}\n`
      : `${src.slice(0, exportIdx)}${wrappers}\n\n${src.slice(exportIdx)}`

  // chèn import sau import cuối cùng
  const lastImport = [...src.matchAll(/^import .*$/gm)].at(-1)
  const at = lastImport ? lastImport.index + lastImport[0].length : 0
  src = `${src.slice(0, at)}\n${IMPORT}${src.slice(at)}`

  writeFileSync(path, src)
  console.log(`wrapped ${names.length} in ${file}`)
}
