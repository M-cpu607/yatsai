// Balise les textes français du code : 'Publier' devient tr('Publier').
//
//   node outils/langues/baliser.mjs src/App.jsx …          montre
//   node outils/langues/baliser.mjs --ecrire src/App.jsx … écrit
//
// À relancer après avoir écrit un nouvel écran : ce qui est déjà balisé ne
// l'est pas deux fois. Ce qu'il ne balise pas se balise à la main, et un
// texte à laisser tel quel se marque par un commentaire /* fr */ devant lui.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const R = createRequire(import.meta.url)
const { parse } = R('@babel/parser')
const traverse = R('@babel/traverse').default

const ATTRIBUTS = /^(aria-label|placeholder|title|titre|label|alt|vide|libelle|sousTitre|hint|action|oui|non|acceptLabel|refuseLabel|refuser|accepter|texteAccepte|texteRefuse|nom|detail|texte|exemple|message|description|aide|sousTitre)$/
const INLINE = /^(b|strong|em|i|span|a|button|code|u)$/
const CSS = /\d(px|%|vh|vw|s|ms|deg|em)\b.*[;)]|rgba?\(|\dpx|cubic-bezier|ease(-|$| )|var\(|calc\(|^#|translate|scale\(|gradient|^M[\d ]|\b(solid|flex|rounded|text-|font-|items-|absolute|relative|inline)\b.*(-| )|blur\(|linear|infinite|prefers-/
const REQUETE = /^(select|from|rpc|channel|on|eq|neq|in|or|order|includes|startsWith|endsWith|indexOf|getItem|setItem|removeItem|querySelector|querySelectorAll|createElement|getContext|addEventListener|removeEventListener|is|not|match|replace|split|import|log|warn|error|info|debug|test|getElementById|setAttribute|upload|invoke|toBlob|canPlayType|fillText)$/
const lisible = (s) => {
  const x = s.trim()
  if (!/\p{L}{2}/u.test(x.replace(/\{\d+\}/g, '')) || CSS.test(x)) return false
  if (/^[\w./:@-]+$/.test(x) && !/^\p{Lu}[\p{Ll}-]+$/u.test(x)) return false // identifiants
  if (/^[a-z_]+(, ?[a-z_]+)+$/.test(x) || /^(https?:|data:|video\/|image\/|\*,|id, )/.test(x)) return false
  return /^\p{Lu}/u.test(x) || /[À-ÿ’]/.test(x) || / /.test(x)
}
const q = (s) => (s.includes("'") ? JSON.stringify(s) : `'${s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n')}'`)

export function baliser(code) {
  const ast = parse(code, { sourceType: 'module', plugins: ['jsx'] })
  const coupes = [], vus = [], faits = new Set()
  const remplacer = (d, f, par) => { coupes.push([d, f, par]) }
  const noter = (n, texte) => vus.push([n.loc.start.line, texte])
  const dansTr = (p) => p.parent.type === 'CallExpression' && p.parent.callee.name === 'tr'
  const marque = (n) => n.leadingComments?.some((c) => c.value.trim() === 'fr')
  const contientJSX = (p) => { let oui = false; p.traverse({ JSXElement() { oui = true }, JSXFragment() { oui = true } }); return oui }

  const interdit = (p) => {
    for (let x = p; x.parentPath; x = x.parentPath) {
      const P = x.parent, n = x.node
      if (marque(n)) return true
      if (P.type === 'JSXAttribute') return !ATTRIBUTS.test(P.name.name)
      if (P.type === 'ImportDeclaration' || P.type === 'ImportExpression' || P.type === 'SwitchCase' && P.test === n) return true
      if (P.type === 'BinaryExpression' && P.operator !== '+') return true
      if ((P.type === 'ObjectProperty' || P.type === 'MemberExpression') && (P.key === n || P.property === n)) return true
      if (P.type === 'TaggedTemplateExpression') return true
      if (P.type === 'ObjectProperty' && /^(className|style|background|backgroundColor|transition|animation|transform|border|boxShadow|filter|font|fontFamily|color|accept|mimeType|type|id|event|table|schema|codec)$/.test(P.key.name ?? '')) return true
      if (P.type === 'CallExpression' && P.callee !== n) {
        const nom = P.callee.property?.name ?? P.callee.name
        if (P.callee.object?.name === 'console' || REQUETE.test(nom ?? '')) return true
        if (nom === 'tr') return true
      }
      if (/^(JSXExpressionContainer|ArrowFunctionExpression|FunctionDeclaration|BlockStatement|JSXElement)$/.test(P.type) && P.type !== 'JSXExpressionContainer') return false
    }
    return false
  }

  // Morceaux [texte | nœud] → tr("… {0} …", nœud)
  const assembler = (morceaux) => {
    let cle = ''; const args = []
    for (const m of morceaux) { if (typeof m === 'string') cle += m; else { cle += `{${args.length}}`; args.push(m) } }
    return { cle, args }
  }

  traverse(ast, {
    'JSXElement|JSXFragment'(p) {
      let suite = []
      const finir = () => {
        // Les icônes et blocs coupent ; les bouts sans texte au bord aussi.
        const aTexte = (c) => c.type === 'JSXText' ? /\p{L}{2}/u.test(c.value) : false
        const vrai = (c) => !(c.type === 'JSXText' && !c.value.trim())
        const s = suite; suite = []
        if (!s.some(aTexte)) return
        const morceaux = s.map((c) => {
          if (c.type === 'JSXText') {
            const l = c.value.split('\n')
            return l.map((x, i) => (i ? x.trimStart() : x)).map((x, i) => (i < l.length - 1 ? x.trimEnd() : x)).filter((x, i) => x || (i === 0 && l.length === 1)).join(' ')
          }
          if (c.type === 'JSXExpressionContainer' && c.expression.type === 'StringLiteral') return c.expression.value
          return c
        })
        const { cle, args } = assembler(morceaux)
        if (!/\p{L}{2}/u.test(cle.replace(/\{\d+\}/g, ''))) return
        const d = s[0].start, f = s.at(-1).end
        const avant = /^\s/.test(cle) ? "{' '}" : '', apres = /\s$/.test(cle) ? "{' '}" : ''
        noter(s.find(vrai), cle.trim())
        // On garde l'indentation du premier et du dernier bout de texte.
        const blancD = s[0].type === 'JSXText' ? s[0].value.match(/^\s*/)[0] : '', blancF = s.at(-1).type === 'JSXText' && s.at(-1) !== s[0] || s.length === 1 ? s.at(-1).value?.match(/\s*$/)?.[0] ?? '' : ''
        const garde = (b) => (b.includes('\n') ? b : '')
        let pos = d, sortie = `${garde(blancD)}${avant}{tr(${q(cle.trim())}`
        for (const a of args) {
          const [x, y] = a.type === 'JSXExpressionContainer' ? [a.expression.start, a.expression.end] : [a.start, a.end]
          remplacer(pos, x, `${sortie}, `); sortie = ''; pos = y
        }
        remplacer(pos, f, `${sortie})}${apres}${garde(blancF)}`)
        s.forEach((c) => faits.add(c))
      }
      p.get('children').forEach((c) => {
        const n = c.node
        if (n.type === 'JSXText') return suite.push(n)
        if (n.type === 'JSXExpressionContainer') {
          if (n.expression.type === 'JSXEmptyExpression') return suite.length && finir()
          if (!contientJSX(c)) return suite.push(n)
          return finir()
        }
        if (n.type === 'JSXElement' && INLINE.test(n.openingElement.name.name ?? '') && p.node.children.some((t) => t.type === 'JSXText' && /\p{L}{2}/u.test(t.value))) return suite.push(n)
        finir()
      })
      finir()
    },
    BinaryExpression(p) {
      if (p.node.operator !== '+' || (p.parent.type === 'BinaryExpression' && p.parent.operator === '+') || interdit(p)) return
      const f = []; const plat = (n) => { if (n.type === 'BinaryExpression' && n.operator === '+' && !n.extra?.parenthesized) { plat(n.left); plat(n.right) } else f.push(n) }
      plat(p.node)
      if (!f.some((n) => n.type === 'StringLiteral' && lisible(n.value)) || f.some((n) => marque(n) || n.type === 'TemplateLiteral')) return
      const { cle, args } = assembler(f.map((n) => (n.type === 'StringLiteral' ? n.value : n)))
      noter(p.node, cle)
      let pos = p.node.start, sortie = `tr(${q(cle)}`
      for (const a of args) { const [x, y] = [a.extra?.parenStart ?? a.start, a.extra?.parenthesized ? code.indexOf(')', a.end) + 1 : a.end]; remplacer(pos, x, `${sortie}, `); sortie = ''; pos = y }
      remplacer(pos, p.node.end, `${sortie})`)
      f.forEach((n) => faits.add(n))
    },
    TemplateLiteral(p) {
      if (faits.has(p.node) || interdit(p)) return
      const m = []; p.node.quasis.forEach((k, i) => { m.push(k.value.cooked); if (p.node.expressions[i]) m.push(p.node.expressions[i]) })
      const { cle, args } = assembler(m)
      if (!lisible(cle)) return
      noter(p.node, cle)
      let pos = p.node.start, sortie = `tr(${q(cle)}`
      for (const a of args) { remplacer(pos, a.start, `${sortie}, `); sortie = ''; pos = a.end }
      remplacer(pos, p.node.end, `${sortie})`)
    },
    StringLiteral(p) {
      if (faits.has(p.node) || p.parent.type === 'JSXExpressionContainer' && faits.has(p.parent) || dansTr(p)) return
      const s = p.node.value
      if (p.parent.type === 'JSXAttribute') {
        if (!ATTRIBUTS.test(p.parent.name.name) || !/\p{L}{2}/u.test(s)) return
        noter(p.node, s); return remplacer(p.node.start, p.node.end, `{tr(${q(s)})}`)
      }
      if (!lisible(s) || interdit(p)) return
      noter(p.node, s); remplacer(p.node.start, p.node.end, `tr(${q(s)})`)
    },
  })
  coupes.sort((a, b) => b[0] - a[0] || b[1] - a[1])
  let fin = Infinity, r = code
  for (const [d, f, par] of coupes) { if (f > fin) throw new Error(`coupes qui se chevauchent vers ${code.slice(d, d + 60)}`); r = r.slice(0, d) + par + r.slice(f); fin = d }
  return { code: r, vus }
}

if (process.argv[1]?.endsWith('baliser.mjs')) {
  const ecrire = process.argv.includes('--ecrire')
  for (const f of process.argv.slice(2).filter((a) => !a.startsWith('--'))) {
    const avant = fs.readFileSync(f, 'utf8')
    let { code, vus } = baliser(avant)
    for (const [l, s] of vus) console.log(`${path.basename(f)}:${l}\t${s}`)
    if (!ecrire || !vus.length) continue
    if (!/import \{[^}]*\btr\b[^}]*\} from '\.\/langue/.test(code)) code = /^import /m.test(code) ? code.replace(/^import /m, "import { tr } from './langue'\nimport ") : `import { tr } from './langue'\n${code}`
    parse(code, { sourceType: 'module', plugins: ['jsx'] })
    fs.writeFileSync(f, code)
  }
}
