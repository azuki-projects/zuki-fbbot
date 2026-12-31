import 'dotenv/config';
import readline from 'node:readline';
import { connectDatabase } from '../utils/db.js';
import { handleMcpJsonRpc } from './quizTools.js';

async function main() {
  // Connect to MongoDB (or memory fallback) before serving MCP requests on stdio
  await connectDatabase();

  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });

  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;

    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })}\n`
      );
      return;
    }

    const response = await handleMcpJsonRpc(msg);
    if (response !== null) {
      process.stdout.write(`${JSON.stringify(response)}\n`);
    }
  });
}

main().catch((err) => {
  process.stderr.write(`MCP stdio server failed: ${err?.message || err}\n`);
  process.exit(1);
});
