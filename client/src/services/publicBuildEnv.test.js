import { resolvePublicEnv } from '../../build-env.mjs';

const scriptUrl = ['javascript', 'alert(1)'].join(':');
test('public API defaults use same origin without double /api',()=>{
  const v=resolvePublicEnv({});
  expect(v.__EQUITYSAAR_API_BASE__).toBe('/api');
  expect(v.__EQUITYSAAR_API_ORIGIN__).toBe('');
  expect(v.__EQUITYSAAR_SOCKET_URL__).toBe('');
});
test.each(['https://api.example','https://api.example/api','https://api.example/api/'])('normalizes legacy API %s',api=>{
  const v=resolvePublicEnv({REACT_APP_API_URL:api});
  expect(v.__EQUITYSAAR_API_BASE__).toBe('https://api.example/api');
  expect(v.__EQUITYSAAR_API_ORIGIN__).toBe('https://api.example');
});
test('modern explicit public settings override legacy; arbitrary variables stay absent',()=>{
  const v=resolvePublicEnv({VITE_API_URL:'/api',REACT_APP_API_URL:'https://old.example',VITE_APP_NAME:'Fixture',REACT_APP_FEEDBACK_URL:'https://example.com/form',VITE_PRIVATE:'forbidden',REACT_APP_SECRET:'forbidden'});
  expect(v.__EQUITYSAAR_API_BASE__).toBe('/api');
  expect(v.__EQUITYSAAR_NAME__).toBe('Fixture');
  expect(v.__EQUITYSAAR_FEEDBACK_URL__).toBe('https://example.com/form');
  expect(JSON.stringify(v)).not.toContain('forbidden');
});
test.each(['//foreign.example/api',scriptUrl,'https://user:pass@example.com','https://example.com/other','https://example.com/api?token=fixture'])('rejects malformed or non-contract public API %s',api=>{
  expect(()=>resolvePublicEnv({VITE_API_URL:api})).toThrow(/Invalid public API/);
});
test('rejects unsafe socket and feedback URLs',()=>{
  expect(()=>resolvePublicEnv({VITE_SOCKET_URL:scriptUrl})).toThrow();
  expect(()=>resolvePublicEnv({VITE_FEEDBACK_URL:scriptUrl})).toThrow();
});
