import * as fs from 'fs';
import * as path from 'path';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { EntityGetResponse } from '../../api/types';
import { createDirIfNotExists } from './fs';

const BASE_URL: string = 'http://filtred.pro/';

export async function singleDeleteRequest(tableName: string, arg: string): Promise<string> {
  try {
    const response = await fetch(BASE_URL + `internal/v1/${tableName}/${arg}`, {
      method: 'DELETE',
      headers: {
      //   'Authorization': `Bearer ${yourAuthToken}`,
        'Content-Type': 'application/json'
      }
    });

    const data = await response.json();

    if (response.status !== 200) {
      return data.message;
    }

    return "Object was deleted successfully";
  } catch (error) {
    throw error;
  }
}

export async function singleCreateRequest(body: any, tableName: string): Promise<string> {
  try {
    const response = await fetch(BASE_URL + `internal/v1/${tableName}`, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: {
      //   'Authorization': `Bearer ${yourAuthToken}`,
        'Content-Type': 'application/json'
      }
    });

    const data = await response.json();

    if (response.status !== 200) {
      return data.message;
    }

    return "Object was created successfully";
  } catch (error) {
    throw error;
  }
}

export async function singleUpdateRequest(
  body: any,
  tableName: string,
  arg: string,
): Promise<string> {
  try {
    const response = await fetch(BASE_URL + `internal/v1/${tableName}/${arg}`, {
      method: 'PUT',
      body: JSON.stringify(body),
      headers: {
      //   'Authorization': `Bearer ${yourAuthToken}`,
        'Content-Type': 'application/json'
      }
    });

    const data = await response.json();

    if (response.status !== 200) {
      return data.message;
    }

    return "Object was updated successfully";
  } catch (error) {
    throw error;
  }
}

export async function singleGetRequest<T>(
  tableName: string,
  arg: string,
): Promise<EntityGetResponse<T>> {
  try {
    const response = await fetch(BASE_URL + `internal/v1/${tableName}/${arg}`, {
      method: 'GET',
      headers: {
      //   'Authorization': `Bearer ${yourAuthToken}`,
        'Content-Type': 'application/json'
      }
    });

    const data: EntityGetResponse<T> = await response.json();

    if (response.status !== 200) {
      return data;
    }

    return data;
  } catch (error) {
    throw error;
  }
}

export async function exportRequest(
  tableName: string,
) {
  try {
    const response = await fetch(BASE_URL + `internal/v1/${tableName}/export`, {
      method: 'GET',
      //headers: {
      //   'Authorization': `Bearer ${yourAuthToken}`,
      //}
    });

    if (response.status !== 200) {
      const errorData = await response.json().catch(() => null);
      throw new Error(errorData?.message || 'Export failed');
    }
    const contentDisposition = response.headers.get('Content-Disposition');
    const finalFilename = tableName || 
      contentDisposition?.split('filename=')[1]?.replace(/"/g, '') || 
      `${tableName}_${Date.now()}.zip`;

    await createDirIfNotExists(path.join(__dirname, '..', '..', '/exported-data/'));

    const filepath = path.join(__dirname, '..', '..', '/exported-data/', finalFilename);
    const writeStream = fs.createWriteStream(filepath);

    const nodeReadable = Readable.fromWeb(response.body as any);

    await pipeline(nodeReadable, writeStream);

    return "Exported data successfully";
  } catch (error) {
    throw error;
  }
}

export async function bulkGetRequest<T>(tableName: string): Promise<T[]> {
  try {
    const response = await fetch(BASE_URL + `internal/v1/${tableName}`, {
      method: 'GET',
      headers: {
      //   'Authorization': `Bearer ${yourAuthToken}`,
        'Content-Type': 'application/json'
      }
    });

    const data = await response.json();

    if (response.status !== 200) {
      return [];
    }

    return data.entities;
  } catch (error) {
    console.log(error);
    throw error;
  }
}

export async function bulkDeleteRequest(tableName: string): Promise<string> {
  try {
    const response = await fetch(BASE_URL + `internal/v1/delete-${tableName}`, {
      method: 'DELETE',
      headers: {
      //   'Authorization': `Bearer ${yourAuthToken}`,
        'Content-Type': 'application/json'
      }
    });

    const data = await response.json();

    if (response.status !== 200) {
      return data.message;
    }

    return data.message;
  } catch (error) {
    throw error;
  }
}
