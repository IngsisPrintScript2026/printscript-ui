import {getToken} from "../auth/tokenProvider.ts";

export interface HttpError {
  status: number;
  message: string;
  data?: any;
}

/**
 * Appends params to the endpoint's query string. The path stays relative:
 * request() prepends baseURL, which may carry a path (e.g. /snippet-service
 * behind the reverse proxy), so it must not be resolved here.
 */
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
  private baseURL: string;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;
    
    // A FormData body needs the browser to set its multipart Content-Type (with the boundary)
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

      // The body can be read only once: read it as text, then try JSON.
      const body = await response.text();
      try {
        error.data = JSON.parse(body);
      } catch {
        error.data = body;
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

  /** multipart/form-data, for uploading files. */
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
