// The user's replacements for the prompt sections ds-bot itself injects. One saved
// text per section; nothing saved means the built-in text. These only ever apply
// where the owning section would have produced text anyway, so ordinary Sessions
// never receive the Bot team's prompt.
export const PROMPT_OVERRIDE_KEYS = ['teamRules', 'mainRules', 'featurePacks', 'memory', 'computerUse']

export function overrideOf(rt, key) {
  const saved = rt.state?.prefs?.promptOverrides
  const value = saved !== null && typeof saved === 'object' && !Array.isArray(saved) ? saved[key] : undefined
  return typeof value === 'string' && value.trim() !== '' ? value : undefined
}
