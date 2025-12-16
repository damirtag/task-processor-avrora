# Task Processor Microservice

Микросервис для обработки задач с использованием очереди сообщений, кеширования и хранилища.

### Архитектура:

![Диаграма архитектуры](./assets/diagram.png)

### Компоненты:

- API Service: NestJS приложение с REST API
- PostgreSQL: Хранение задач и результатов
- Redis: Кеширование результатов (TTL 1 час)
- NATS JetStream: Очередь сообщений для обработки задач
- Docker Compose: Оркестрация всех сервисов

## Установка и запуск

- требования: docker & docker compose, node.js 20+ (для локальной сборки)

###

#### Запуск через Docker compose:

```bash
git clone https://github.com/damirtag/task-processor-avrora.git
cd task-processor

# запуск всех сервисов
docker-compose up -d

# проверка логов
docker-compose logs -f api

# остановка
docker-compose down
```

#### Примеры запросов:

- Создание задачи (POST /tasks):

  ![Создание задачи](./assets/1.jpg)

- Получение задачи (GET /tasks/:id):

  ![Получение задачи по ID](./assets/3.jpg)

- Просмотр метрик (GET /metrics):

  ![Просмотр метрик](./assets/2.jpg)
