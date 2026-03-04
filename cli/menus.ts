import { confirm, select } from '@inquirer/prompts';
import { bold, underline } from "colorette";
import figlet from 'figlet';

import AuthTokenManager from '../api/managers/authTokenManager';
import { AuthToken } from '../db/models/entity';
import DockerContainerManager from './docker/manager';
import { createNewExpirationDate, getReadableDate } from './utils/datetime';
import { bulkDeleteRequest, bulkGetRequest, exportRequest, singleCreateRequest, singleDeleteRequest, singleGetRequest, singleUpdateRequest } from './utils/requests';
import { exit, inputData, paginateAuthTokens, sleep, validateInput, validateSolanaAddressInput, validDaysInput } from './utils/ui';

const PASSWORD = "password123";

class AuthTokensMenu {
    static readonly nonDigitRegex: RegExp = /\D/;
    static readonly IPv4Regex: RegExp = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;1

    static async getBackToAuthTokenMenu(){
        console.clear();
        await this.mainMenu();
    }
    
    static async createAuthTokenSubMenu() {
      console.clear();
      const option: string = await select({
        message: 'Select an option.',
        choices: [
          {
            name: '30 Days',
            value: '30',
            description: 'Creates token with 30 Days Expiration Time.',
          },
          {
            name: '90 Days',
            value: '90',
            description: 'Creates token with 90 Days Expiration Time.',
          },
          {
            name: '360 Days',
            value: '360',
            description: 'Creates token with 1 Year (360 Days) Expiration Time.',
          },
          {
            name: 'Lifetime',
            value: '100000',
            description: 'Creates token with Unlimited Expiration Time.',
          },
          {
            name: 'Get Back to Main Menu',
            value: 'main-menu',
            description: 'Moves you back to Main Menu.',
          },
        ],
      });

      await this.createAuthToken(option);
    }
    
    static async manageAuthTokenSubMenu(){
      const discordID: string = await validateInput("Enter Discord ID: ", this.nonDigitRegex, "Invalid Discord ID. It should contain only numbers. Try Again.");
      
      const response = await singleGetRequest<AuthToken>("tokens", discordID);

      if (response.entity) {
        const authToken = response.entity;

          console.log(bold(`Current token is ${authToken.token}. Current Expiration Date is: ${getReadableDate(new Date(authToken.expirationDate))} Current Whitelisted IP: ${authToken.ip}`));
          const updatingOption = await select({
            message: 'Select an option.',
            choices: [
              {
                name: 'Add Days To User',
                value: 'add-days',
                description: 'Moves you to panel for Adding Days to Current User.',
              },
              {
                name: 'Delete Days From User',
                value: 'remove-days',
                description: 'Moves you to panel for Deleting Days from Current User.',
              },
              {
                name: 'Delete Current Auth Token From System',
                value: 'delete-token',
                description: 'Deleting current Auth Token from system.',
              },
              {
                name: 'Change Whitelisted IP of current Auth Token',
                value: 'change-ip',
                description: 'Moves you to panel for updating Whitelisted IP for Current User.',
              },
              {
                name: 'Get Back to Auth Tokens Menu',
                value: 'auth-tokens-menu',
                description: 'Moves you back to Auth Tokens Menu.',
              },
              {
                name: 'Get Back to Main Menu',
                value: 'main-menu',
                description: 'Moves you back to Main Menu.',
              },
              {
                name: 'Exit',
                value: 'exit',
                description: 'Exit from CLI.',
              },
            ],
          });
  
          switch (updatingOption) {
  
            case 'add-days':
                await this.updateAuthTokenExpirationDate(authToken, discordID, false);
  
            case 'remove-days':
                await this.updateAuthTokenExpirationDate(authToken, discordID, true);

            case 'change-ip':
              try {
                const ip: string = await validateInput("Enter IP for Whitelist (example: 127.0.0.1) ", this.IPv4Regex, "Invalid IPv4. Try Again.");

                const authTokenWithUpdatedIp = authToken;
                authTokenWithUpdatedIp.ip = ip;
                
                const result = await this.updateAuthToken(authTokenWithUpdatedIp, discordID);

                console.log(bold(result));

                await sleep(3000);
                
                await this.getBackToAuthTokenMenu();
              } catch (error) {
                console.log(`Error occurred: ${error}`);

                await sleep(5000);
        
                await this.getBackToAuthTokenMenu();
              }

            case 'delete-token':
              try {
                const toContinue = await confirm({ message: `You sure you want to delete this token? (Token ${authToken.token} with Discord ID: ${authToken.discordID}` });
              
                if (toContinue){
                  const result = await this.deleteAuthToken(discordID);
  
                  console.log(bold(result));
  
                  await this.getBackToAuthTokenMenu();
                } else {
                  await this.getBackToAuthTokenMenu();
                }
              } catch (error) {
                console.log(`Error occurred: ${error}`);

                await sleep(5000);
        
                await this.getBackToAuthTokenMenu();
              }
            case 'auth-tokens-menu':
              await this.getBackToAuthTokenMenu();
  
            case 'main-menu':
              await MainMenu.getBackToMainMenu();
  
            case 'exit':
              exit();
          }

      } else {
        console.log(bold(response.message) + ' - Try Again Later.');
        await this.getBackToAuthTokenMenu();
      }    
    }
    
    static async mainMenu() {
      const authOption = await select({
        message: 'Select an option.',
        choices: [
          {
            name: 'Create Auth Token',
            value: 'create-auth',
            description: 'Moves you to Creating Auth Tokens Panel.',
          },
          {
            name: 'Manage Auth Token',
            value: 'manage-auth',
            description: 'Moves you to Existing Auth Token management panel.',
          },
          {
            name: 'Show All Auth Tokens',
            value: 'show-auth',
            description: 'Outputs all existing Auth Tokens in System.',
          },
          {
            name: 'Get Back to Main Menu',
            value: 'main-menu',
            description: 'Moves you back to Main Menu.',
          },
          {
            name: 'Exit',
            value: 'exit',
            description: 'Exit from CLI.',
          },
        ],
      });
    
      switch (authOption){
    
        case 'create-auth':
          await this.createAuthTokenSubMenu();
        
        case 'manage-auth':
          await this.manageAuthTokenSubMenu();  
    
        case 'show-auth':
          await this.showAuthTokens();
          
        case 'main-menu':
          await MainMenu.getBackToMainMenu();
    
        case 'exit':
          exit();
      }
    }

    static async createAuthToken(option: string) {
        try {
            if (option === 'main-menu') await this.getBackToAuthTokenMenu(); 
        
            const discordID: string = await validateInput("Enter Discord ID: ", this.nonDigitRegex, "Invalid Discord ID. It should contain only numbers. Try Again.");
            const ip: string = await validateInput("Enter IP for Whitelist (example: 127.0.0.1) ", this.IPv4Regex, "Invalid IPv4. Try Again.");
            const expirationDate: Date = await AuthTokenManager.generateDate(Number(option));
            const generatedToken: string = await AuthTokenManager.generateToken(discordID);  
            
            type AuthTokenData = Pick<AuthToken, 'discordID' | 'token' | 'expirationDate' | 'ip'>;

            const body: AuthTokenData = {
                discordID,
                token: generatedToken,
                expirationDate,
                ip
            };
            
            const result: string = await singleCreateRequest(body, "tokens");
            console.log(bold(result));

            await sleep(3000);

            await this.getBackToAuthTokenMenu();

        } catch (error) {
            console.error(`Error occurred while creating new Auth Token: ${error}`);
            await this.getBackToAuthTokenMenu();
        }
       
    }

    static async updateAuthTokenExpirationDate(authToken: AuthToken, discordID: string, toDecrease: boolean) {
      try {
        let days: number = 0;
  
        if (toDecrease) {
          days = (await validDaysInput()) * -1;
        } else {
          days = (await validDaysInput());
        }
  
        const newExpirationDecreasedDate = createNewExpirationDate(new Date(authToken.expirationDate), days);
  
        const authTokenWithUpdatedExpirationDate = authToken;
        authTokenWithUpdatedExpirationDate.expirationDate = newExpirationDecreasedDate;
        
        const descreasedTokenResult = await this.updateAuthToken(authTokenWithUpdatedExpirationDate, discordID);
  
        console.log(bold(descreasedTokenResult) + ` Current expiration Date is ${getReadableDate(newExpirationDecreasedDate)}`);
  
        await sleep(3000);
  
        await this.getBackToAuthTokenMenu();
      } catch (error) {
        console.log(`Error occurred: ${error}`);

        await sleep(5000);

        await this.getBackToAuthTokenMenu();
        
      }
    }

    static async updateAuthToken(body: any, discordID: string): Promise<string> {
      return await singleUpdateRequest(body, "tokens", discordID);
    }

    static async deleteAuthToken(arg: string) {
      return await singleDeleteRequest("tokens", arg);
    }

    static async showAuthTokens() {
        try {
            const password = await inputData(`Enter password to look at all Auth Tokens: `);

            if (password === PASSWORD) {
              const authTokens: AuthToken[] = await bulkGetRequest<AuthToken>("tokens");

              if (authTokens.length > 0) {
                  await paginateAuthTokens(authTokens);

              } else {
                  console.log(bold('There are no Auth Tokens in Database.'))
                  await sleep(3000);
                  await this.getBackToAuthTokenMenu();
              }
            } else {
              console.log(bold(`Password is incorrect. Try again later.`));
              await sleep(3000);
              await this.getBackToAuthTokenMenu();
            }
        } catch (error) {
            console.error(`Error occurred while retrieving all Auth Tokens: ${error}`);
            await sleep(3000);
            await this.getBackToAuthTokenMenu();
        }
    }
}

class WalletsMenu {
    static async getBackToWalletsMenu() {
          console.clear();
          await this.mainMenu();
      }

    static async mainMenu(){
        console.clear();

        const option = await select({
          message: 'Select an option.',
          choices: [
            {
              name: 'Export Blacklist & Whitelist',
              value: 'export-blacklist-and-whitelist',
              description: 'Exporting Blacklist & Whitelist Data to /exported-data path.',
            },
            {
              name: 'Delete Single Address from Whitelist',
              value: 'flush-single-whitelist',
              description: 'Deleted Provided Whitelist Address from Database.',
            },
            {
              name: 'Delete Single Address from Blacklist',
              value: 'flush-single-blacklist',
              description: 'Deleted Provided Blacklist Address from Database.',
            },
            {
                name: 'Flush Whitelist',
                value: 'flush-whitelist',
                description: 'Deletes all data from Whitelist.',
            },
            {
                name: 'Flush Blacklist',
                value: 'flush-blacklist',
                description: 'Deletes all data from Blacklist.',
            },
            {
              name: 'Get Back to Main Menu',
              value: 'main-menu',
              description: 'Moves you back to Main Menu.',
            },
            {
              name: 'Exit',
              value: 'exit',
              description: 'Exit from CLI.',
            },
          ],
        });
      
        switch (option) {
          case 'export-blacklist-and-whitelist':
              await this.exportWallets();
        
          case 'flush-single-whitelist':
              await this.flushSingleEntity("whitelist")

          case 'flush-single-blacklist':
              await this.flushSingleEntity("blacklist")

          case 'flush-whitelist':
              await this.flushWholeTable("whitelist");    

          case 'flush-blacklist':
              await this.flushWholeTable("blacklist");    
            
          case 'main-menu':
            await MainMenu.getBackToMainMenu();

          case 'exit':
            exit()
       }
    }

    static async exportWallets() {
      try {
        const password = await inputData(`Enter password export all data: `);
  
        if (password === PASSWORD){
          
          await exportRequest("whitelist");
          await exportRequest("blacklist");

          console.log(bold(`Exported data successfully to ${underline("exported-data/")}.`))

          await sleep(3000);
          await this.getBackToWalletsMenu();
        } else {
          console.log(bold(`Password is incorrect. Try again later.`))
          await sleep(3000);
          await this.getBackToWalletsMenu();
        } 
      } catch (error) {
        console.error(`Error occurred while exporting Wallets: ${error}`);
        await sleep(3000);
        await this.getBackToWalletsMenu();
      }
    }
    
    static async flushWholeTable(tableName: string): Promise<void> {
        try {
            const toContinue = await confirm({ message: `You sure you want to delete whole ${tableName}?` });
            
            if (toContinue){
                const password = await inputData(`Enter password to delete ${tableName}: `);
                if (password === PASSWORD){
                    console.log(bold(`Starting process of deleting ${tableName}...`));
                    const result = await bulkDeleteRequest(tableName);
                    console.log(bold(result));
                    await sleep(3000);
                    await this.getBackToWalletsMenu();
                } else {
                    console.log(bold(`Password is incorrect. Try again later.`))
                    await sleep(3000);
                    await this.getBackToWalletsMenu();
                } 

            } else {
              await this.getBackToWalletsMenu();
            }

        } catch (error) {
            console.error(`Error occurred while deleting all data from ${tableName}: ${error}`)
            await this.getBackToWalletsMenu();
        }

    }

    static async flushSingleEntity(tableName: string): Promise<void> {
        try {
            const arg: string = await validateSolanaAddressInput(`Enter ${tableName} Address for Deleting: `)
            const result = await singleDeleteRequest(tableName, arg);
            console.log(bold(result));
            await sleep(3000);
            await this.getBackToWalletsMenu();
        } catch (error) {
            console.error(`Error occurred while deleting Wallet from ${tableName}: ${error}`);
            await sleep(3000);
            await this.getBackToWalletsMenu();
        }
    }

    static async addSingleEntity(tableName: string): Promise<void> {
      try {
        const arg: string = await validateSolanaAddressInput(`Enter ${tableName} Address for Adding: `)
        const result = await singleCreateRequest(tableName, arg);
        console.log(bold(result));
        await sleep(3000);
        await this.getBackToWalletsMenu();
    } catch (error) {
        console.error(`Error occurred while creating Object for ${tableName}: ${error}`);
        await sleep(3000);
        await this.getBackToWalletsMenu();
    }
    }
}

class ConfigMenu {
  static async configMenu() {
    console.clear();
    const option = await select({
      message: 'Select an option.',
      choices: [
        {
          name: 'Manage Current Configuration',
          value: 'manage-config',
          description: 'Moves you to Configuration Management Panel.',
        },
        {
          name: 'Manage Logs',
          value: 'manage-logs',
          description: 'Moves you to Logs Management Panel.',
        },
        {
          name: 'Get Back to Main Menu',
          value: 'main-menu',
          description: 'Moves you back to Main Menu.',
        },
        {
          name: 'Exit',
          value: 'exit',
          description: 'Exit from CLI.',
        },
      ],
    });

    switch (option) {
      case 'manage-config':

      case 'manage-logs':

      case 'main-menu':
        await MainMenu.getBackToMainMenu();

      case 'exit':
        exit();
    }
  }

  static async getBackToConfigMenu() {
    console.clear();
    await this.configMenu();
  }
}

class ServicesMenu {
  static async serviceMenu() {
    console.clear();
    const option = await select({
      message: 'Select an option.',
      choices: [
        {
          name: bold('Manage Micro-Services'),
          value: 'manage-micro-services',
          description: 'Moves you to Mirco-Services Management Panel.',
        },
        {
          name: 'Reboot all Services',
          value: 'reboot-all',
          description: 'Reboots all current working Services.',
        },
        {
          name: 'Turn on all Services',
          value: 'on-all',
          description: 'Turns on all Services.',
        },
        {
          name: 'Turn off all Services',
          value: 'off-all',
          description: 'Turns off all current working Services.',
        },
        {
          name: 'Force Rebuild all Services',
          value: 'force-rebuild-all',
          description: 'Rebuilds and turns on forcely all containers.',
        },
        {
          name: 'Check Current Working Services',
          value: 'check-all',
          description: 'Showing all current working Services with details.',
        },
        {
          name: 'Get Back to Main Menu',
          value: 'main-menu',
          description: 'Moves you back to Main Menu.',
        },
        {
          name: 'Exit',
          value: 'exit',
          description: 'Exit from CLI.',
        },
      ],
    });

    switch (option) {
      case 'manage-micro-services':
        await this.microServicesManagementPanel();

      case 'reboot-all':
        await DockerContainerManager.rebootAllContainers();
        await this.getBackToServicesMenu()

      case 'off-all':
        await DockerContainerManager.stopAllContainers();
        await this.getBackToServicesMenu();

      case 'on-all':
        await DockerContainerManager.startAllStoppedContainers();
        await this.getBackToServicesMenu()
      
      case 'force-rebuild-all':
        await DockerContainerManager.forceRebuildAndStartAllContainers();
        await this.getBackToServicesMenu();

      case 'check-all':
        await DockerContainerManager.listRunningContainers();
        await this.getBackToServicesMenu();

      case 'main-menu':
        await MainMenu.getBackToMainMenu();

      case 'exit':
        exit();
    }
  }

  static async microServicesManagementPanel() {
    console.clear();
    const option = await select({
      message: 'Select an option.',
      choices: [
        {
          name: 'Turn on Micro-Service',
          value: 'turn-on-service',
          description: 'Moves you to panel for turning on current sleeping Services.',
        },
        {
          name: 'Turn off Micro-Service ',
          value: 'turn-off-service',
          description: 'Moves you to panel for turning off current working Services.',
        },
        {
          name: 'Reboot Micro-Service',
          value: 'reboot-service',
          description: 'Moves you to panel for rebooting current working Services.',
        },
        {
          name: 'Get Back to Services Menu',
          value: 'service-menu',
          description: 'Moves you back to Services Management Panel.',
        },
        {
          name: 'Get Back to Main Menu',
          value: 'main-menu',
          description: 'Moves you back to Main Menu.',
        },
        {
          name: 'Exit',
          value: 'exit',
          description: 'Exit from CLI.',
        },
      ],
    });

    switch (option) {
      case 'turn-on-service':
        await this.manageContainer('turning on', DockerContainerManager.startContainerByName.bind(DockerContainerManager))

      case 'turn-off-service':
        await this.manageContainer('turning off', DockerContainerManager.stopContainerByName.bind(DockerContainerManager))

      case 'reboot-service':
        await this.manageContainer('rebooting', DockerContainerManager.restartContainerByName.bind(DockerContainerManager))

      case 'service-menu':
        await this.getBackToServicesMenu();

      case 'main-menu':
        await MainMenu.getBackToMainMenu();

      case 'exit':
        exit();
    } 
  }

  static async manageContainer(action: string, actionFunction) {
    const result = await DockerContainerManager.getContainerNamesAndStatus();

    if (result.success && result.containers) {
      const names = Object.keys(result.containers);
      const statuses = Object.values(result.containers);

      const containerChoices = names.map((name, index) => ({
        name: `${bold(name)} - Status: ${bold(statuses[index])}`, 
        value: name, 
      }));   

      console.clear();

      const option = await select({
        message: `Select Container for ${action}.`,
        choices: [
          ...containerChoices,
          {
            name: 'Get Back to Services Menu',
            value: 'service-menu',
            description: 'Moves you back to Services Management Panel.',
          },
          {
            name: 'Get Back to Main Menu',
            value: 'main-menu',
            description: 'Moves you back to Main Menu.',
          },
          {
            name: 'Exit',
            value: 'exit',
            description: 'Exit from CLI.',
          },
        ],
      });

      if (option === 'exit') {
        exit();
      } else if (option === 'main-menu') {
        await MainMenu.getBackToMainMenu();
      } else if (option === 'service-menu') {
        await this.getBackToServicesMenu();
      } else {
        await actionFunction(option);
        await this.getBackToMicroServicesMenu();
      }
    }
  }

  static async getBackToServicesMenu() {
    console.clear();
    await this.serviceMenu();
  }

  static async getBackToMicroServicesMenu() {
    console.clear();
    await this.microServicesManagementPanel();
  }


}

export default class MainMenu {
    static async start() {
      console.clear();

      await figlet('FILTRED AUTH', {
            font: 'Graffiti',
            horizontalLayout: 'default',
            verticalLayout: 'default',
            width: 100,
            whitespaceBreak: true
          }, (err, data) => {
            if (err) {
              console.error('Something went wrong:', err);
              return;
            }
            console.log(data);
          });

        console.log(bold('- Welcome @moonwz!'));
      
        const answer = await select({
          message: 'Select an option.',
          choices: [
            {
              name: 'Manage Services',
              value: 'manage-services',
              description: 'Moves you to Services Management Panel.',
            },
            {
              name: 'Manage Auth Tokens',
              value: 'manage-auth',
              description: 'Moves you to Services Management Panel.',
            },
            {
              name: 'Manage Config & Logs',
              value: 'manage-config-and-logs',
              description: 'Moves you to Config & Logs Management Panel.',
            },
            {
              name: 'Manage Whitelist & Blacklist',
              value: 'manager-blacklist-whitelist',
              description: 'Moves you to Services Management Panel.',
            },
            {
              name: 'Exit',
              value: 'exit',
              description: 'Exit from CLI.',
            },
          ],
        });
        
        switch (answer) {
            case 'manage-auth':
              await AuthTokensMenu.mainMenu();
              
            case 'manager-blacklist-whitelist':
              await WalletsMenu.mainMenu();

            case 'manage-services':
              await ServicesMenu.serviceMenu();

            case 'manage-config-and-logs':
              await ConfigMenu.configMenu();

            case 'exit':
              exit();           
        }
    }

    static async getBackToMainMenu(){
      console.clear();
      await this.start();
    }
}