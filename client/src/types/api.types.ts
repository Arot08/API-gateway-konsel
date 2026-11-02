export interface ApiResponse<T = any> {
  statusCode: number;
  message?: string;
  data: T;
}

export interface ApiListResponse<T = any> {
  statusCode: number;
  message?: string;
  total?: number;
  filter?: Record<string, any>;
  data: T[];
}

