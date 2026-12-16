import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { assertPortableModules } from './scripts/module-paths.mjs';
import { PUBLIC_ENV_KEYS, resolvePublicEnv } from './build-env.mjs';

const root=fileURLToPath(new URL('.',import.meta.url));
const target='http://127.0.0.1:5000';
const proxy={
  // Account routes preserve Host and browser Origin for the exact-origin guard.
  '^/api/(?:account(?:/|\\?|$)|app-runtime(?:\\?|$))':{target,changeOrigin:false},
  '^/account(?:\\.html)?(?:\\?|$)':{target,changeOrigin:false},
  '^/account/(?:callback|broker-preview/callback)(?:\\?|$)':{target,changeOrigin:false},
  '^/api(?:/|\\?|$)':{target,changeOrigin:true},
  '^/health(?:\\?|$)':{target,changeOrigin:true},
  '^/socket\\.io(?:/|\\?|$)':{target,changeOrigin:true,ws:true},
};

export default defineConfig(({mode})=>{
  assertPortableModules(fileURLToPath(new URL('./src',import.meta.url)));
  const publicValues=resolvePublicEnv(loadEnv(mode,root,PUBLIC_ENV_KEYS));
  const define=Object.fromEntries(Object.entries(publicValues).map(([key,value])=>[key,JSON.stringify(value)]));
  return {
    root, envDir:root, envPrefix:[], define,
    plugins:[react()],
    server:{host:'127.0.0.1',port:3000,strictPort:true,proxy},
    preview:{host:'127.0.0.1',port:3000,strictPort:true,proxy},
    build:{outDir:'build',emptyOutDir:true,target:'es2020',sourcemap:false,
      rolldownOptions:{input:{main:fileURLToPath(new URL('./index.html',import.meta.url)),account:fileURLToPath(new URL('./account.html',import.meta.url))},output:{codeSplitting:{groups:[
        {name:'react-runtime',test:/node_modules\/(?:react|react-dom|scheduler)\//},
      ]}}}},
    test:{globals:true,environment:'jsdom',include:['src/**/*.{test,spec}.{js,jsx}']},
  };
});
