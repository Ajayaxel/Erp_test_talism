import { HTTP_STATUS } from '../../constants/index.js';
import { ApiResponse, asyncHandler } from '../../utils/index.js';
import * as taskService from './task.service.js';

export const getTasks = asyncHandler(async (req, res) => {
  const result = await taskService.listTasks(req.query);
  res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, result, 'Tasks fetched successfully'));
});

export const getMyTasks = asyncHandler(async (req, res) => {
  const result = await taskService.listUserTasks(req.user._id, req.query);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, result, 'Assigned tasks fetched successfully'));
});

export const getTask = asyncHandler(async (req, res) => {
  const task = await taskService.getTaskById(req.params.id, req.user);
  res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, task, 'Task fetched successfully'));
});

export const createTask = asyncHandler(async (req, res) => {
  const task = await taskService.createTask(req.body, req.user._id);
  res
    .status(HTTP_STATUS.CREATED)
    .json(new ApiResponse(HTTP_STATUS.CREATED, task, 'Task created successfully'));
});

export const updateTask = asyncHandler(async (req, res) => {
  const task = await taskService.updateTaskById(req.params.id, req.body, req.user._id);
  res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, task, 'Task updated successfully'));
});

export const updateTaskStatus = asyncHandler(async (req, res) => {
  const task = await taskService.updateTaskStatus(req.params.id, req.body.status, req.user);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, task, 'Task status updated successfully'));
});

export const addComment = asyncHandler(async (req, res) => {
  const task = await taskService.addTaskComment(req.params.id, req.body.text, req.user);
  res
    .status(HTTP_STATUS.CREATED)
    .json(new ApiResponse(HTTP_STATUS.CREATED, task, 'Progress update added'));
});

export const getCalendar = asyncHandler(async (req, res) => {
  const data = await taskService.getCalendarTasks(req.user, req.query);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, data, 'Calendar tasks fetched successfully'));
});

export const updateTaskProgress = asyncHandler(async (req, res) => {
  const task = await taskService.updateTaskProgress(req.params.id, req.body.progress, req.user);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, task, 'Task progress updated successfully'));
});

export const reviewTask = asyncHandler(async (req, res) => {
  const task = await taskService.reviewTaskWork(req.params.id, req.body, req.user);
  const message =
    req.body.decision === 'approved'
      ? 'Submitted work accepted successfully'
      : 'Submitted work rejected with reason';
  res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, task, message));
});

export const addAttachment = asyncHandler(async (req, res) => {
  const task = await taskService.addTaskAttachment(req.params.id, req.file, req.user);
  res
    .status(HTTP_STATUS.CREATED)
    .json(new ApiResponse(HTTP_STATUS.CREATED, task, 'Attachment uploaded successfully'));
});

export const removeAttachment = asyncHandler(async (req, res) => {
  const task = await taskService.removeTaskAttachment(
    req.params.id,
    req.params.attachmentId,
    req.user
  );
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, task, 'Attachment removed successfully'));
});

export const deleteTask = asyncHandler(async (req, res) => {
  await taskService.deleteTaskById(req.params.id, req.user._id);
  res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, null, 'Task deleted successfully'));
});
