# OpsCore ERP Admin Platform

Full-stack MERN ERP system built with **React + Tailwind CSS**, **Node.js + Express**, **MongoDB + Mongoose**, **Redis + BullMQ**, **Socket.IO**, and **LiveKit**.

## Core Modules

- **Role-Based Access Control (RBAC)**: Super Admin & Employee User portals with JWT access + HttpOnly refresh token rotation.
- **User & Task Management**: Temporary password onboarding, progress tracking (`0–100%`), attachments, comments, submitted work review (Accept / Reject with reason), and calendar schedule.
- **Attendance & Leave Management**: Daily check-in/out, late arrival tracking, monthly metrics, leave requests, approvals, and CSV exports.
- **Real-Time Communication**: Socket.IO 1-to-1 team messaging, presence indicators, real-time notifications, and activity audit logs.
- **Audio/Video Calls & Group Meetings**: LiveKit audio/video calls, screen sharing, incoming/outgoing/missed call logs, and multi-participant group meetings.
- **Background Jobs (BullMQ + Redis)**: Non-blocking welcome emails, async task/meeting notifications, Excel/PDF report generation, bulk CSV user imports, and scheduled cleanup/reminders.

## Setup

1. Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env` and fill in your MongoDB, Redis, JWT, and LiveKit credentials.
2. Install dependencies & run backend:
   ```bash
   cd backend
   npm install
   npm run dev
   ```
3. Install dependencies & run frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
