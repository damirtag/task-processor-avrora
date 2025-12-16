import { Controller, Get } from '@nestjs/common';
import { TasksService } from '../tasks/tasks.service';
import { TaskMetrics } from '../tasks/interfaces/task.interface';

@Controller('metrics')
export class MetricsController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  async getMetrics(): Promise<TaskMetrics> {
    return this.tasksService.getMetrics();
  }
}
