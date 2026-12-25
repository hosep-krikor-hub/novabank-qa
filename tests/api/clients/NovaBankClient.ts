import type { APIRequestContext, APIResponse } from '@playwright/test';

export class NovaBankClient {
  private readonly request: APIRequestContext;
  private readonly baseURL: string;

  constructor(request: APIRequestContext, baseURL: string) {
    this.request = request;
    this.baseURL = baseURL;
  }

  get(path: string): Promise<APIResponse> {
    return this.request.get(this.baseURL + path);
  }

  accounts(): Promise<APIResponse> {
    return this.get('/api/accounts');
  }

  transfer(payload: unknown): Promise<APIResponse> {
    return this.raw(JSON.stringify(payload), 'application/json');
  }

  raw(data: string, contentType: string): Promise<APIResponse> {
    return this.request.post(this.baseURL + '/api/transfers', {
      data: Buffer.from(data), headers: { 'content-type': contentType }
    });
  }
}
