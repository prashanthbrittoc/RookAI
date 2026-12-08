/*
Redis connection helper.
Creates a Redis connection for BullMQ using REDIS_URL, or local Redis
(localhost:6379) if it isn't set.
maxRetriesPerRequest: null is required by BullMQ, so its workers wait for Redis
to come back instead of failing commands.
Connection errors are logged instead of crashing the server, and ioredis keeps
trying to reconnect on its own.
*/

import IORedis from 'ioredis';

export function createRedisConnection(url = process.env.REDIS_URL || 'redis://localhost:6379') {
  const c = new IORedis(url, { maxRetriesPerRequest: null, family: 0 });
  c.on('error', (e) => console.error('redis:', e.message));
  return c;
}