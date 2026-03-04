import { BlacklistedWallet } from '../../db/models/entity';
import BlacklistController from '../controllers/BlacklistController';
import { BaseRouter } from './BaseRouter';

export class BlacklistRouter extends BaseRouter<BlacklistedWallet> {
  private blacklistController: BlacklistController;

  constructor() {
    const controller = new BlacklistController();
    super('/blacklist', controller);
    this.blacklistController = controller;
  }

  protected override initializeRoutes(): void {
    const controller = this.controller as BlacklistController;
    this.router.get('/export', controller.exportAll.bind(controller));
    super.initializeRoutes();
  }
}

