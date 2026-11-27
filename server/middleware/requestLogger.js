const morgan = require('morgan');

const format =
  process.env.NODE_ENV === 'production'
    ? ':remote-addr :method :url :status :res[content-length] - :response-time ms'
    : 'dev';

const requestLogger = morgan(format, {
  skip: (req) => req.originalUrl === '/api/health' && process.env.NODE_ENV === 'production',
});

module.exports = requestLogger;
