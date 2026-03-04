// src/controllers/BaseController.ts
import { DefaultResponse, EntitiesGetResponse, EntityDeleteResponse, EntityGetResponse, EntityPostResponse, EntityPutResponse } from 'api/types';
import { NextFunction, Request, Response } from 'express';
import { BaseEntity } from 'typeorm';
import { asyncAPILogger } from '../../config/appConfig';
import { BaseService } from '../services/BaseService';
import IController from './IController';

export abstract class BaseController<T extends BaseEntity> implements IController {
  protected service: BaseService<T>;

  constructor(service: BaseService<T>) {
    this.service = service;
  }

  async getAll(req: Request, res: Response<EntitiesGetResponse<T> | DefaultResponse>, next: NextFunction): Promise<void> {
    try {
      const items = await this.service.findAll();

      res.status(200).json({
        entities: items,
        message: ''
      });

    } catch (error) {
      asyncAPILogger.error(`Error occurred while retrieving ${this.service.getTableName()}: ${error}`);
      res.status(500).json({ 
            message: 'Error on server occurred'
      });
      next(error);
    }
  }

  async getById(req: Request, res: Response<EntityGetResponse<T> | DefaultResponse>, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id;
      const item = await this.service.findById(id);
      
      if (!item) {
        res.status(404).json({
            message: 'Resource not found'
        });
        return;
      }
      
      res.status(200).json({
          entity: item,
          message: ''
      });
    } catch (error) {
        asyncAPILogger.error(`Error occurred while retrieving ${this.service.getTableName()}: ${error}`);
        res.status(500).json({ 
            message: 'Error on server occurred'
        });
        next(error);
    }
  }

  async create(req: Request, res: Response<EntityPostResponse<T> | DefaultResponse>, next: NextFunction): Promise<void> {
    try {
      const data = req.body;
      const entityInstance = new (this.service.entityClass as any)();
      Object.assign(entityInstance, data);

      const newItem = await this.service.create(data);
      
      res.status(201).json({
        entity: newItem,
        message: ''
      });
    } catch (error) {
        asyncAPILogger.error(`Error occurred while retrieving ${this.service.getTableName()}: ${error}`);
        res.status(500).json({ 
                message: 'Error on server occurred'
        });
        next(error);
    }
  }

  async update(req: Request, res: Response<EntityPutResponse<T> | DefaultResponse>, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id;
      const data = req.body;
      
      const entityInstance = new (this.service.entityClass as any)();
      Object.assign(entityInstance, data);
      entityInstance.id = id;
      const updatedItem = await this.service.update(id, entityInstance);
      
      if (!updatedItem) {
        res.status(404).json({ 
            message: 'Resource not found'
        });
        return;
      }
      
      res.status(200).json({
        entity: updatedItem,
        message: ''
      });
    } catch (error) {
      res.status(500).json({ 
            message: 'Error on server occurred'
    });
      next(error);
    }
  }

  async delete(req: Request, res: Response<EntityDeleteResponse<T> | DefaultResponse>, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id;
      const result = await this.service.delete(id);
      
      if (!result) {
        res.status(404).json({
            message: 'Resource not found'
        });
        return;
      }
      
      res.status(200).send({
            entity: result,
            message: ''
      });
    } catch (error) {
        res.status(500).json({ 
            message: 'Error on server occurred'
        });
        next(error);
    }
  }
}