/**
 * Compatibility wrapper for `jsonwebtoken` on Node.js 25/26+,
 * where `buffer.SlowBuffer` was removed and `buffer-equal-constant-time`
 * throws on `SlowBuffer.prototype` at module load time.
 */

const bufferMod = require('buffer');

// eslint-disable-next-line node/no-deprecated-api
if (!bufferMod.SlowBuffer) {
  // eslint-disable-next-line node/no-deprecated-api
  bufferMod.SlowBuffer = Buffer;
}

module.exports = require('jsonwebtoken');
