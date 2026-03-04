import { AppDataSource } from '../../config/appConfig';
import { BaseEntity, DataSource, EntityTarget, Repository } from 'typeorm';

class RepositoryManager {
  static readonly appDataSource: DataSource = AppDataSource;

  static async getRepository<T extends BaseEntity>(
    entityClass: EntityTarget<T>,
  ): Promise<Repository<T>> {
    return this.appDataSource.getRepository(entityClass);
  }
}

export default RepositoryManager;
