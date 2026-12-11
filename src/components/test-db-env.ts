// Imported first by component tests. Those components import server actions,
// which build a Prisma client on load. A fake local URL lets the module load.
// Nothing in a static render opens a connection.
process.env.DATABASE_URL ||= "postgresql://test:test@localhost:5432/test";
