import globals from 'globals';
import hooks from 'eslint-plugin-react-hooks';
import { readFileSync } from 'node:fs';

const baseline=JSON.parse(readFileSync(new URL('./eslint-cra-parity-rules.json',import.meta.url),'utf8'));
// React/a11y/import rules are separately checked by Oxlint using the captured CRA severities.
const rules=Object.fromEntries(Object.entries(baseline).filter(([key])=>!key.includes('/')||key.startsWith('react-hooks/')));
// Oxlint lacks react/no-typos and react/forbid-foreign-prop-types.
// This codebase uses function components. Reject legacy class lifecycle and
// PropTypes constructs outright, including casing errors on React statics.
rules['no-restricted-syntax'] = [
  'error', ...rules['no-restricted-syntax'].slice(1),
  { selector: ':matches(ClassDeclaration,ClassExpression):matches([superClass.name=/^(Pure)?Component$/],[superClass.property.name=/^(Pure)?Component$/])',
    message: 'Use a function component and hooks instead of class lifecycle methods.' },
  { selector: ':matches(MemberExpression[property.name=/^proptypes$/i], MemberExpression[property.value=/^proptypes$/i], ImportDeclaration[source.value="prop-types"])',
    message: 'Avoid legacy PropTypes and reading another component’s validators.' },
  { selector: 'MemberExpression[property.name=/^(defaultprops|displayname|contexttypes|childcontexttypes)$/i]:not([property.name=/^(defaultProps|displayName|contextTypes|childContextTypes)$/])',
    message: 'Check capitalization of React statics.' },
];
const publicGlobals=Object.fromEntries(['__EQUITYSAAR_API_BASE__','__EQUITYSAAR_API_ORIGIN__','__EQUITYSAAR_SOCKET_URL__','__EQUITYSAAR_NAME__','__EQUITYSAAR_FEEDBACK_URL__'].map(key=>[key,'readonly']));
export default [
  {ignores:['build/**','node_modules/**']},
  {
    files:['src/**/*.{js,jsx}'],
    languageOptions:{ecmaVersion:'latest',sourceType:'module',parserOptions:{ecmaFeatures:{jsx:true}},globals:{...globals.browser,...globals.node,...publicGlobals}},
    plugins:{'react-hooks':hooks},
    rules,
  },
  {files:['src/**/*.{test,spec}.{js,jsx}'],languageOptions:{globals:Object.fromEntries(['test','it','describe','expect','beforeEach','afterEach','beforeAll','afterAll','vi'].map(key=>[key,'readonly']))}},
];
