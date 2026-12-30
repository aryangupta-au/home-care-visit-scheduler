'use strict';
class AppError extends Error {
  constructor(status, code, message, details) {
    super(message); this.status = status; this.code = code; this.details = details || null;
  }
}
const badRequest = (m, d) => new AppError(400, 'BAD_REQUEST', m, d);
const unauthorized = (m = 'Authentication required') => new AppError(401, 'UNAUTHORIZED', m);
const forbidden = (m = 'Not permitted for your role') => new AppError(403, 'FORBIDDEN', m);
const notFound = (what = 'Resource') => new AppError(404, 'NOT_FOUND', `${what} not found`);
const conflict = (m, d) => new AppError(409, 'CONFLICT', m, d);
const unprocessable = (m, d) => new AppError(422, 'UNPROCESSABLE', m, d);
module.exports = { AppError, badRequest, unauthorized, forbidden, notFound, conflict, unprocessable };
