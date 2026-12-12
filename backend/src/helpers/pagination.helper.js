/**
 * Normalize pagination parameters and compute MongoDB skip/limit values.
 * @param {{ page?: number|string, limit?: number|string }} [query]
 * @param {number} [defaultLimit=20]
 * @param {number} [maxLimit=100]
 */
export const parsePagination = (query = {}, defaultLimit = 20, maxLimit = 100) => {
  const limit = Math.min(Math.max(Number(query.limit) || defaultLimit, 1), maxLimit);
  const page = Math.max(Number(query.page) || 1, 1);
  const skip = (page - 1) * limit;

  return { page, limit, skip };
};

/**
 * Format pagination metadata for list endpoints.
 * @param {number} total
 * @param {number} page
 * @param {number} limit
 */
export const buildPaginationMeta = (total, page, limit) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit) || 1,
});
