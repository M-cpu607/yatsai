// node --test e2e/accord-parental.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { LANGUES } from '../src/langue.js'
import { messageParent } from '../supabase/functions/accord-parental/message.ts'

const d = { code: '042137', prenom: 'Élodie', age: 12 }

for (const { id, nom } of LANGUES) {
  test(`${nom} : l'e-mail au parent est complet`, () => {
    const m = messageParent(id, d)
    assert.ok(m.sujet.includes('Élodie') && !m.sujet.includes('042137'), m.sujet)
    for (const corps of [m.texte, m.html]) {
      assert.ok(corps.includes('Élodie') && corps.includes('12'))
      assert.equal(corps.split('042137').length, 2)
      assert.ok(!corps.includes('undefined'))
      // Le parent lit ce que l'accord implique avant de voir le code.
      assert.ok(corps.indexOf('Yatsai') < corps.indexOf('042137'))
    }
    assert.ok(m.texte.split('\n- ').length === 5 && m.texte.indexOf('\n- ') < m.texte.indexOf('042137'))
    assert.equal(/<html[^>]*dir="(\w+)"/.exec(m.html)[1], id === 'ar' ? 'rtl' : 'ltr')
    const sans = messageParent(id, { ...d, prenom: '', age: null })
    assert.ok(!/undefined|null|\(\)/.test(sans.sujet + sans.texte), sans.texte)
    if (id !== 'fr') assert.notEqual(m.sujet, messageParent('fr', d).sujet)
  })
}

test("l'e-mail au parent : langue inconnue et prénom piégé", () => {
  for (const l of [undefined, 'xx', 'toString', {}]) assert.equal(messageParent(l, d).sujet, messageParent('fr', d).sujet)
  assert.ok(!messageParent('fr', { ...d, prenom: '<img src=x>' }).html.includes('<img'))
})
