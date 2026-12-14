// Settings → Prompt: edit the prompt sections ds-bot itself writes into a Bot's
// system prompt. An empty field keeps ds-bot's built-in text. Ordinary Sessions
// never receive these sections, so nothing edited here reaches them.
import { createElement as h } from 'react'
import { t } from './i18n.js'
import { InlineText } from './ui/controls.js'

const MAX = 200000
const OVERRIDABLE = ['teamRules', 'mainRules', 'featurePacks', 'memory', 'computerUse']

export function PromptSettingsPage({ roster, actions, run, Section, Row }) {
  const readOnly = roster.readOnly === true
  const saved = roster.prefs?.promptOverrides ?? {}
  const defaults = roster.promptDefaults ?? {}
  const save = (key, value) => run(actions.setPrefs({ promptOverrides: { [key]: value } }))
  const field = (key, label, hint, hasDefault = false) => h(Row, { label, hint, stack: true },
    h(InlineText, {
      label,
      value: saved[key] ?? (hasDefault ? defaults[key] ?? '' : ''),
      multiline: true,
      maxLength: MAX,
      disabled: readOnly,
      placeholder: t('Empty keeps the built-in text.'),
      onSave: value => save(key, value),
    }))
  return h(Section, { title: t('System prompt') },
    h(Row, {
      label: t('What this changes'),
      hint: t('Only the text DS Bot adds to its own Bots and group chats. Ordinary Sessions and other plugins are not affected.'),
    }),
    field('teamRules', t('Bot team rules'), t('How Bots work together, delegate, and use their tools.'), true),
    field('mainRules', t('Main Bot rules'), t('Extra authority rules for Main Bots.'), true),
    field('featurePacks', t('Feature pack index'), t('The pack list a Bot sees. Generated at run time; your text replaces it only where it would appear.')),
    field('memory', t('Memory'), t('The memory entries in a Bot. Generated at run time; your text replaces it only where it would appear.')),
    field('computerUse', t('Computer use rules'), t('What a Bot may do with the computer, by its level. Generated at run time; your text replaces it only where it would appear.')),
    h(Row, { label: t('Restore the built-in text') },
      h('button', {
        type: 'button',
        className: 'bt-soft bt-soft-sm',
        disabled: readOnly || !OVERRIDABLE.some(key => saved[key] !== undefined),
        onClick: () => run(actions.setPrefs({ promptOverrides: null })),
      }, t('Restore'))))
}
