import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TasksModule } from './tasks/tasks.module';
import { RedisModule } from './redis/redis.module';
import { NatsModule } from './nats/nats.module';
import { MetricsController } from './metrics/metrics.controller';
import { Task } from './tasks/entities/task.entity';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('DATABASE_HOST', 'localhost'),
        port: config.get<number>('DATABASE_PORT', 5432),
        username: config.get<string>('DATABASE_USER', 'taskuser'),
        password: config.get<string>('DATABASE_PASSWORD', 'taskpass'),
        database: config.get<string>('DATABASE_NAME', 'taskdb'),
        entities: [Task],
        synchronize: true,
      }),
    }),
    TasksModule,
    RedisModule,
    NatsModule,
  ],
  controllers: [MetricsController],
})
export class AppModule {}
