import {getToken} from "../auth/tokenProvider.ts";
import {getConfig} from "../config/runtimeConfig.ts";

export interface HttpError {
  status: number;
  message: string;
  data?: any;
}

export function withQuery(endpoint: string, params?: Record<string, unknown>): string {
  const [path, existingQuery] = endpoint.split('?');
  const search = new URLSearchParams(existingQuery);
  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      search.set(key, String(value));
    }
  });
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export class HttpClient {
  private readonly resolveBaseURL: () => string;

  constructor(resolveBaseURL: () => string) {
    this.resolveBaseURL = resolveBaseURL;
  }

  private get baseURL(): string {
    return this.resolveBaseURL();
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;
    
    const defaultHeaders: Record<string, string> =
        options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' };

    const token = await getToken();
    if (token) {
      defaultHeaders["Authorization"] = `Bearer ${token}`;
    }

    const response = await fetch(url, {
      ...options,
      headers: {
        ...defaultHeaders,
        ...options.headers,
      },
    });


    if (!response.ok) {
      const error: HttpError = {
        status: response.status,
        message: `HTTP Error: ${response.status} ${response.statusText}`,
      };

      const body = await response.text();
      try {
        error.data = JSON.parse(body);
      } catch {
        error.data = body;
      }

      throw error;
    }

    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      return {} as T;
    }

    return response.json();
  }

  async get<T>(endpoint: string, params?: Record<string, any>): Promise<T> {
    return this.request<T>(withQuery(endpoint, params), {
      method: 'GET'
    });
  }

  async post<T>(endpoint: string, body?: any): Promise<T> {
      console.log(endpoint, body);
    return this.request<T>(endpoint, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async postForm<T>(endpoint: string, form: FormData): Promise<T> {
    return this.request<T>(endpoint, { method: 'POST', body: form });
  }

  async putForm<T>(endpoint: string, form: FormData): Promise<T> {
    return this.request<T>(endpoint, { method: 'PUT', body: form });
  }

  async put<T>(endpoint: string, body?: any, params?: Record<string, any>): Promise<T> {
    return this.request<T>(withQuery(endpoint, params), {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }


  async delete<T>(endpoint: string, params?: Record<string, any>): Promise<T> {
    return this.request<T>(withQuery(endpoint, params), {
      method: 'DELETE',
    });
  }

  async patch<T>(endpoint: string, body?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  }
  async getBlob(
      endpoint: string,
      params?: Record<string, any>
  ): Promise<Blob> {
    const url = new URL(`${this.baseURL}${endpoint}`);

    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, String(value));
        }
      });
    }

    const headers: HeadersInit = {};
    const token = await getToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const response = await fetch(url.toString(), {
      method: "GET",
      headers,
    });

    if (!response.ok) {
      const error: HttpError = {
        status: response.status,
        message: `HTTP Error: ${response.status} ${response.statusText}`,
      };
      throw error;
    }

    return response.blob();
  }
}


export const httpClient = new HttpClient(() => getConfig().apiBaseUrl);
export const httpUserClient = new HttpClient(() => getConfig().apiUserBaseUrl);


export const errorMessage = (err: unknown, fallback = "Something went wrong"): string => {
  const data = (err as HttpError | undefined)?.data;
  if (data && typeof data === "object" && typeof data.error === "string" && data.error) {
    return data.error;
  }
  if (typeof data === "string" && data.trim()) {
    return data;
  }
  return (err as HttpError | undefined)?.message ?? fallback;
};
