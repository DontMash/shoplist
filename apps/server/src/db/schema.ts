import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * The durable shoplist schema.  Lists, items, and members are separate rows so
 * SQLite can enforce list ownership and cascade item/member cleanup when a
 * list is deleted.
 */
export const lists = sqliteTable('lists', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  ownerToken: text('owner_token').notNull(),
  createdAt: integer('created_at').notNull(),
  clearedAt: integer('cleared_at'),
  revision: integer('revision').notNull().default(0),
});

/** Durable operation outcomes make websocket replay idempotent across restarts. */
export const processedOperations = sqliteTable('processed_operations', {
  listId: text('list_id').notNull(),
  operationId: text('operation_id').notNull(),
  status: text('status').notNull(),
  revision: integer('revision').notNull(),
  responseJson: text('response_json').notNull(),
  /** Canonical command identity used to reject Operation ID payload reuse. */
  payloadHash: text('payload_hash'),
  terminal: integer('terminal', { mode: 'boolean' }).notNull().default(false),
  processedAt: integer('processed_at').notNull(),
}, (table) => [
  primaryKey({ columns: [table.listId, table.operationId] }),
  index('processed_operations_processed_at_idx').on(table.processedAt),
]);

export const items = sqliteTable('items', {
  id: text('id').primaryKey(),
  listId: text('list_id').notNull().references(() => lists.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  position: integer('position').notNull().default(0),
  amount: text('amount').notNull().default(''),
  collected: integer('collected', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  by: text('by'),
  lastEditedBy: text('last_edited_by'),
}, (table) => [index('items_list_id_idx').on(table.listId)]);

export const members = sqliteTable('members', {
  listId: text('list_id').notNull().references(() => lists.id, { onDelete: 'cascade' }),
  clientId: text('client_id').notNull(),
  name: text('name').notNull(),
  color: text('color').notNull(),
  joinedAt: integer('joined_at').notNull(),
  leftAt: integer('left_at'),
}, (table) => [primaryKey({ columns: [table.listId, table.clientId] })]);

export const pushDestinations = sqliteTable('push_destinations', {
  listId: text('list_id').notNull().references(() => lists.id, { onDelete: 'cascade' }),
  clientId: text('client_id').notNull(),
  endpoint: text('endpoint').notNull(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  muted: integer('muted', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, (table) => [primaryKey({ columns: [table.listId, table.clientId] })]);

