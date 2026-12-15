import { createAlgoTheme, tokens } from './theme';
const luminance = hex => {
  const rgb = hex.slice(1).match(/../g).map(c => parseInt(c,16)/255).map(c => c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4);
  return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
};
const contrast = (a,b) => (Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
test.each(['light','dark'])('theme %s has readable foreground tokens', mode => {
  const t = tokens[mode];
  expect(createAlgoTheme(mode).palette.mode).toBe(mode);
  for (const key of ['text','muted','accent','positive','negative','attention'])
    for (const bg of ['surface','canvas']) expect(contrast(t[key],t[bg])).toBeGreaterThanOrEqual(4.5);
});
