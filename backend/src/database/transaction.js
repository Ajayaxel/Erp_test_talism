import mongoose from 'mongoose';

/**
 * Execute an async callback inside a Mongoose transaction session.
 * Automatically commits on success and aborts on failure.
 * @param {(session: mongoose.ClientSession) => Promise<*>} work
 */
export const withTransaction = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};
