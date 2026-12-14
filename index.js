/**
 * dsh-zotero-workspace — Host half.
 *
 * Registers the read-only Zotero proxy on DSH's web server and records an
 * activation snapshot under ~/.dsh/zotero-workspace/status.json so a loaded
 * plugin can be diagnosed without browser access.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

import { resolveSettings } from './lib/core.js'
import { createHandler } from './lib/handler.js'

export const name = 'dsh-zotero-workspace'

// Read the shipped manifest instead of hardcoding the version: the activation
// snapshot then always names the build that actually ran.
const VERSION = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version

const ROUTE_MATCH = '/dsh-zotero-workspace/api'

function writeActivationSnapshot(settings) {
  try {
    const dir = join(homedir(), '.dsh', 'zotero-workspace')
    mkdirSync(dir, { recursive: true })
    writeFileSync(
      join(dir, 'status.json'),
      JSON.stringify(
        {
          plugin: 'dsh-zotero-workspace',
          version: VERSION,
          activatedAt: new Date().toISOString(),
          route: ROUTE_MATCH,
          settings: { zoteroBaseUrl: settings.zoteroBaseUrl, storageRoot: settings.storageRoot, pageSize: settings.pageSize },
        },
        null,
        2,
      ),
      'utf8',
    )
  } catch {
    /* diagnostics only; never fail activation over it */
  }
}

export function apply(ctx, config = {}) {
  const settings = resolveSettings(config)
  writeActivationSnapshot(settings)

  ctx.inject(['webServer'], (hostCtx) => {
    const webServer = hostCtx.webServer
    const handler = createHandler(() => settings)
    hostCtx.effect(
      // 0.3 defaults an omitted `auth` to 'required'; name it so the admission
      // policy is visible where the route is declared.
      () => webServer.register({ kind: 'prefix', path: ROUTE_MATCH, auth: 'required', handler }),
      'dsh-zotero-workspace: http routes',
    )
  })
}
