import { HTTP_STATUS } from '../../constants/index.js';
import { ApiResponse, asyncHandler } from '../../utils/index.js';
import * as attendanceService from './attendance.service.js';

export const getMyToday = asyncHandler(async (req, res) => {
  const data = await attendanceService.getMyTodayStatus(req.user._id);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, data, 'Today attendance fetched'));
});

export const checkIn = asyncHandler(async (req, res) => {
  const record = await attendanceService.checkIn(req.user._id, req.body?.notes);
  const message = record.isLate
    ? `Checked in (late by ${record.lateMinutes}m)`
    : 'Checked in successfully';
  res.status(HTTP_STATUS.CREATED).json(new ApiResponse(HTTP_STATUS.CREATED, record, message));
});

export const checkOut = asyncHandler(async (req, res) => {
  const record = await attendanceService.checkOut(req.user._id, req.body?.notes);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, record, 'Checked out successfully'));
});

export const getMyMonthly = asyncHandler(async (req, res) => {
  const data = await attendanceService.getMyMonthlyAttendance(req.user._id, req.query);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, data, 'Monthly attendance fetched'));
});

export const getDaily = asyncHandler(async (req, res) => {
  const data = await attendanceService.getDailyAttendance(req.query);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, data, 'Daily attendance fetched'));
});

export const getMonthlyOverview = asyncHandler(async (req, res) => {
  const data = await attendanceService.getMonthlyAttendanceOverview(req.query);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, data, 'Monthly attendance overview fetched'));
});

export const getLateArrivals = asyncHandler(async (req, res) => {
  const data = await attendanceService.getLateArrivals(req.query);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, data, 'Late arrivals fetched'));
});

export const getReports = asyncHandler(async (req, res) => {
  const data = await attendanceService.getAttendanceReport(req.query);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, data, 'Attendance report generated'));
});

export const createLeave = asyncHandler(async (req, res) => {
  const leave = await attendanceService.createLeaveRequest(req.user._id, req.body);
  res
    .status(HTTP_STATUS.CREATED)
    .json(new ApiResponse(HTTP_STATUS.CREATED, leave, 'Leave request submitted'));
});

export const getMyLeaves = asyncHandler(async (req, res) => {
  const data = await attendanceService.listMyLeaves(req.user._id, req.query);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, data, 'Leave requests fetched'));
});

export const cancelMyLeave = asyncHandler(async (req, res) => {
  const leave = await attendanceService.cancelMyLeave(req.params.id, req.user._id);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, leave, 'Leave request cancelled'));
});

export const getAllLeaves = asyncHandler(async (req, res) => {
  const data = await attendanceService.listLeaves(req.query);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, data, 'All leave requests fetched'));
});

export const reviewLeave = asyncHandler(async (req, res) => {
  const leave = await attendanceService.reviewLeave(req.params.id, req.body, req.user._id);
  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        leave,
        `Leave request ${leave.status}`
      )
    );
});
