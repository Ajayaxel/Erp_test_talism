import { buildPaginationMeta, parsePagination } from '../../helpers/index.js';
import { logger } from '../../utils/index.js';
import { ActivityLog } from './activityLog.model.js';

/**
 * Record an audit log entry safely without breaking primary business operations.
 */
export const recordActivity = async ({
  actorId,
  action,
  entityType,
  entityId = null,
  description,
  metadata = {},
}) => {
  if (!actorId) return null;
  try {
    return await ActivityLog.create({
      actor: actorId,
      action,
      entityType,
      entityId: entityId ? String(entityId) : null,
      description,
      metadata,
    });
  } catch (err) {
    logger.error('Failed to record activity log', { action, error: err.message });
    return null;
  }
};

export const listActivityLogs = async ({
  action,
  entityType,
  actorId,
  search,
  startDate,
  endDate,
  page = 1,
  limit = 20,
} = {}) => {
  const filter = {};
  if (action) filter.action = action;
  if (entityType) filter.entityType = entityType;
  if (actorId) filter.actor = actorId;

  if (search && search.trim()) {
    filter.description = new RegExp(search.trim(), 'i');
  }

  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) {
      filter.createdAt.$gte = new Date(`${startDate}T00:00:00.000`);
    }
    if (endDate) {
      filter.createdAt.$lte = new Date(`${endDate}T23:59:59.999`);
    }
  }

  const { page: safePage, limit: safeLimit, skip } = parsePagination({ page, limit });

  const [items, total] = await Promise.all([
    ActivityLog.find(filter)
      .populate('actor', 'name email role department avatarUrl')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    ActivityLog.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, safePage, safeLimit),
  };
};
