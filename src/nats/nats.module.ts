import { forwardRef, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NatsService } from './nats.service';
import { TasksModule } from '../tasks/tasks.module';

@Module({
  imports: [ConfigModule, forwardRef(() => TasksModule)],
  providers: [NatsService],
  exports: [NatsService],
})
export class NatsModule {}
