import { WhitelistedWallet } from "../../db/models/entity";
import { BaseService } from "./BaseService";

class WhitelistService extends BaseService<WhitelistedWallet> {
    constructor() {
        super(WhitelistedWallet);
    }

    override async findById(accountAddress: string) {
      return await this.repository.findOneBy({ 
        accountAddress: accountAddress 
      });
    }
  
    override async update(accountAddress: string, data: Partial<WhitelistedWallet>) {
      await super.update(accountAddress, data as any);
      return this.findById(accountAddress);
    }

    override async delete(id: string): Promise<WhitelistedWallet | null> {
      const entityToRemove = await this.findById(id);
      if (!entityToRemove) {
        return null;
      }
      
      const result = await this.repository.delete({ accountAddress: id });
      if (result.affected > 0) {
        return entityToRemove;
      }
      
      return null;
    }
}

export default WhitelistService;
