import globals from 'globals';
import react from 'eslint-plugin-react';
import hooks from 'eslint-plugin-react-hooks';
import accessibility from 'eslint-plugin-jsx-a11y';
import imports from 'eslint-plugin-import';
import jest from 'eslint-plugin-jest';
import { readFileSync } from 'node:fs';

const rules=JSON.parse(readFileSync(new URL('./eslint-cra-parity-rules.json',import.meta.url),'utf8'));
const publicGlobals=Object.fromEntries(['__EQUITYSAAR_API_BASE__','__EQUITYSAAR_API_ORIGIN__','__EQUITYSAAR_SOCKET_URL__','__EQUITYSAAR_NAME__','__EQUITYSAAR_FEEDBACK_URL__'].map(key=>[key,'readonly']));
export default [
  {ignores:['build/**','node_modules/**']},
  {
    files:['src/**/*.{js,jsx}'],
    languageOptions:{ecmaVersion:'latest',sourceType:'module',parserOptions:{ecmaFeatures:{jsx:true}},globals:{...globals.browser,...globals.node,...publicGlobals}},
    plugins:{react,'react-hooks':hooks,'jsx-a11y':accessibility,import:imports,jest},
    settings:{react:{version:'detect'},'import/resolver':{node:{extensions:['.js','.jsx','.mjs','.json']}}},
    rules,
  },
  {files:['src/**/*.{test,spec}.{js,jsx}'],languageOptions:{globals:Object.fromEntries(['test','it','describe','expect','beforeEach','afterEach','beforeAll','afterAll','vi'].map(key=>[key,'readonly']))}},
];
