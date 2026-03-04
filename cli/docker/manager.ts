import { exec } from 'child_process';
import { promisify } from 'util';
import * as cliProgress from 'cli-progress';
import { blue, cyan, magenta, green, yellow } from 'colorette';
import CliTable3 from "cli-table3";

interface DockerCommandResult {
    success: boolean;
    stdout: string;
    stderr: string;
}

const execAsync = promisify(exec);

class DockerContainerManager {
    /**
     * Execute a Docker command with progress bar
     * @param command Docker CLI command to execute
     * @param showProgress Whether to display a progress bar
     * @returns Promise resolving with command execution result
     */
    static async executeDockerCommand(
        command: string, 
        showProgress: boolean = false
    ): Promise<DockerCommandResult> {
        const baseCommand = command.split(' ')[0];
        
        try {
            const progressBar = showProgress 
                ? new cliProgress.SingleBar({}, cliProgress.Presets.shades_classic)
                : null;
            
            if (progressBar) {
                progressBar.start(100, 0);
            }

            const { stdout: containersOutput } = await execAsync(`${baseCommand}`);
            
            if (progressBar) progressBar.update(25);
            
            if (!containersOutput.trim()) {
                if (progressBar) progressBar.stop();
                return {
                    success: true,
                    stdout: 'No containers found to operate on.',
                    stderr: ''
                };
            }

            const { stdout, stderr } = await execAsync(command);
            
            if (progressBar) {
                progressBar.update(100);
                progressBar.stop();
            }
            
            return {
                success: true,
                stdout: stdout || 'Command executed successfully.',
                stderr: stderr
            };
        } catch (error: any) {
            console.error('Docker command error:', error);

            return {
                success: false,
                stdout: '',
                stderr: error.stderr || error.message
            };
        }
    }

    /**
     * Stop all running Docker containers with optional progress bar
     * @param showProgress Whether to display a progress bar
     * @returns Promise resolving with operation result
     */
    static async stopAllContainers(showProgress: boolean = false): Promise<DockerCommandResult> {
        console.log('Attempting to stop all containers...');
        const result = await this.executeDockerCommand('docker-compose down', showProgress);
        
        if (result.success) {
            console.log(result.stdout || 'All containers stopped successfully.');
        } else {
            console.error('Error stopping containers:', result.stderr);
        }
        
        return result;
    }

    /**
     * Start all stopped Docker containers with optional progress bar
     * @param showProgress Whether to display a progress bar
     * @returns Promise resolving with operation result
     */
    static async startAllStoppedContainers(showProgress: boolean = false): Promise<DockerCommandResult> {
        console.log('Attempting to start all stopped containers...');
        const result = await this.executeDockerCommand('docker-compose up -d', showProgress);
        
        if (result.success) {
            console.log(result.stdout || 'All stopped containers started successfully.');
        } else {
            console.error('Error starting containers:', result.stderr);
        }
        
        return result;
    }

    static async forceRebuildAndStartAllContainers(showProgress: boolean = false): Promise<DockerCommandResult> {
        console.log('Attempting to rebuild & start all stopped containers...');
        const result = await this.executeDockerCommand('docker-compose up -d --build --force-recreate', showProgress);
        
        if (result.success) {
            console.log(result.stdout || 'All stopped containers started & rebuilded successfully.');
        } else {
            console.error('Error starting containers:', result.stderr);
        }
        
        return result;
    }

    /**
     * Reboot all Docker containers by stopping and then starting them
     * @param showProgress Whether to display a progress bar
     * @returns Promise resolving with operation result
     */
    static async rebootAllContainers(showProgress: boolean = false): Promise<DockerCommandResult> {
        console.log('Attempting to reboot all containers...');
        
        try {
            const stopResult = await this.stopAllContainers(showProgress);
            
            if (!stopResult.success) {
                return {
                    success: false,
                    stdout: stopResult.stdout,
                    stderr: `Stop phase failed: ${stopResult.stderr}`
                };
            }
    
            const startResult = await this.startAllStoppedContainers(showProgress);
    
            const combinedResult: DockerCommandResult = {
                success: stopResult.success && startResult.success,
                stdout: `${stopResult.stdout}\n${startResult.stdout}`.trim(),
                stderr: `${stopResult.stderr}\n${startResult.stderr}`.trim()
            };
    
            if (combinedResult.success) {
                console.log('All containers rebooted successfully');
            } else {
                console.error('Partial failure during reboot');
            }
    
            return combinedResult;
    
        } catch (error: any) {
            console.error('Error during container reboot:', error);
            return {
                success: false,
                stdout: '',
                stderr: error.message || 'Unknown error during container reboot'
            };
        }
    }

    static async listRunningContainers(
        showProgress: boolean = false
    ): Promise<DockerCommandResult> {
        console.log('Getting list of working Services...');
        
        try {
            const progressBar = showProgress 
                ? new cliProgress.SingleBar({}, cliProgress.Presets.shades_classic)
                : null;
            if (progressBar) {
                progressBar.start(100, 0);
                progressBar.update(30);
            }
            // Формат вывода с разделителем-заглушкой для обработки переносов строк
            const { stdout, stderr } = await execAsync(
                `docker ps --format "{{.ID}}|{{.Names}}|{{.Image}}|{{.Status}}|{{.Ports}}"`
            );
            if (progressBar) {
                progressBar.update(80);
                progressBar.stop();
            }
            if (stderr) {
                return {
                    success: false,
                    stdout: '',
                    stderr: stderr
                };
            }
            const containers = this.parseContainerOutput(stdout);
            this.printContainersTable(containers);
            return {
                success: true,
                stdout: stdout,
                stderr: ''
            };
        } catch (error: any) {
            console.error('Error while getting list of working Services:', error);
            return {
                success: false,
                stdout: '',
                stderr: error.stderr || error.message
            };
        }
    }

    private static parseContainerOutput(rawOutput: string): Array<{
        id: string;
        name: string;
        image: string;
        status: string;
        ports: string;
    }> {
        return rawOutput
            .trim()
            .split('\n')
            .map(line => {
                const [id, name, image, status, ports] = line.split('|');
                return { id, name, image, status, ports };
            });
    }

    private static printContainersTable(containers: Array<{
        id: string;
        name: string;
        image: string;
        status: string;
        ports: string;
    }>) {
        const table = new CliTable3({
            head: [
                blue('ID'), 
                cyan('Name'), 
                magenta('Image'), 
                green('Status'), 
                yellow('Ports')
            ],
            colWidths: [15, 20, 25, 20, 30],
            wordWrap: true
        });
        containers.forEach(container => {
            table.push([
                container.id.substring(0, 12),
                container.name,
                container.image,
                container.status,
                container.ports.replace(/, /g, '\n')
            ]);
        });
        console.log(table.toString());
    }

    /**
     * Stop a specific container by name with optional progress bar
     * @param containerName Name or ID of the container
     * @param showProgress Whether to display a progress bar
     * @returns Promise resolving with operation result
     */
    static async stopContainerByName(
        containerName: string, 
        showProgress: boolean = false
    ): Promise<DockerCommandResult> {
        if (!containerName) {
            return {
                success: false,
                stdout: '',
                stderr: 'Container name must be provided'
            };
        }

        console.log(`Attempting to stop container: ${containerName}`);
        
        try {
            const { stdout, stderr } = await execAsync(`docker stop ${containerName}`);
            
            if (stderr) {
                console.error(`Error stopping container "${containerName}":`, stderr);
                return {
                    success: false,
                    stdout: '',
                    stderr: stderr
                };
            }

            console.log(`Container "${containerName}" stopped successfully.`);
            return {
                success: true,
                stdout: containerName,
                stderr: ''
            };
        } catch (error: any) {
            console.error(`Error stopping container "${containerName}":`, error);
            return {
                success: false,
                stdout: '',
                stderr: error.message || 'Unknown error occurred'
            };
        }
    }

    static async startContainerByName(
        containerName: string, 
        showProgress: boolean = false
    ): Promise<DockerCommandResult> {
        if (!containerName) {
            return {
                success: false,
                stdout: '',
                stderr: 'Name of container should be included'
            };
        }

        console.log(`Trying to turn on container: ${containerName}`);
        
        try {
            const { stdout, stderr } = await execAsync(`docker start ${containerName}`);
            
            if (stderr) {
                console.error(`Error while turning on the container "${containerName}":`, stderr);
                return {
                    success: false,
                    stdout: '',
                    stderr: stderr
                };
            }

            console.log(`Container "${containerName}" was successfully turned on.`);
            return {
                success: true,
                stdout: containerName,
                stderr: ''
            };
        } catch (error: any) {
            console.error(`Error while turning on the container "${containerName}":`, error);
            return {
                success: false,
                stdout: '',
                stderr: error.message || 'Unknown error occurred'
            };
        }
    }

    static async restartContainerByName(
        containerName: string, 
        showProgress: boolean = false
    ): Promise<DockerCommandResult> {
        if (!containerName) {
            return {
                success: false,
                stdout: '',
                stderr: 'Name of container should be included'
            };
        }

        console.log(`Trying to reboot container: ${containerName}`);
        
        try {
            const { stdout, stderr } = await execAsync(`docker restart ${containerName}`);
            
            if (stderr) {
                console.error(`Error while rebooting container "${containerName}":`, stderr);
                return {
                    success: false,
                    stdout: '',
                    stderr: stderr
                };
            }

            console.log(`Container "${containerName}" was successfully rebooted`);
            return {
                success: true,
                stdout: containerName,
                stderr: ''
            };
        } catch (error: any) {
            console.error(`Error while rebooting container "${containerName}":`, error);
            return {
                success: false,
                stdout: '',
                stderr: error.message || 'Unknown error occurred'
            };
        }
    }

    static analyzeDockerError(result: DockerCommandResult): string | null {
        if (result.success) return null;

        const errorMessages: { [key: string]: string } = {
            'no containers found': 'No containers match the current operation.',
            'requires at least 1 argument': 'No containers specified for the operation.',
            'is not running': 'Container is already stopped or does not exist.',
            'no such container': 'Specified container does not exist.'
        };

        for (const [pattern, message] of Object.entries(errorMessages)) {
            if (result.stderr.toLowerCase().includes(pattern)) {
                return message;
            }
        }

        return result.stderr || 'Unknown Docker command error';
    }

    static async getContainerNamesAndStatus(
        showProgress: boolean = false
    ): Promise<DockerCommandResult & { containers?: Record<string, string> }> {
        
        try {
            const progressBar = showProgress 
                ? new cliProgress.SingleBar({}, cliProgress.Presets.shades_classic)
                : null;
            
            if (progressBar) {
                progressBar.start(100, 0);
                progressBar.update(30);
            }
    
            // Формат: имя контейнера и его статус
            const { stdout, stderr } = await execAsync(
                `docker ps -a --format "{{.Names}}: {{.Status}}"`
            );
    
            if (progressBar) {
                progressBar.update(80);
                progressBar.stop();
            }
    
            if (stderr) {
                return {
                    success: false,
                    stdout: '',
                    stderr: stderr
                };
            }
    
            const containers: Record<string, string> = {};
            stdout.trim().split('\n').forEach(line => {
                const [name, status] = line.split(': ');
                if (name && status) {
                    containers[name] = status;
                }
            });
    
            return {
                success: true,
                stdout: stdout,
                stderr: '',
                containers: containers
            };
        } catch (error: any) {
            console.error('Error while retrieving list of all Services in the System:', error);
            return {
                success: false,
                stdout: '',
                stderr: error.stderr || error.message
            };
        }
    }


    

}

export default DockerContainerManager;