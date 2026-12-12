/**
 * Wrap an async Express route handler and forward rejections to the error middleware.
 * @param {Function} fn - Async Express controller function.
 */
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
