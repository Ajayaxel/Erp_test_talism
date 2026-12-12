import { HTTP_STATUS } from '../../constants/index.js';
import { ApiResponse, asyncHandler } from '../../utils/index.js';
import * as meetingService from './meeting.service.js';

export const create = asyncHandler(async (req, res) => {
  const meeting = await meetingService.createMeeting(req.user, req.body);
  res
    .status(HTTP_STATUS.CREATED)
    .json(new ApiResponse(HTTP_STATUS.CREATED, meeting, 'Group meeting created'));
});

export const list = asyncHandler(async (req, res) => {
  const result = await meetingService.listMeetings(req.user, req.query);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, result, 'Meetings fetched successfully'));
});

export const getOne = asyncHandler(async (req, res) => {
  const meeting = await meetingService.getMeetingById(req.params.meetingId, req.user);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, meeting, 'Meeting fetched successfully'));
});

export const join = asyncHandler(async (req, res) => {
  const result = await meetingService.joinMeeting(req.params.meetingId, req.user);
  res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, result, 'Joined meeting'));
});

export const getToken = asyncHandler(async (req, res) => {
  const livekit = await meetingService.generateMeetingToken(req.params.meetingId, req.user);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, livekit, 'Meeting token generated'));
});

export const leave = asyncHandler(async (req, res) => {
  const meeting = await meetingService.leaveMeeting(req.params.meetingId, req.user);
  res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, meeting, 'Left meeting'));
});

export const end = asyncHandler(async (req, res) => {
  const meeting = await meetingService.endMeetingForAll(req.params.meetingId, req.user);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, meeting, 'Meeting ended for all participants'));
});
