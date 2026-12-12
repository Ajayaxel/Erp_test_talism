import fs from 'fs';
import path from 'path';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import {
  ACTIVITY_ACTIONS,
  ACTIVITY_ENTITIES,
  NOTIFICATION_TYPES,
} from '../../constants/index.js';
import { ensureUploadSubdir } from '../../middlewares/index.js';
import { recordActivity } from '../activityLogs/activityLog.service.js';
import { createNotificationsForUsers } from '../notifications/notification.service.js';
import { getAnalyticsReport } from './report.service.js';

const styleHeaderRow = (row) => {
  row.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  row.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF158C9B' },
  };
};

const writeExcelReport = async (reportData, filePath) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'OpsCore ERP';
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet('Overview Summary');
  summarySheet.columns = [
    { header: 'Metric', key: 'metric', width: 28 },
    { header: 'Value', key: 'value', width: 20 },
  ];
  styleHeaderRow(summarySheet.getRow(1));
  const summary = reportData.summary || {};
  summarySheet.addRows([
    { metric: 'Total Tasks', value: summary.totalTasks ?? 0 },
    { metric: 'Completed Tasks', value: summary.completedTasks ?? 0 },
    { metric: 'In Progress Tasks', value: summary.inProgressTasks ?? 0 },
    { metric: 'Pending Tasks', value: summary.pendingTasks ?? 0 },
    { metric: 'Overdue Tasks', value: summary.overdueTasks ?? 0 },
    { metric: 'Completion Rate (%)', value: summary.completionRate ?? 0 },
    { metric: 'Active Employees', value: summary.activeEmployees ?? 0 },
  ]);

  const empSheet = workbook.addWorksheet('Employee Performance');
  empSheet.columns = [
    { header: 'Employee', key: 'name', width: 24 },
    { header: 'Email', key: 'email', width: 28 },
    { header: 'Department', key: 'department', width: 18 },
    { header: 'Assigned', key: 'totalAssigned', width: 12 },
    { header: 'Completed', key: 'completed', width: 12 },
    { header: 'In Progress', key: 'inProgress', width: 12 },
    { header: 'Pending', key: 'pending', width: 12 },
    { header: 'Overdue', key: 'overdue', width: 12 },
    { header: 'Completion Rate (%)', key: 'completionRate', width: 20 },
  ];
  styleHeaderRow(empSheet.getRow(1));
  (reportData.employeePerformance || []).forEach((row) => {
    empSheet.addRow({
      name: row.user?.name || 'User',
      email: row.user?.email || '',
      department: row.user?.department || 'Operations',
      totalAssigned: row.totalAssigned,
      completed: row.completed,
      inProgress: row.inProgress,
      pending: row.pending,
      overdue: row.overdue,
      completionRate: row.completionRate,
    });
  });

  const deptSheet = workbook.addWorksheet('Department Reports');
  deptSheet.columns = [
    { header: 'Department', key: 'department', width: 22 },
    { header: 'Staff Count', key: 'staffCount', width: 14 },
    { header: 'Total Tasks', key: 'totalTasks', width: 14 },
    { header: 'Completed', key: 'completedTasks', width: 14 },
    { header: 'Pending', key: 'pendingTasks', width: 14 },
    { header: 'Overdue', key: 'overdueTasks', width: 14 },
    { header: 'Completion Rate (%)', key: 'completionRate', width: 20 },
  ];
  styleHeaderRow(deptSheet.getRow(1));
  deptSheet.addRows(reportData.departmentReport || []);

  const monthlySheet = workbook.addWorksheet('Monthly Productivity');
  monthlySheet.columns = [
    { header: 'Month', key: 'label', width: 20 },
    { header: 'Created', key: 'created', width: 14 },
    { header: 'Completed', key: 'completed', width: 14 },
    { header: 'Completion Rate (%)', key: 'completionRate', width: 20 },
  ];
  styleHeaderRow(monthlySheet.getRow(1));
  monthlySheet.addRows(reportData.monthlyProductivity || []);

  await workbook.xlsx.writeFile(filePath);
};

const writePdfReport = (reportData, filePath, filters = {}) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    doc.fontSize(18).fillColor('#158C9B').text('OpsCore ERP — Analytics Report');
    doc
      .fontSize(10)
      .fillColor('#6b7280')
      .text(
        `Generated: ${new Date().toLocaleString()}  |  Department: ${
          filters.department || 'All'
        }  |  Range: ${filters.startDate || 'Start'} to ${filters.endDate || 'Present'}`
      );
    doc.moveDown(1);

    const summary = reportData.summary || {};
    doc.fontSize(13).fillColor('#111827').text('Executive Summary');
    doc.moveDown(0.3);
    doc
      .fontSize(10)
      .fillColor('#374151')
      .text(
        `Total Tasks: ${summary.totalTasks ?? 0}   |   Completed: ${
          summary.completedTasks ?? 0
        }   |   In Progress: ${summary.inProgressTasks ?? 0}   |   Pending: ${
          summary.pendingTasks ?? 0
        }   |   Overdue: ${summary.overdueTasks ?? 0}   |   Completion Rate: ${
          summary.completionRate ?? 0
        }%`
      );
    doc.moveDown(1);

    doc.fontSize(13).fillColor('#111827').text('Employee Performance');
    doc.moveDown(0.4);
    const employees = reportData.employeePerformance || [];
    if (employees.length === 0) {
      doc.fontSize(10).fillColor('#6b7280').text('No active employee metrics for selected filters.');
    } else {
      employees.forEach((emp) => {
        doc
          .fontSize(10)
          .fillColor('#1f2937')
          .text(
            `• ${emp.user?.name || 'User'} (${emp.user?.department || 'Operations'}) — Assigned: ${
              emp.totalAssigned
            }, Completed: ${emp.completed}, Pending: ${emp.pending}, Overdue: ${
              emp.overdue
            }, Rate: ${emp.completionRate}%`
          );
      });
    }
    doc.moveDown(1);

    doc.fontSize(13).fillColor('#111827').text('Department Breakdown');
    doc.moveDown(0.4);
    (reportData.departmentReport || []).forEach((dept) => {
      doc
        .fontSize(10)
        .fillColor('#1f2937')
        .text(
          `• ${dept.department} (${dept.staffCount} staff) — Total: ${dept.totalTasks}, Completed: ${dept.completedTasks}, Pending: ${dept.pendingTasks}, Overdue: ${dept.overdueTasks}, Rate: ${dept.completionRate}%`
        );
    });

    doc.end();
    stream.on('finish', resolve);
    stream.on('error', reject);
  });

export const processReportExportJob = async (job) => {
  const { format = 'excel', filters = {}, requestedBy = null } = job.data || {};
  await job.updateProgress?.(15);

  const reportData = await getAnalyticsReport(filters);
  await job.updateProgress?.(55);

  const reportsDir = ensureUploadSubdir('reports');
  const ext = format === 'pdf' ? 'pdf' : 'xlsx';
  const filename = `erp-analytics-${Date.now()}.${ext}`;
  const filePath = path.join(reportsDir, filename);
  const fileUrl = `/uploads/reports/${filename}`;

  if (format === 'pdf') {
    await writePdfReport(reportData, filePath, filters);
  } else {
    await writeExcelReport(reportData, filePath);
  }
  await job.updateProgress?.(90);

  const sideEffects = [];
  if (requestedBy) {
    sideEffects.push(
      recordActivity({
        actorId: requestedBy,
        action: ACTIVITY_ACTIONS.REPORT_GENERATED,
        entityType: ACTIVITY_ENTITIES.SETTINGS,
        entityId: null,
        description: `Generated ${ext.toUpperCase()} analytics report (${filename})`,
        metadata: { format, fileUrl, filters },
      }),
      createNotificationsForUsers({
        recipientIds: [requestedBy],
        senderId: requestedBy,
        type: NOTIFICATION_TYPES.ANNOUNCEMENT,
        title: `${ext.toUpperCase()} report is ready`,
        message: `Your background analytics report (${filename}) finished generating.`,
        entityType: 'report',
      })
    );
  }

  await Promise.all(sideEffects);
  await job.updateProgress?.(100);

  return {
    format,
    filename,
    fileUrl,
    generatedAt: new Date().toISOString(),
  };
};
