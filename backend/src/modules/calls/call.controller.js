import { HTTP_STATUS } from '../../constants/index.js';
import { ApiResponse, asyncHandler } from '../../utils/index.js';
import * as callService from './call.service.js';

export const getDirectory = asyncHandler(async (req, res) => {
  const users = await callService.listDirectory(req.user._id, req.query);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, users, 'Employee directory fetched'));
});

export const initiate = asyncHandler(async (req, res) => {
  const result = await callService.initiateCall(req.user, req.body);
  const statusCode = result.busy ? HTTP_STATUS.CONFLICT : HTTP_STATUS.CREATED;
  const message = result.busy
    ? 'Recipient is currently on another call'
    : 'Call initiated successfully';
  res.status(statusCode).json(new ApiResponse(statusCode, result, message));
});

export const accept = asyncHandler(async (req, res) => {
  const result = await callService.acceptCall(req.params.callId, req.user);
  res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, result, 'Call accepted'));
});

export const reject = asyncHandler(async (req, res) => {
  const call = await callService.rejectCall(
    req.params.callId,
    req.user,
    req.body?.reason
  );
  res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, { call }, 'Call rejected'));
});

export const end = asyncHandler(async (req, res) => {
  const call = await callService.endCall(req.params.callId, req.user, req.body || {});
  res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, { call }, 'Call ended'));
});

export const getToken = asyncHandler(async (req, res) => {
  const livekit = await callService.generateCallToken(req.params.callId, req.user);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, livekit, 'Call token generated'));
});

export const getHistory = asyncHandler(async (req, res) => {
  const result = await callService.getCallHistory(req.user._id, req.query);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, result, 'Call history fetched'));
});

export const getMissed = asyncHandler(async (req, res) => {
  const result = await callService.getMissedCalls(req.user._id, req.query);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, result, 'Missed calls fetched'));
});

export const getCallDetails = asyncHandler(async (req, res) => {
  const call = await callService.getCallById(req.params.callId, req.user._id);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, call, 'Call details fetched'));
});
