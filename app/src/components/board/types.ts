export type Task = {
  id: number;
  code: string;
  kind: string;
  title: string;
  assigner: string;
  owner: string;
  dept: string;
  status: string;
  priority: string;
  start_date: string;
  due_date: string;
  next_step: string;
  result_link: string;
  report_note: string;
  review_comment: string;
  requested_at: string;
  reviewed_by: string;
  note: string;
  created_at: string;
  updated_at: string;
  updated_by: string;
};

export type Meeting = {
  id: number;
  date: string;
  attendees: string;
  agenda: string;
  decisions: string;
  created_by: string;
  created_at: string;
};

export type Req = {
  id: number;
  received_at: string;
  channel: string;
  place: string;
  content: string;
  urgency: string;
  route: string;
  dept: string;
  owner: string;
  status: string;
  action: string;
  replied: number;
  created_at: string;
  updated_at: string;
  updated_by: string;
};

export type StudentRequest = {
  id: number;
  name: string;
  student_no: string;
  content: string;
  urgency: string;
  status: string;
  created_at: string;
  handled_at: string;
  handled_by: string;
};

export type Facility = {
  id: number;
  building: string;
  surveyor: string;
  status: string;
  improve_count: number | null;
  external_count: number | null;
  note: string;
  updated_at: string;
  updated_by: string;
};

export type LinkItem = { id: number; category: string; title: string; url: string; note: string };

export type Activity = {
  id: number;
  at: string;
  member: string;
  task_id: number | null;
  action: string;
  detail: string;
};

export type TrashItem = {
  tbl: "tasks" | "meetings" | "requests" | "links";
  id: number;
  label: string;
  deleted_at: string;
  deleted_by: string;
};

export type BoardData = {
  me: string;
  isAdmin: boolean;
  trash: TrashItem[];
  now: string;
  tasks: Task[];
  meetings: Meeting[];
  requests: Req[];
  studentRequests: StudentRequest[];
  facilities: Facility[];
  links: LinkItem[];
  activity: Activity[];
};

export type ModalState =
  | { kind: "task-form"; task?: Partial<Task> }
  | { kind: "task"; id: number }
  | { kind: "meeting"; meeting?: Meeting }
  | { kind: "request"; req?: Req }
  | { kind: "facility"; fac?: Facility }
  | { kind: "link"; link?: LinkItem }
  | null;

export type TabKey =
  | "home"
  | "tasks"
  | "review"
  | "meetings"
  | "requests"
  | "facilities"
  | "weekly"
  | "links"
  | "admin";
