import {
  Injectable,
  Inject,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
  forwardRef,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { connect, NatsConnection, JetStreamClient, StringCodec, AckPolicy } from 'nats';
import { TasksService } from '../tasks/tasks.service';
import { TaskMessage, TaskResult } from '../tasks/interfaces/task.interface';
import { TaskStatus } from '../tasks/entities/task.entity';

@Injectable()
export class NatsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NatsService.name);
  private connection: NatsConnection;
  private jetstream: JetStreamClient;
  private readonly codec = StringCodec();

  constructor(
    private readonly configService: ConfigService,
    @Inject(forwardRef(() => TasksService))
    private readonly tasksService: TasksService,
  ) {}

  async onModuleInit(): Promise<void> {
    const url = this.configService.get<string>('NATS_URL', 'nats://localhost:4222');

    this.connection = await connect({ servers: url });
    this.logger.log('NATS connected');

    this.jetstream = this.connection.jetstream();

    await this.setupStreams();
    this.startConsumer();
  }

  async onModuleDestroy(): Promise<void> {
    await this.connection.drain();
    this.logger.log('NATS disconnected');
  }

  private async ensureInputConsumer(): Promise<void> {
    const jsm = await this.connection.jetstreamManager();

    try {
      await jsm.consumers.add('TASKS', {
        durable_name: 'input-consumer',
        ack_policy: AckPolicy.Explicit,
        filter_subject: 'tasks-input',
      });

      this.logger.log('Input consumer created');
    } catch (err) {
      if (!err.message?.includes('already exists')) {
        throw err;
      }
    }
  }

  private async setupStreams(): Promise<void> {
    const jsm = await this.connection.jetstreamManager();

    try {
      await jsm.streams.add({
        name: 'TASKS',
        subjects: ['tasks-input', 'tasks-output'],
      });
      this.logger.log('JetStream stream created');
    } catch (err) {
      if (err.message?.includes('already in use')) {
        this.logger.log('JetStream stream already exists');
      } else {
        throw err;
      }
    }
  }

  async publish(subject: string, data: TaskMessage | TaskResult): Promise<void> {
    await this.jetstream.publish(subject, this.codec.encode(JSON.stringify(data)));
  }

  private startConsumer(): void {
    this.consumeInputTasks();
    this.consumeOutputResults();
  }

  private async consumeInputTasks(): Promise<void> {
    await this.ensureInputConsumer();

    const consumer = await this.jetstream.consumers.get('TASKS', 'input-consumer');

    const messages = await consumer.consume();

    (async () => {
      for await (const msg of messages) {
        try {
          const data: TaskMessage = JSON.parse(this.codec.decode(msg.data));

          this.logger.log(`Processing task: ${data.taskId}`);

          await this.tasksService?.updateTaskStatus(data.taskId, TaskStatus.PROCESSING);

          const reversed = data.payload.split('').reverse().join('');
          const result = `${reversed} (length: ${data.payload.length})`;

          await this.publish('tasks-output', {
            taskId: data.taskId,
            result,
            processedAt: Date.now(),
          });

          msg.ack();
        } catch (e) {
          this.logger.error(e.message);
          msg.nak();
        }
      }
    })();
  }

  private async ensureOutputConsumer(): Promise<void> {
    const jsm = await this.connection.jetstreamManager();

    try {
      await jsm.consumers.add('TASKS', {
        durable_name: 'output-consumer',
        ack_policy: AckPolicy.Explicit,
        filter_subject: 'tasks-output',
      });
    } catch (err) {
      if (!err.message?.includes('already exists')) {
        throw err;
      }
    }
  }

  private async consumeOutputResults(): Promise<void> {
    await this.ensureOutputConsumer();

    const consumer = await this.jetstream.consumers.get('TASKS', 'output-consumer');

    const messages = await consumer.consume();

    for await (const msg of messages) {
      try {
        const data: TaskResult = JSON.parse(this.codec.decode(msg.data));

        await this.tasksService?.updateTaskStatus(data.taskId, TaskStatus.DONE, data.result);

        msg.ack();
      } catch (e) {
        this.logger.error(e.message);
        msg.nak();
      }
    }
  }
}
