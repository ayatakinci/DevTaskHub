/**
 * Type declarations for Module Federation remotes.
 * Without these, TypeScript complains about unknown module specifiers.
 */
declare module 'partnerPortal/TaskList' {
  import type { PartnerTask } from '../../../partner-portal/src/components/TaskList';

  interface TaskListProps {
    projectId: string;
    accessToken: string;
    onTaskClick?: (task: PartnerTask) => void;
    apiBaseUrl?: string;
  }

  const TaskList: React.ComponentType<TaskListProps>;
  export default TaskList;
}
