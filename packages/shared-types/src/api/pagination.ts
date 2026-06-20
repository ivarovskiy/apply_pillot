/** Cursor-based pagination envelope and query shape. */
export interface PageInfo {
  nextCursor: string | null;
  hasMore: boolean;
  limit: number;
}

export interface Page<T> {
  data: T[];
  page: PageInfo;
}

export interface PaginationQuery {
  limit?: number;
  cursor?: string;
  sort?: string;
}
