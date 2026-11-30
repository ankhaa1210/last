import 'dotenv/config';
import { DataSource } from 'typeorm';
import { buildDbOptions } from './db.config';

// Used by the TypeORM CLI (npm run migration:run) and the seed script.
export default new DataSource(buildDbOptions(process.env));
