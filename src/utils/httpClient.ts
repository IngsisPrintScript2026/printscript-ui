import {getToken} from "../auth/tokenProvider.ts";

export interface HttpError {
  status: number;
  message: string;
  data?: any;
}

export class HttpClient {
  private baseURL: string;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;
    
    const defaultHeaders: HeadersInit = {
      'Content-Type': 'application/json',
    };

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

      // Clonar el response antes de leerlo para no consumir el stream
      const clonedResponse = response.clone();
      try {
        error.data = await clonedResponse.json();
      } catch {
        error.data = await clonedResponse.text();
      }

      throw error;
    }

    // Manejar respuestas vacías
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      return {} as T;
    }

    return response.json();
  }

  async get<T>(endpoint: string, params?: Record<string, any>): Promise<T> {
    const url = new URL(`${this.baseURL}${endpoint}`);

    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, String(value));
        }
      });
    }

    return this.request<T>(url.pathname + url.search, {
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

  async put<T>(endpoint: string, body?: any, params?: Record<string, any>): Promise<T> {
    const url = new URL(`${this.baseURL}${endpoint}`);
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, String(value));
        }
      });
    }

    return this.request<T>(url.pathname + url.search, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }


  async delete<T>(endpoint: string, params?: Record<string, any>): Promise<T> {
    const url = new URL(`${this.baseURL}${endpoint}`);

    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        url.searchParams.append(key, String(value));
      });
    }

    return this.request<T>(url.pathname + url.search, {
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


// Instancia singleton del cliente HTTP
export const httpClient = new HttpClient(import.meta.env.VITE_API_BASE_URL);
export const httpUserClient = new HttpClient(import.meta.env.VITE_API_USER_BASE_URL);


/**
 * Message to show the user for a failed request. The backend sends the parser
 * error (rule, line and column) in `error` when a snippet is rejected (422).
 */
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
