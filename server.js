import mongoose from 'mongoose';
import app from './app.js';
import connectDB from './config/db.js';

const startServer = async () => {
  await connectDB();

  const port = Number(process.env.PORT || 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a valid TCP port');
  }
  const server = app.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });

  let isShuttingDown = false;
  const shutdown = () => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    server.close(async (error) => {
      if (error) {
        console.error('Failed to close HTTP server:', error);
        process.exitCode = 1;
      }

      try {
        await mongoose.disconnect();
      } catch (disconnectError) {
        console.error('Failed to disconnect from MongoDB:', disconnectError);
        process.exitCode = 1;
      }
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
};

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exitCode = 1;
});
