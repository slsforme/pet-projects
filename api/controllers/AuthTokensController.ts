import { AuthToken } from "../../db/models/entity";
import AuthTokenService from "../services/AuthTokenService";
import { BaseController } from "./BaseController";

class AuthTokenController extends BaseController<AuthToken> {
  private authTokenService: AuthTokenService;
  
  constructor() {
    const service = new AuthTokenService();
    super(service);
    this.authTokenService = service;
  }
}

export default AuthTokenController;