import * as SQLite from "expo-sqlite";

const DATABASE_NAME = "choreboard-spike.db";

export type StoredEvent = {
  seq: number;
  deviceId: string;
  hostTime: number;
  type: string;
  payload: string;
};

export type ReplayedState = {
  events: number;
  loads: number;
  unloads: number;
  lastHostTime: number;
};

const openEventLog = async (): Promise<SQLite.SQLiteDatabase> => {
  const database = await SQLite.openDatabaseAsync(DATABASE_NAME);

  await database.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS events (
      seq INTEGER PRIMARY KEY,
      device_id TEXT NOT NULL,
      host_time INTEGER NOT NULL,
      type TEXT NOT NULL,
      payload TEXT NOT NULL
    );
  `);

  return database;
};

export const readJournalMode = async (): Promise<string> => {
  const database = await openEventLog();
  const row = await database.getFirstAsync<{ journal_mode: string }>("PRAGMA journal_mode");
  await database.closeAsync();
  return row?.journal_mode ?? "unknown";
};

export const clearEventLog = async (): Promise<void> => {
  const database = await openEventLog();
  await database.execAsync("DELETE FROM events");
  await database.closeAsync();
};

export const appendEvents = async (count: number, startingSeq = 0): Promise<number> => {
  const database = await openEventLog();
  const statement = await database.prepareAsync(
    "INSERT INTO events (seq, device_id, host_time, type, payload) VALUES (?, ?, ?, ?, ?)",
  );

  const startedAt = Date.now();
  try {
    await database.withTransactionAsync(async () => {
      for (let index = 0; index < count; index++) {
        const seq = startingSeq + index;
        await statement.executeAsync([
          seq,
          `device-${seq % 5}`,
          Date.now(),
          seq % 2 === 0 ? "block.loaded" : "block.unloaded",
          JSON.stringify({ blockId: `block-${seq % 40}`, cycleMinutes: 90 }),
        ]);
      }
    });
  } finally {
    await statement.finalizeAsync();
    await database.closeAsync();
  }

  return Date.now() - startedAt;
};

const foldEvent = (state: ReplayedState, event: StoredEvent): ReplayedState => ({
  events: state.events + 1,
  loads: state.loads + (event.type === "block.loaded" ? 1 : 0),
  unloads: state.unloads + (event.type === "block.unloaded" ? 1 : 0),
  lastHostTime: Math.max(state.lastHostTime, event.hostTime),
});

export const replayEventLog = async (): Promise<{ state: ReplayedState; readMs: number }> => {
  const database = await openEventLog();

  const startedAt = Date.now();
  const rows = await database.getAllAsync<{
    seq: number;
    device_id: string;
    host_time: number;
    type: string;
    payload: string;
  }>("SELECT seq, device_id, host_time, type, payload FROM events ORDER BY seq");

  const state = rows.reduce<ReplayedState>(
    (accumulated, row) =>
      foldEvent(accumulated, {
        seq: row.seq,
        deviceId: row.device_id,
        hostTime: row.host_time,
        type: row.type,
        payload: row.payload,
      }),
    { events: 0, loads: 0, unloads: 0, lastHostTime: 0 },
  );
  const readMs = Date.now() - startedAt;

  await database.closeAsync();
  return { state, readMs };
};
