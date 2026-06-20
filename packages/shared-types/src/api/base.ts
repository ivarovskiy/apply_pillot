/** Common shape for persisted, API-exposed entities. */
export interface BaseEntityDto {
  id: string;
  createdAt: string;
  updatedAt?: string;
}
