import { app } from './app.js';
import { isCloudDemo } from './firestore.js';

const host = isCloudDemo ? '0.0.0.0' : '127.0.0.1';
let port = 3000;
if (isCloudDemo) {
  const configuredPort = process.env.PORT ?? '';
  port = Number(configuredPort);
  if (!/^[0-9]{1,5}$/.test(configuredPort) || port < 1 || port > 65535) {
    throw new Error('Set PORT to a valid Cloud Run HTTP port.');
  }
}

app.listen(port, host).once('listening', () => {
  console.log(`Patient Management listening at http://${host}:${port}`);
});
