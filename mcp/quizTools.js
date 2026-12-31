import { addQuizzes, deleteQuiz, getQuizStats, listQuizzes } from '../utils/db.js';
import { QUIZ_DIFFICULTIES, QUIZ_JSON_SKELETON } from '../data/quizzes.js';

export const MCP_PROTOCOL_VERSION = '2024-11-05';

export const MCP_SERVER_INFO = {
  name: 'messenger-bot-quiz-mcp',
  version: '1.0.0',
};

const STRICT_QUIZ_ITEM_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['question', 'choices', 'answerIndex', 'difficulty', 'category'],
  properties: {
    question: { type: 'string', minLength: 3, maxLength: 400, description: 'Quiz question text.' },
    choices: {
      type: 'array',
      minItems: 4,
      maxItems: 4,
      items: { type: 'string', minLength: 1, maxLength: 180 },
      description: 'Strictly 4 unique answer choices ordered A, B, C, D.',
    },
    answerIndex: {
      type: 'integer',
      minimum: 0,
      maximum: 3,
      description: '0-based index of the correct choice (0=A, 1=B, 2=C, 3=D).',
    },
    difficulty: {
      type: 'string',
      enum: QUIZ_DIFFICULTIES,
      description: 'Difficulty level: easy, medium, hard, or extreme.',
    },
    category: { type: 'string', minLength: 1, maxLength: 40, description: 'Topic category.' },
  },
};

export const MCP_TOOLS = [
  {
    name: 'get_quiz_schema',
    description: 'Returns the strict JSON schema and example skeleton required by add_quizzes.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {},
    },
  },
  {
    name: 'add_quizzes',
    description:
      'Strictly validates and saves one or more 4-choice quizzes into the bot database. All-or-nothing: any invalid item rejects the whole batch.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['quizzes'],
      properties: {
        quizzes: {
          type: 'array',
          minItems: 1,
          maxItems: 500,
          items: STRICT_QUIZ_ITEM_SCHEMA,
          description: 'Array of strict 4-choice quiz objects to add to the database.',
        },
      },
    },
  },
  {
    name: 'list_quizzes',
    description: 'Lists saved quizzes from the database with optional difficulty and search filters.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        difficulty: { type: 'string', enum: QUIZ_DIFFICULTIES },
        search: { type: 'string', maxLength: 80 },
        limit: { type: 'integer', minimum: 1, maximum: 200 },
      },
    },
  },
  {
    name: 'get_quiz_stats',
    description: 'Returns total quiz count and counts per difficulty (easy, medium, hard, extreme).',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {},
    },
  },
  {
    name: 'delete_quiz',
    description: 'Deletes a quiz from the database by its ID.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['id'],
      properties: {
        id: { type: 'string', minLength: 1, maxLength: 64 },
      },
    },
  },
];

function toolText(payload, isError = false) {
  return {
    isError,
    content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
  };
}

export async function callMcpTool(name, args = {}) {
  const safeArgs = args && typeof args === 'object' && !Array.isArray(args) ? args : {};

  if (name === 'get_quiz_schema') {
    return toolText({
      schema: STRICT_QUIZ_ITEM_SCHEMA,
      skeleton: QUIZ_JSON_SKELETON,
      difficulties: QUIZ_DIFFICULTIES,
      notes: 'Every quiz must contain exact keys question, choices (4 unique strings), answerIndex (integer 0-3), difficulty, category.',
    });
  }

  if (name === 'add_quizzes') {
    const quizzes = safeArgs.quizzes;
    if (!Array.isArray(quizzes) || quizzes.length === 0) {
      return toolText({ ok: false, error: '"quizzes" must be a non-empty array of quiz objects.' }, true);
    }
    const result = await addQuizzes(quizzes);
    const hasErrors = Array.isArray(result.errors) && result.errors.length > 0;
    return toolText({ ok: !hasErrors, ...result }, hasErrors);
  }

  if (name === 'list_quizzes') {
    const difficulty = typeof safeArgs.difficulty === 'string' ? safeArgs.difficulty : '';
    const search = typeof safeArgs.search === 'string' ? safeArgs.search : '';
    const limit = Number.isInteger(safeArgs.limit) ? safeArgs.limit : 50;
    const quizzes = await listQuizzes({ difficulty, search, limit });
    return toolText({ count: quizzes.length, quizzes });
  }

  if (name === 'get_quiz_stats') {
    const stats = await getQuizStats();
    return toolText({ stats });
  }

  if (name === 'delete_quiz') {
    const id = typeof safeArgs.id === 'string' ? safeArgs.id.trim() : '';
    if (!id) return toolText({ ok: false, error: 'Missing required "id" string.' }, true);
    const deleted = await deleteQuiz(id);
    if (!deleted) return toolText({ ok: false, error: 'Quiz not found.' }, true);
    return toolText({ ok: true, id, stats: await getQuizStats() });
  }

  throw Object.assign(new Error(`Unknown tool: ${name}`), { code: -32601 });
}

export async function handleMcpJsonRpc(message) {
  if (!message || typeof message !== 'object' || Array.isArray(message)) {
    return {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32600, message: 'Invalid JSON-RPC request.' },
    };
  }

  const { id = null, method, params } = message;

  // JSON-RPC notification (no id expected in response)
  if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
    return null;
  }

  try {
    if (method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false } },
          serverInfo: MCP_SERVER_INFO,
        },
      };
    }

    if (method === 'ping') {
      return { jsonrpc: '2.0', id, result: {} };
    }

    if (method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: { tools: MCP_TOOLS },
      };
    }

    if (method === 'tools/call') {
      const toolName = params?.name;
      if (typeof toolName !== 'string' || !toolName) {
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32602, message: 'Missing tool "name".' },
        };
      }
      const result = await callMcpTool(toolName, params?.arguments);
      return { jsonrpc: '2.0', id, result };
    }

    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${String(method)}` },
    };
  } catch (err) {
    return {
      jsonrpc: '2.0',
      id,
      error: {
        code: typeof err?.code === 'number' ? err.code : -32000,
        message: err?.message || 'MCP server error.',
      },
    };
  }
}
