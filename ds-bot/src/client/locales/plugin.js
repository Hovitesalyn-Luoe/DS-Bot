// Dictionaries for the single-file DSH plugin client. zh (and the zh-TW derived from it)
// ship inside client.js; the other languages load on demand from the host route
// /api/bot/locales/<lang>.js (assets/locales/<lang>.js).
import { registerLocalePack, registerLocaleLoader } from '../i18n.js'
import { HOST_ERRORS, ZH } from './zh.js'
import { convertDict, convertHostErrors, toTraditional } from './zh-tw.js'

registerLocalePack('zh', { dict: ZH, hostErrors: HOST_ERRORS })
registerLocalePack('zh-TW', {
  dict: convertDict(ZH),
  hostErrors: convertHostErrors(HOST_ERRORS),
  convertDict,
  toTraditional,
})

const ASSET_LOCALES = ['ja', 'ko', 'es', 'fr', 'de']
const loading = new Map()

function resolveLocaleAssetUrl(lang) {
  const route = `api/bot/locales/${lang}.js`
  if (typeof document !== 'undefined' && typeof document.baseURI === 'string' && document.baseURI !== '') {
    try { return new URL(route, document.baseURI).href } catch { /* fall through */ }
  }
  return `/${route}`
}

function loadLocaleAsset(lang) {
  const ready = globalThis.__dsBotLocalePacks__?.[lang]
  if (ready?.dict) return Promise.resolve(ready)
  const pending = loading.get(lang)
  if (pending) return pending
  if (typeof document === 'undefined' || !document.head) return Promise.reject(new Error(`ds-bot locale ${lang} needs a browser document`))
  const promise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = resolveLocaleAssetUrl(lang)
    script.async = true
    script.onload = () => {
      script.remove?.()
      const pack = globalThis.__dsBotLocalePacks__?.[lang]
      if (pack?.dict) resolve(pack)
      else reject(new Error(`ds-bot locale asset ${lang} did not register a dictionary`))
    }
    script.onerror = () => {
      script.remove?.()
      reject(new Error(`Failed to load ${resolveLocaleAssetUrl(lang)}`))
    }
    document.head.appendChild(script)
  }).finally(() => { loading.delete(lang) })
  loading.set(lang, promise)
  return promise
}

for (const lang of ASSET_LOCALES) registerLocaleLoader(lang, () => loadLocaleAsset(lang))
