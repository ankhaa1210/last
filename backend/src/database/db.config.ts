import { DataSourceOptions } from 'typeorm';
import { Task } from '../tasks/task.entity';
import { User } from '../users/user.entity';

/**
 * One place that describes the MySQL connection. It is used by the Nest app
 * (AppModule) and by the TypeORM CLI / seed script (data-source.ts).
 * synchronize is always false - the schema only changes through migrations.
 */
export function buildDbOptions(env: NodeJS.ProcessEnv): DataSourceOptions {
  return {
    type: 'mysql',
    host: env.DB_HOST || 'localhost',
    port: Number(env.DB_PORT || 3306),
    username: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    charset: 'utf8mb4',
    timezone: 'Z',
    entities: [User, Task],
    migrations: [__dirname + '/migrations/*{.ts,.js}'],
    synchronize: false,
  };
}
