import { createAdminClient } from '../src/lib/db/query-client.ts'
import { decrypt, encrypt, isLegacyFormat } from '../src/lib/whatsapp/encryption.ts'
import {
  formatRotationSummary,
  parseRotationArgs,
  rotateAllTables,
} from '../src/lib/whatsapp/secret-rotation.ts'

async function main(): Promise<number> {
  const parsed = parseRotationArgs(process.argv.slice(2))
  if (!parsed.ok) {
    console.error(parsed.error)
    console.error('Usage: npm run secrets:reencrypt -- [--dry-run] [--batch-size=200]')
    return 2
  }

  const db = createAdminClient()

  const results = await rotateAllTables({
    db,
    isStale: isLegacyFormat,
    reencrypt: (value) => encrypt(decrypt(value)),
    options: parsed.options,
  })

  console.log(parsed.options.dryRun ? 'Dry run: nothing was written.' : 'Re-encryption finished.')
  for (const line of formatRotationSummary(results, parsed.options.dryRun)) {
    console.log(line)
  }
  return results.some((result) => result.counts.failed > 0) ? 1 : 0
}

main()
  .then((code) => process.exit(code))
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
