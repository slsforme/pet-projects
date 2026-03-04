import archiver from "archiver";
import { NextFunction, Request, Response } from "express";
import { asyncAPILogger } from "../../config/appConfig";
import { BlacklistedWallet } from "../../db/models/entity";
import BlacklistService from "../services/BlacklistService";
import { BaseController } from "./BaseController";

class BlacklistController extends BaseController<BlacklistedWallet> {
  private blacklistService: BlacklistService;
  
  constructor() {
    const service = new BlacklistService();
    super(service);
    this.blacklistService = service;
  }

  async exportAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const items = await this.service.findAll();
      const json = JSON.stringify(items);

      const archive = archiver('zip', {
        zlib: { level: 9 }
      });

      res.attachment('data.zip');
      res.setHeader('Content-Type', 'application/zip');

      archive.pipe(res);

      archive.append(JSON.stringify(json), { name: 'blacklist.json' });
  
      archive.finalize();
    } catch (error) {
      asyncAPILogger.error(`Error occurred while retrieving ${this.service.getTableName()}: ${error}`);
      res.status(500).json({ 
            entities: [],
            message: 'Error on server occurred'
      });
      next(error);
    }
  }
}

export default BlacklistController;