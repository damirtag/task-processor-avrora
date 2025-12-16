import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Task, TaskStatus } from './entities/task.entity';
import { CreateTaskDto } from './dto/create-task.dto';
import { RedisService } from '../redis/redis.service';
import { NatsService } from '../nats/nats.service';
import { TaskMessage, TaskMetrics } from './interfaces/task.interface';

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  constructor(
    @InjectRepository(Task)
    private readonly taskRepository: Repository<Task>,
    private readonly redisService: RedisService,
    private readonly natsService: NatsService,
  ) {}

  async create(createTaskDto: CreateTaskDto): Promise<Task> {
    const task = this.taskRepository.create({
      payload: createTaskDto.payload,
      priority: createTaskDto.priority,
      status: TaskStatus.PENDING,
    });

    const savedTask = await this.taskRepository.save(task);
    this.logger.log(`Task created: ${savedTask.id}`);

    const message: TaskMessage = {
      taskId: savedTask.id,
      payload: savedTask.payload,
      priority: savedTask.priority,
    };

    await this.natsService.publish('tasks-input', message);
    this.logger.log(`Task published to NATS: ${savedTask.id}`);

    return savedTask;
  }

  async findOne(id: string): Promise<Task> {
    const cacheKey = `task:result:${id}`;
    const cachedResult = await this.redisService.get(cacheKey);

    if (cachedResult) {
      this.logger.log(`Task found in cache: ${id}`);
      return JSON.parse(cachedResult);
    }

    const task = await this.taskRepository.findOne({ where: { id } });

    if (!task) {
      throw new NotFoundException(`Task with ID ${id} not found`);
    }

    if (task.status === TaskStatus.DONE) {
      await this.redisService.set(cacheKey, JSON.stringify(task), 3600);
      this.logger.log(`Task cached: ${id}`);
    }

    return task;
  }

  async updateTaskStatus(taskId: string, status: TaskStatus, result?: string): Promise<void> {
    const updateData: Partial<Task> = { status };
    if (result !== undefined) {
      updateData.result = result;
    }

    await this.taskRepository.update(taskId, updateData);
    this.logger.log(`Task updated: ${taskId}, status: ${status}`);
  }

  async getMetrics(): Promise<TaskMetrics> {
    const [totalTasks, pendingTasks, processingTasks, doneTasks, failedTasks] = await Promise.all([
      this.taskRepository.count(),
      this.taskRepository.count({ where: { status: TaskStatus.PENDING } }),
      this.taskRepository.count({ where: { status: TaskStatus.PROCESSING } }),
      this.taskRepository.count({ where: { status: TaskStatus.DONE } }),
      this.taskRepository.count({ where: { status: TaskStatus.FAILED } }),
    ]);

    const completedTasks = await this.taskRepository.find({
      where: { status: TaskStatus.DONE },
      select: ['createdAt', 'updatedAt'],
    });

    let averageProcessingTime = 0;
    if (completedTasks.length > 0) {
      const totalTime = completedTasks.reduce((sum, task) => {
        return sum + (task.updatedAt.getTime() - task.createdAt.getTime());
      }, 0);
      averageProcessingTime = totalTime / completedTasks.length;
    }

    return {
      totalTasks,
      pendingTasks,
      processingTasks,
      doneTasks,
      failedTasks,
      averageProcessingTime: Math.round(averageProcessingTime),
    };
  }
}
