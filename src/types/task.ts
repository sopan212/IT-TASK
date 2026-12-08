export type ActivityType =
  | 'Incident'
  | 'Service Request'
  | 'Preventive Maintenance'
  | 'Change / Project'
  | 'Asset & Vendor';

export type TechnicalCategory =
  | 'Classroom & AV'
  | 'Network & Wi-Fi'
  | 'Hardware & Workstation'
  | 'Software & Academic Apps'
  | 'Account & SSO'
  | 'Event & Seminar Support';

export type TaskPriority = 'Critical' | 'High' | 'Medium' | 'Low';

export type TaskStatus =
  | 'Open'
  | 'In Progress'
  | 'Pending'
  | 'Resolved'
  | 'Closed';

export interface ITTask {
  id: string;
  ticketCode: string;
  taskDate: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM for monthly query & Excel report
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  durationMinutes: number;
  title: string;
  description: string;
  activityType: ActivityType;
  category: TechnicalCategory;
  location: string;
  requesterName: string;
  requesterUnit: string;
  priority: TaskPriority;
  status: TaskStatus;
  resolutionNotes: string;
  rootCause: string;
  assetTag: string;
  assetId?: string;
  vendorNotes: string;
  completionPhoto?: string;
  completionPhotoName?: string;
  photoId?: string;
  photoThumb?: string;
  createdByEmail: string;
  createdAt?: number;
  updatedAt?: number;
}

export type ITTaskInput = Omit<ITTask, 'id' | 'createdAt' | 'updatedAt'>;

export interface TaskPresetTemplate {
  id: string;
  label: string;
  title: string;
  activityType: ActivityType;
  category: TechnicalCategory;
  priority: TaskPriority;
  defaultDuration: number;
  location: string;
  description: string;
  resolutionNotes: string;
}
