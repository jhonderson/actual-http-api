const crypto = require('crypto');
const { config } = require('../../config/config');

// Hashing both sides first gives equal-length buffers, so timingSafeEqual can be used
// without leaking the configured key's length through an early length check.
const digest = (value) => crypto.createHash('sha256').update(String(value)).digest();

const isValidApiKey = (apiKey) => {
  if (!apiKey || !config.apiKey) {
    return false;
  }
  return crypto.timingSafeEqual(digest(apiKey), digest(config.apiKey));
};

const authorizeRequest = async (req, res, next) => {
  if (config.nodeEnv == 'production' && !isValidApiKey(req.get('x-api-key'))) {
    res.status(403).json({"error": "Forbidden"});
    return;
  }
  next();
}

exports.authorizeRequest = authorizeRequest;
