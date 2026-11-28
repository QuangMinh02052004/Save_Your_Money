#!/usr/bin/env bash
# shadcn CLI mới sinh `import { cn } from "cn"` (package bên thứ ba) — trỏ lại về utils nội bộ.
set -euo pipefail
grep -rl 'from "cn"' src/components/ui 2>/dev/null | xargs -r sed -i '' 's#from "cn"#from "@/lib/utils"#' || true
if grep -q '"cn":' package.json; then pnpm remove cn >/dev/null; fi
echo "shadcn imports fixed"
node scripts/react18-refs.mjs
