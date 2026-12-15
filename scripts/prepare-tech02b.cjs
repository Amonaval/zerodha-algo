// Candidate-only migration, applied on an isolated CI checkout; never edits runtime data.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createRequire } = require('node:module');
const root = path.resolve(__dirname, '..');
const client = path.join(root, 'client');
const req = createRequire(path.join(client, 'package.json'));
const { parse } = req('@babel/parser');
const { ESLint } = req('eslint');
const read = p => fs.readFileSync(p, 'utf8');
const write = (p, s) => fs.writeFileSync(p, s);
const at = p => path.join(root, p);
function walk(node, visit) {
  if (!node || typeof node !== 'object') return;
  if (typeof node.type === 'string' && visit(node) === false) return;
  for (const [key, value] of Object.entries(node)) {
    if (['loc', 'start', 'end', 'extra', 'comments', 'tokens'].includes(key)) continue;
    if (Array.isArray(value)) value.forEach(n => walk(n, visit));
    else if (value && typeof value === 'object') walk(value, visit);
  }
}
function envName(n) {
  if (!n || n.type !== 'MemberExpression' || n.computed) return null;
  const o = n.object;
  if (o?.type === 'MemberExpression' && !o.computed && o.object?.name === 'process' && o.property?.name === 'env') return n.property?.name;
  return null;
}
function replaceExact(file, from, to) {
  const text = read(file);
  if (text.split(from).length !== 2) throw Error('Expected exactly one match in ' + file + ': ' + from);
  write(file, text.replace(from, to));
}
async function main() {
  const files = execFileSync('git', ['ls-files', '-z', 'client/src'], {cwd: root, encoding:'utf8'}).split('\0').filter(p=>p.endsWith('.js') || p.endsWith('.jsx'));
  if (!files.includes('client/src/index.js')) throw Error('Unexpected source baseline');
  const eslint = new ESLint({ cwd: client });
  const old = await eslint.calculateConfigForFile(path.join(client,'src/index.js'));
  const rules = {};
  for (const [key,value] of Object.entries(old.rules || {})) {
    const level = Array.isArray(value) ? value[0] : value;
    if (level === 0 || level === 'off') continue;
    // No Flow/TypeScript files in this JS/JSX migration; parser below rejects Flow syntax.
    if (/^(flowtype|@typescript-eslint)\//.test(key)) continue;
    if (key.includes('/') && !/^(react|react-hooks|jsx-a11y|import|jest)\//.test(key)) throw Error('Review unhandled CRA lint rule: '+key);
    rules[key]=value;
  }
  if (!rules['react-hooks/rules-of-hooks'] || !rules['react-hooks/exhaustive-deps']) throw Error('Missing baseline hook rules');
  write(path.join(client,'eslint-cra-parity-rules.json'), JSON.stringify(rules,null,2)+'\n');
  console.log('CRA enabled rule inventory '+JSON.stringify(rules));
  // ESLint 10 has native JSX reference tracking. Oxlint supplies the legacy
  // React, a11y and import rule names whose old ESLint plugins lack v10 peers.
  const jsxScopeRules=new Set(['react/jsx-uses-vars','react/jsx-uses-react','react/react-in-jsx-scope']);
  const oxRules={};
  for(const [key,value] of Object.entries(rules)){
    if(!key.includes('/')||key.startsWith('react-hooks/'))continue;
    // ESLint selectors reject legacy class and PropTypes constructs (unsupported in Oxlint).
    if(['react/no-typos','react/forbid-foreign-prop-types'].includes(key))continue;
    if(jsxScopeRules.has(key)){console.log('Native JSX/automatic runtime replaces '+key);continue;}
    if(key.startsWith('jest/'))throw Error('Review Vitest equivalent for '+key);
    const normalize=level=>typeof level==='number'?['off','warn','error'][level]:level;
    oxRules[key]=Array.isArray(value)?[normalize(value[0]),...value.slice(1)]:normalize(value);
  }
  write(path.join(client,'.oxlintrc.json'),JSON.stringify({
    plugins:['react','jsx-a11y','import'],
    categories:{correctness:'off'},
    env:{browser:true,node:true,es2022:true},
    globals:Object.fromEntries(['__EQUITYSAAR_API_BASE__','__EQUITYSAAR_API_ORIGIN__','__EQUITYSAAR_SOCKET_URL__','__EQUITYSAAR_NAME__','__EQUITYSAAR_FEEDBACK_URL__'].map(k=>[k,'readonly'])),
    settings:{react:{version:'18.2.0'}},
    rules:oxRules
  },null,2)+'\n');

  const source = new Map(), renamed = new Map();
  for (const rel of files) {
    const text = read(at(rel));
    const ast = parse(text,{sourceType:'unambiguous',plugins:['jsx'],createImportExpressions:true});
    let jsx = false;
    walk(ast, n=>{if(n.type==='JSXElement'||n.type==='JSXFragment')jsx=true;});
    source.set(rel,{text,ast});
    if (jsx && rel.endsWith('.js')) renamed.set(rel,rel.slice(0,-3)+'.jsx');
  }
  if (renamed.get('client/src/index.js') !== 'client/src/index.jsx' || renamed.get('client/src/App.js') !== 'client/src/App.jsx') throw Error('Unexpected entry classification');
  const seen = {};
  const mark = k => {seen[k]=(seen[k]||0)+1;};
  for (const [rel,{text,ast}] of source) {
    const edits = [];
    const add = (n,value) => edits.push({start:n.start,end:n.end,value});
    walk(ast, n => {
      if (n.type==='LogicalExpression' && ['??','||'].includes(n.operator)) {
        const k=envName(n.left), fallback=text.slice(n.right.start,n.right.end);
        if(k==='REACT_APP_API_URL') {
          // Old callers either append /api themselves or append paths to an /api base.
          const api = /localhost:5000\/api|['"]\/api['"]/.test(fallback);
          if (!api && !/localhost:5000|location\.origin|['"]['"]/.test(fallback)) throw Error('Unclassified API fallback in '+rel);
          add(n,api?'__EQUITYSAAR_API_BASE__':'__EQUITYSAAR_API_ORIGIN__');mark(k);return false;
        }
        if(k==='REACT_APP_SOCKET_URL') {add(n,'(__EQUITYSAAR_SOCKET_URL__ || window.location.origin)');mark(k);return false;}
      }
      if (n.type==='BinaryExpression' && ['===','!==','==','!='].includes(n.operator) && envName(n.left)==='NODE_ENV' && n.right.type==='StringLiteral') {
        const equals=n.operator==='==='||n.operator==='==';
        const mode=n.right.value;
        const predicate=mode==='production'?'import.meta.env.PROD':'(import.meta.env.MODE === '+JSON.stringify(mode)+')';
        add(n,equals?predicate:'!'+predicate);mark('NODE_ENV');return false;
      }
      const k=envName(n);
      if(k) {
        const constant={REACT_APP_NAME:'__EQUITYSAAR_NAME__',REACT_APP_FEEDBACK_URL:'__EQUITYSAAR_FEEDBACK_URL__'}[k];
        if(!constant)throw Error('Review unhandled environment access '+k+' in '+rel);
        add(n,constant);mark(k);return false;
      }
      if(n.type==='MemberExpression' && n.object?.name==='process' && n.property?.name==='env') throw Error('Review dynamic process.env in '+rel);
      let literal;
      if(['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration','ImportExpression'].includes(n.type)) literal=n.source;
      if(n.type==='CallExpression' && (n.callee?.type==='Import'||n.callee?.name==='require')) literal=n.arguments?.[0];
      if(literal?.type==='StringLiteral' && literal.value.startsWith('.') && literal.value.endsWith('.js')) {
        const dest=path.relative(root,path.resolve(path.dirname(at(rel)),literal.value)).split(path.sep).join('/');
        if(renamed.has(dest))add(literal,JSON.stringify(literal.value.slice(0,-3)+'.jsx'));
      }
    });
    let out=text;
    for(const edit of edits.sort((a,b)=>b.start-a.start)) out=out.slice(0,edit.start)+edit.value+out.slice(edit.end);
    if(rel==='client/src/App.js') {
      const old="const Playground = lazy(() => import('./design-system/Playground'));";
      if(!out.includes(old))throw Error('Review playground import');
      out=out.replace(old,"const Playground = import.meta.env.DEV ? lazy(() => import('./design-system/Playground')) : null;");
    }
    // Automatic JSX transform only needs React in files using e.g. React.Fragment.
    if (!out.includes('React.')) out=out.replace(/^import React from 'react';\n/, '').replace(/^import React, */, 'import ');
    const dest=renamed.get(rel)||rel;
    if(dest!==rel && fs.existsSync(at(dest)))throw Error('Rename collision '+dest);
    if(dest!==rel || out!==text)write(at(dest),out);
    if(dest!==rel)fs.unlinkSync(at(rel));
  }
  for (const [name, lines] of Object.entries({
    SectorHeatmap:[49,67], MarketDataSettings:[22], StockScanner:[94], TelegramSettings:[108]
  })) {
    const file=at([...renamed.values()].find(file=>file.endsWith('/'+name+'.jsx')));
    const source=read(file).split('\n');
    for(const line of lines){
      if(!/catch \((e|err|_)\)/.test(source[line-1]))throw Error('Check catch binding '+file);
      source[line-1]=source[line-1].replace(/catch \(\w+\)/,'catch');
    }
    write(file,source.join('\n'));
  }
  console.log('Source inventory: '+files.length+' files, '+renamed.size+' JSX renames, env references '+JSON.stringify(seen));
  const html=read(path.join(client,'public/index.html'));
  if(!html.includes('<div id="root"></div>')||html.includes('%PUBLIC_URL%'))throw Error('Review entry HTML');
  write(path.join(client,'index.html'),html.replace('</body>','  <script type="module" src="/src/index.jsx"></script>\n  </body>'));
  fs.unlinkSync(path.join(client,'public/index.html'));
  const pkg=JSON.parse(read(path.join(client,'package.json')));
  delete pkg.devDependencies['react-scripts'];
  delete pkg.proxy; delete pkg.eslintConfig;
  // Preserve browserslist as the pre-migration reference; Vite target is explicit.
  pkg.scripts={start:'vite',build:'vite build',lint:'eslint "src/**/*.{js,jsx}" --max-warnings=0 && oxlint --deny-warnings -c .oxlintrc.json src',test:'vitest run','test:watch':'vitest','test:proxy':'node scripts/verify-proxy.mjs'};
  write(path.join(client,'package.json'),JSON.stringify(pkg,null,2)+'\n');
  replaceExact(at('scripts/verify-local.sh'),'CI=true npm test --prefix client -- --watchAll=false --runInBand','CI=true npm run lint --prefix client\nCI=true npm test --prefix client');
  replaceExact(at('scripts/verify-local.sh'),'frontend unit tests and build','frontend lint, unit tests and build');
  replaceExact(at('backend/tests/verify-local.test.js'),'assert.match(result.stdout, /^true:test --prefix client -- --watchAll=false --runInBand$/m);','assert.match(result.stdout, /^true:run lint --prefix client$/m);\n  assert.match(result.stdout, /^true:test --prefix client$/m);');
  replaceExact(at('Dockerfile'),'CI=true npm run build && rm -rf node_modules','CI=true npm run lint && CI=true npm run build && rm -rf node_modules');
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
