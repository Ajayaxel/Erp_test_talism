import { HTTP_STATUS } from '../../constants/index.js';
import { ApiResponse, asyncHandler } from '../../utils/index.js';
import * as userService from './user.service.js';

export const getUsers = asyncHandler(async (req, res) => {
  const result = await userService.listUsers(req.query);
  res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, result, 'Users fetched successfully'));
});

export const getUser = asyncHandler(async (req, res) => {
  const result = await userService.getUserById(req.params.id);
  res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, result, 'User fetched successfully'));
});

export const createUser = asyncHandler(async (req, res) => {
  const result = await userService.createUser(req.body, req.user._id);
  res
    .status(HTTP_STATUS.CREATED)
    .json(new ApiResponse(HTTP_STATUS.CREATED, result, 'User created successfully'));
});

export const bulkImportUsers = asyncHandler(async (req, res) => {
  const job = await userService.enqueueBulkUserImport(req.body.users, req.user._id);
  res.status(HTTP_STATUS.ACCEPTED).json(
    new ApiResponse(
      HTTP_STATUS.ACCEPTED,
      { ...job, totalRows: req.body.users.length },
      `Bulk user import queued (${req.body.users.length} row(s))`
    )
  );
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await userService.updateUserById(req.params.id, req.body, req.user._id);
  res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, user, 'User updated successfully'));
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await userService.updateUserStatus(req.params.id, req.body.status, req.user._id);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, user, 'User status updated successfully'));
});

export const resetPassword = asyncHandler(async (req, res) => {
  const result = await userService.resetUserPassword(req.params.id, req.user._id);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, result, 'Temporary password generated successfully'));
});

export const deleteUser = asyncHandler(async (req, res) => {
  await userService.deleteUserById(req.params.id, req.user._id);
  res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, null, 'User deleted successfully'));
});
