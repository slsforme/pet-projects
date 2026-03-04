import archiver from "archiver";
import { NextFunction, Request, Response } from "express";
import { asyncAPILogger } from "../../config/appConfig";
import { WhitelistedWallet } from "../../db/models/entity";
import WhitelistService from "../services/WhitelistService";
import { BaseController } from "./BaseController";

class WhitelistController extends BaseController<WhitelistedWallet> {
  private whitelistService: WhitelistService;
  
  constructor() {
    const service = new WhitelistService();
    super(service);
    this.whitelistService = service;
  }

  async exportAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const items = await this.service.findAll();
      const json = JSON.stringify(items);

      const archive = archiver('zip', {
        zlib: { level: 5 }
      });

      res.attachment('data.zip');
      res.setHeader('Content-Type', 'application/zip');

      archive.pipe(res);

      archive.append(JSON.stringify(json), { name: 'whitelist.json' });
  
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

export default WhitelistController;