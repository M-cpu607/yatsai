// node --test e2e/codes-email.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { LANGUES } from '../src/langue.js'
import { messageCode } from '../supabase/functions/codes-email/message.ts'

for (const { id, nom } of LANGUES) {
  test(`${nom} : les e-mails de confirmation sont complets`, () => {
    for (const genre of ['club', 'adresse', 'change']) {
      const code = genre === 'change' ? '' : '042137'
      const m = messageCode(id, genre, code)
      assert.ok(m.sujet.includes('Yatsai') && !m.sujet.includes('042137'))
      for (const corps of [m.texte, m.html]) {
        assert.ok(!/undefined|\bnull\b/.test(corps))
        assert.equal(corps.split('042137').length, code ? 2 : 1)
      }
      assert.equal(m.texte.split('\n\n').length, code ? 3 : 2)
      assert.equal(/<html[^>]*dir="(\w+)"/.exec(m.html)[1], id === 'ar' ? 'rtl' : 'ltr')
      if (id !== 'fr') assert.notEqual(m.texte, messageCode('fr', genre, code).texte)
    }
  })
}

test('langue inconnue : français', () => {
  for (const l of [undefined, 'xx', 'toString', {}]) assert.deepEqual(messageCode(l, 'club', '1'), messageCode('fr', 'club', '1'))
})
