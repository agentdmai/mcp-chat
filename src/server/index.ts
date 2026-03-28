import { program } from 'commander';
import { createApp } from './app.js';

program
  .option('-p, --port <number>', 'Port to listen on', parseInt, 3000)
  .option('-n, --name <string>', 'Application name', 'MCP Chat')
  .parse();

const opts = program.opts<{ port: number; name: string }>();

const app = createApp(opts);
app.listen(opts.port, () => {
  console.log(`${opts.name} listening on http://localhost:${opts.port}`);
});
