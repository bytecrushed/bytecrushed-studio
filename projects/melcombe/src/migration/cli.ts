// Usage: node src/migration/cli.ts --export DIR --staging DIR [--legacy-root DIR]
// Secrets come from the environment (ENCRYPTION_PASSWORD, ENCRYPTION_SALT), never from arguments.
import { importLegacy } from './importer.ts';

const arg = (n: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
const exportDir = arg('export');
const stagingDir = arg('staging');
if (!exportDir || !stagingDir) {
  console.error('Usage: node src/migration/cli.ts --export DIR --staging DIR [--legacy-root DIR]');
  process.exit(2);
}
const report = importLegacy({
  exportDir, stagingDir, legacyRoot: arg('legacy-root'),
  encryptionPassword: process.env.ENCRYPTION_PASSWORD, encryptionSalt: process.env.ENCRYPTION_SALT
});
console.log(JSON.stringify({ source: report.source, imported: report.imported, followUp: report.followUp, integrity: report.integrity, issues: report.issues.length }, null, 2));
console.log(`Full report: ${stagingDir}/migration-report.json`);
process.exit(report.integrity.ok && report.integrity.foreignKeyViolations === 0 ? 0 : 1);
