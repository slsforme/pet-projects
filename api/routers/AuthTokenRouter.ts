import { AuthToken } from '../../db/models/entity';
import AuthTokenController from '../controllers/AuthTokensController';
import { BaseRouter } from './BaseRouter';

export class AuthTokenRouter extends BaseRouter<AuthToken> {
  private authTokenController: AuthTokenController;

  constructor() {
    const controller = new AuthTokenController();
    super('/tokens', controller);
    this.authTokenController = controller;
  }
}

