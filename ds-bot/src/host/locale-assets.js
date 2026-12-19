// Serves the lazily loaded locale dictionaries (`assets/locales/<lang>.js`) to the
// plugin client, which injects a script tag for the active language on demand.
import { readFile, stat } from 'node:fs/promises'

export const LOCALE_ASSET_LANGS = ['ja', 'ko', 'es', 'fr', 'de']
export const LOCALE_ASSET_DIR = new URL('../../assets/locales/', import.meta.url)

export function createLocaleAssetRoute(lang, dir = LOCALE_ASSET_DIR) {
  return {
    path: `/api/bot/locales/${lang}.js`,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: async (request) => {
      const file = new URL(`${lang}.js`, dir)
      let info
      try { info = await stat(file) } catch { return new Response('Not found', { status: 404 }) }
      const etag = `"${info.size.toString(36)}-${Math.trunc(info.mtimeMs).toString(36)}"`
      const headers = { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'no-cache', etag }
      if (request?.headers?.get('if-none-match') === etag) return new Response(null, { status: 304, headers })
      return new Response(await readFile(file), { status: 200, headers })
    },
  }
}

export function install(rt) {
  const { ctx } = rt
  for (const lang of LOCALE_ASSET_LANGS) {
    ctx.effect(() => ctx.connection.fetch.register(createLocaleAssetRoute(lang)), `ds-bot: locale asset ${lang}`)
  }
}
