// A mode epoch prevents asynchronous/queued writes from crossing legacy data modes.
// Even a switch away and back invalidates the operation that began before it.
const { isDemoMode, getDataModeGeneration } = require('../config/kite.config');
function captureDataMode() {
  return { demo: isDemoMode(), generation: getDataModeGeneration() };
}
function assertDataMode(scope) {
  if (scope.demo !== isDemoMode() || scope.generation !== getDataModeGeneration()) {
    throw Object.assign(new Error('Data mode changed; retry the operation'), { status: 409 });
  }
}
module.exports = { captureDataMode, assertDataMode };
