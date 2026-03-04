import { WhitelistedWallet } from '../../db/models/entity';
import WhitelistController from '../controllers/WhitelistController';
import { BaseRouter } from './BaseRouter';

export class WhitelistRouter extends BaseRouter<WhitelistedWallet> {
  private whitelistController: WhitelistController;

  constructor() {
    const controller = new WhitelistController();
    super('/whitelist', controller);
    this.whitelistController = controller;
  }

  protected override initializeRoutes(): void {
    const controller = this.controller as WhitelistController;
    this.router.get('/export', controller.exportAll.bind(controller));
    super.initializeRoutes();
  }
}

