// Keep SDK/Axios request, response, headers and token-bearing metadata out of logs.
function safeError(error) {
  const status = error?.response?.status ?? error?.status;
  const code = error?.code;
  const tag = typeof code === 'string' && /^[A-Z0-9_]{1,40}$/.test(code) ? code : null;
  return [Number.isInteger(status) ? 'HTTP ' + status : null, tag].filter(Boolean).join(' / ') || 'Operation failed';
}
module.exports = safeError;
