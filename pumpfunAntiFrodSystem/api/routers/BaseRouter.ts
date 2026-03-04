import { Router } from 'express';
import { BaseEntity } from 'typeorm';
import { BaseController } from '../controllers/BaseController';

export abstract class BaseRouter<T extends BaseEntity> {
  protected router: Router;
  protected controller: BaseController<T>;
  protected path: string;

  constructor(path: string, controller: BaseController<T>) {
    this.router = Router();
    this.controller = controller;
    this.path = path;
    this.initializeRoutes();
  }

  protected initializeRoutes(): void {
    this.router.get('/', this.controller.getAll.bind(this.controller));
    this.router.get('/:id', this.controller.getById.bind(this.controller));
    this.router.post('/', this.controller.create.bind(this.controller));
    this.router.put('/:id', this.controller.update.bind(this.controller));
    this.router.delete('/:id', this.controller.delete.bind(this.controller));
  }

  public getRouter(): Router {
    return this.router;
  }
  
  public getPath(): string {
    return this.path;
  }
}