import { BaseEntity, FindOptionsWhere, Repository } from 'typeorm';
import RepositoryManager from '../../db/repositories/repositoryManager';
import IService from './IService';

export abstract class BaseService<T extends BaseEntity> implements IService<T> {
  protected repository: Repository<T>;
  public entityClass: new () => T;

  constructor(entityClass: new () => T) {
    this.entityClass = entityClass;
    this.initializeRepository();
  }

  protected async initializeRepository() {
    this.repository = await RepositoryManager.getRepository(this.entityClass);
  }

  async getTableName(): Promise<string> {
    const metadata = await this.repository.metadata;
    return metadata.tableName;
  }

  async findAll(): Promise<T[]> {
    return await this.repository.find();
  }

  async findById(id: string | number): Promise<T | null> {
    return await this.repository.findOneBy({ 
      id: id 
    } as unknown as FindOptionsWhere<T>);
  }

  async create(data: T): Promise<T> {
    const entity = this.repository.create(data);
    return await this.repository.save(entity);
  }

  async update(id: string | number, data: Partial<T>): Promise<T | null> {
    const result = await this.repository.update(id, data as any);

    if (result.affected === 0) {
      return null; 
    }
    
    return this.findById(id);
  }

  async delete(id: string | number): Promise<T | null> {
    const entityToRemove = await this.findById(id);
    if (!entityToRemove) {
      return null;
    }
    
    const result = await this.repository.delete(id);
    if (result.affected > 0) {
      return entityToRemove;
    }
    
    return null;
  }

}