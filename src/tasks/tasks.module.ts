import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { Task } from './entities/task.entity';
import { RedisModule } from '../redis/redis.module';
import { NatsModule } from '../nats/nats.module';

@Module({
  imports: [TypeOrmModule.forFeature([Task]), RedisModule, forwardRef(() => NatsModule)],
  controllers: [TasksController],
  providers: [TasksService],
  exports: [TasksService],
})
export class TasksModule {}
