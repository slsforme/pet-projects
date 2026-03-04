import fs from 'fs/promises';

export const createDirIfNotExists = async (dirPath: string) => {
  try {
    await fs.access(dirPath); 
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      await fs.mkdir(dirPath, { recursive: true });
    } else {
      throw error;
    }
  }
};