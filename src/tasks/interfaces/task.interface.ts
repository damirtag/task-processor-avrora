export interface TaskMessage {
  taskId: string;
  payload: string;
  priority: number;
}

export interface TaskResult {
  taskId: string;
  result: string;
  processedAt: number;
}

export interface TaskMetrics {
  totalTasks: number;
  pendingTasks: number;
  processingTasks: number;
  doneTasks: number;
  failedTasks: number;
  averageProcessingTime: number;
}
