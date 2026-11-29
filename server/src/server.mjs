/*
Server entry point (starts the RookAI API).
Checks that MONGODB_URI and JWT_SECRET are set, and that JWT_SECRET is at least 32 characters
so login tokens can't be easily forged.
Connects to MongoDB and makes sure the unique email index exists before accepting signups.
Builds the app with the real database-backed auth service and starts listening on PORT
(Railway sets this automatically, 3000 locally).
*/

import { requireEnv } from './config/env.mjs';
import { connectDb } from './db/connect.mjs';
import { User } from './db/models/User.mjs';
import { mongoUserStore } from './db/user-store.mjs';
import { createAuthService } from './services/auth-service.mjs';
import { createApp } from './app.mjs';
import { createChessComClient } from './services/chesscom.mjs';

requireEnv('MONGODB_URI', 'JWT_SECRET');
if (process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');

await connectDb();
await User.init(); // make sure the unique email index exists

const app = createApp({ auth: createAuthService({ users: mongoUserStore }), chesscom: createChessComClient() });
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`RookAI API on http://localhost:${port}`));