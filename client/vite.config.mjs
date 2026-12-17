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
  '^/account/(?:callback|recovery/callback|broker-preview/callback|guest-broker/callback)(?:\\?|$)':{target,changeOrigin:false},
  '^/api(?:/|\\?|$)':{target,changeOrigin:true},
  '^/health(?:\\?|$)':{target,changeOrigin:true},
  '^/socket\\.io(?:/|\\?|$)':{target,changeOrigin:true,ws:true},
};

// Vite otherwise resolves /account to account.html before its SPA fallback.
// The separate HTML entry is retained exclusively for isolated backend fixtures.
function canonicalAccountEntry(){
  // Vite treats a returned function as a post-install hook. Connect.use()
  // returns the callable middleware app, so this hook must return void.
  const install=server=>{server.middlewares.use((req,res,next)=>{
    if(req.method!=='GET'&&req.method!=='HEAD')return next();
    const url=new URL(req.url,'http://127.0.0.1');
    if(/^\/account\.html$/i.test(url.pathname)){
      res.statusCode=302;res.setHeader('Location','/account'+url.search);
      res.setHeader('Cache-Control','no-store');return res.end();
    }
    if(/^\/account\/?$/i.test(url.pathname))req.url='/index.html'+url.search;
    return next();
  });};
  return {name:'equitysaar-canonical-account-entry',configureServer:install,configurePreviewServer:install};
}

export default defineConfig(({mode})=>{
  assertPortableModules(fileURLToPath(new URL('./src',import.meta.url)));
  const publicValues=resolvePublicEnv(loadEnv(mode,root,PUBLIC_ENV_KEYS));
  const define=Object.fromEntries(Object.entries(publicValues).map(([key,value])=>[key,JSON.stringify(value)]));
  return {
    root, envDir:root, envPrefix:[], define,
    plugins:[canonicalAccountEntry(),react()],
    // Discover dependencies of lazy routes at startup, not during navigation.
    optimizeDeps:{entries:['index.html','account.html','src/**/*.{js,jsx}','!src/**/*.{test,spec}.{js,jsx}']},
    server:{host:'127.0.0.1',port:3000,strictPort:true,proxy},
    preview:{host:'127.0.0.1',port:3000,strictPort:true,proxy},
    build:{outDir:'build',emptyOutDir:true,target:'es2020',sourcemap:false,
      rolldownOptions:{input:{main:fileURLToPath(new URL('./index.html',import.meta.url)),account:fileURLToPath(new URL('./account.html',import.meta.url))},output:{codeSplitting:{groups:[
        {name:'react-runtime',test:/node_modules\/(?:react|react-dom|scheduler)\//},
      ]}}}},
    test:{globals:true,environment:'jsdom',include:['src/**/*.{test,spec}.{js,jsx}']},
  };
});
