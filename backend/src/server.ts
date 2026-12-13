import { config } from './config/env';
import { createApp } from './app';

const app = createApp();

app.listen(config.port, () => {
  console.log(`[StayCompare API] Listening on http://localhost:${config.port}`);
  console.log(`[StayCompare API] Temporal target: ${config.temporalAddress}`);
});
